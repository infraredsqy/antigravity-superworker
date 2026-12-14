import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { open } from '../sidecars/superworker/vendor/superworker-core/dist/index.mjs'

/**
 * The sidecar control plane, driven end to end the way the host drives it: a real child process on
 * a real loopback port, its discovery file, the bearer-token gate, the health and session endpoints
 * against a scripted executor, and the discovery file's removal at exit.
 */

const MAIN_SCRIPT = fileURLToPath(new URL('../sidecars/superworker/main.mjs', import.meta.url))
const DEFAULT_FIXTURES_DIR = resolve('c:/Users/inf_NAS/dsh-superworker/packages/superworker-core/fixtures/cross-harness')
const fixturesDir = process.env.SW_FIXTURES_DIR ? resolve(process.env.SW_FIXTURES_DIR) : DEFAULT_FIXTURES_DIR
const SECONDS_SHAPE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

let validate = null
async function schemaOf(name) {
  return JSON.parse(await readFile(join(fixturesDir, 'schemas', `${name}.schema.json`), 'utf8'))
}
if (existsSync(fixturesDir)) {
  validate = (await import(pathToFileURL(join(fixturesDir, 'check.mjs')).href)).validate
}

/** A scripted executor standing in for `agentapi`, handed to the sidecar through the seam. */
const FAKE_EXECUTOR = `export function createExecutor() {
  const stopped = new Set()
  let created = 0
  return {
    name: 'fake',
    async create() { created += 1; return { ok: true, sessionId: 'fake-' + created, state: 'idle' } },
    async wake({ sessionId }) { return stopped.has(sessionId) ? { ok: false, error: 'session_stopped' } : { ok: true, state: 'running' } },
    async status({ sessionId }) { return { ok: true, state: stopped.has(sessionId) ? 'stopped' : 'idle' } },
    async stop({ sessionId }) { stopped.add(sessionId); return { ok: true, supported: true, state: 'stopped' } },
  }
}
`

function delay(ms) {
  return new Promise((resolvePromise) => {
    const timer = setTimeout(resolvePromise, ms)
    timer.unref?.() // the guard never holds the loop open on its own
  })
}

/** Time-boxed guard around an event wait: resolve the event, or throw when it never arrives. */
function within(promise, ms, label) {
  const guard = delay(ms).then(() => {
    throw new Error(`${label} within ${ms}ms`)
  })
  return Promise.race([promise, guard]).finally(() => {
    guard.catch(() => {}) // the losing guard must not surface as an unhandled rejection
  })
}

/**
 * Start one sidecar child. The ready signal is the child's own stderr `{"event":"ready"}` line —
 * written only after the discovery file has landed — so the test hangs off that event instead of
 * polling the file.
 */
function startSidecar(env) {
  const child = spawn(process.execPath, [MAIN_SCRIPT], {
    env: { ...process.env, ...env },
    stdio: ['pipe', 'ignore', 'pipe'],
    windowsHide: true,
  })
  let stderr = ''
  let readyResolve = null
  const ready = new Promise((resolvePromise) => {
    readyResolve = resolvePromise
  })
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (chunk) => {
    stderr += chunk
    if (readyResolve) {
      const match = /\{"event":"ready"[^\n]*\}/.exec(stderr)
      if (match) {
        try {
          readyResolve(JSON.parse(match[0]))
        } catch {
          /* a partial line keeps waiting */
        }
        readyResolve = null
      }
    }
  })
  let exited = false
  const exitedPromise = new Promise((resolvePromise) => {
    child.once('close', (code) => {
      exited = true
      resolvePromise(code)
    })
  })
  return { child, ready, stderr: () => stderr, exited: () => exited, exitedPromise }
}

function request(port, token, method, path, body) {
  return new Promise((resolvePromise, rejectPromise) => {
    const payload = body === undefined ? null : JSON.stringify(body)
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path,
        method,
        agent: false,
        headers: {
          ...(payload !== null ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...(token !== null ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let text = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => {
          text += chunk
        })
        res.on('end', () => resolvePromise({ status: res.statusCode, body: text.length > 0 ? JSON.parse(text) : null }))
      },
    )
    req.on('error', rejectPromise)
    if (payload !== null) req.write(payload)
    req.end()
  })
}

/** A raw-text body, for the malformed-JSON refusal. */
function rawRequest(port, token, method, path, text) {
  return new Promise((resolvePromise, rejectPromise) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path,
        method,
        agent: false,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(text),
          ...(token !== null ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let body = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => {
          body += chunk
        })
        res.on('end', () => resolvePromise({ status: res.statusCode, body: JSON.parse(body) }))
      },
    )
    req.on('error', rejectPromise)
    req.end(text)
  })
}

async function waitForExit(child, timeoutMs = 5000) {
  const code = await Promise.race([
    new Promise((resolvePromise) => child.once('close', resolvePromise)),
    delay(timeoutMs).then(() => Symbol('timeout')),
  ])
  return code === Symbol('timeout') ? null : code
}

test('sidecar control plane: discovery file, token gate, endpoint contracts, exit cleanup', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-sidecar-'))
  const project = join(root, 'project')
  await mkdir(project, { recursive: true })
  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR, 'utf8')
  const discoveryFile = join(root, 'runtime', 'sidecar-discovery.json')
  const dataDir = join(root, 'data')

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
    SW_SIDECAR_DATA_DIR: dataDir,
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
  })
  const { child } = sidecar

  try {
    // ── startup writes the discovery file, atomically, with the pinned shape ──
    await within(sidecar.ready, 5000, 'sidecar never became ready')
    const discovery = JSON.parse(await readFile(discoveryFile, 'utf8'))
    assert.equal(discovery.kind, 'superworker-sidecar')
    assert.equal(discovery.plugin, 'antigravity-superworker')
    assert.equal(discovery.host, '127.0.0.1')
    assert.equal(discovery.pid, child.pid)
    assert.equal(discovery.protocolVersion, '1')
    assert.ok(Number.isInteger(discovery.port) && discovery.port > 0, 'random free port')
    assert.ok(typeof discovery.token === 'string' && discovery.token.length >= 16, 'per-process token')
    assert.match(discovery.startedAt, SECONDS_SHAPE)
    if (validate) assert.deepEqual(validate(await schemaOf('sidecar-discovery'), discovery), [])
    const { port, token } = discovery

    // ── every route refuses a missing or wrong token before anything else runs ──
    for (const [method, path] of [
      ['GET', '/health'],
      ['POST', '/projects/register'],
      ['POST', '/sessions/create'],
      ['POST', '/sessions/wake'],
      ['GET', '/sessions/status'],
      ['POST', '/sessions/stop'],
      ['POST', '/shutdown'],
    ]) {
      const denied = await request(port, null, method, path, method === 'GET' ? undefined : {})
      assert.equal(denied.status, 401, `${method} ${path} without a token`)
      assert.equal(denied.body.error, 'unauthorized')
    }
    const wrongToken = await request(port, 'not-the-token'.padEnd(32, 'x'), 'GET', '/health')
    assert.equal(wrongToken.status, 401)

    // ── health contract ──
    const health = await request(port, token, 'GET', '/health')
    assert.equal(health.status, 200)
    assert.equal(health.body.ok, true)
    assert.equal(health.body.protocolVersion, '1')
    assert.equal(health.body.pid, child.pid)
    assert.ok(health.body.uptimeMs >= 0)
    assert.equal(health.body.sessions, 0)
    if (validate) assert.deepEqual(validate(await schemaOf('control-plane-response'), health.body), [])

    // ── project registration: refusals, success, idempotence ──
    const relative = await request(port, token, 'POST', '/projects/register', { path: 'relative/path' })
    assert.equal(relative.body.ok, false)
    assert.equal(relative.body.error, 'path_not_absolute')
    const notDirectory = await request(port, token, 'POST', '/projects/register', { path: executorScript })
    assert.equal(notDirectory.body.ok, false)
    assert.equal(notDirectory.body.error, 'path_not_a_directory')
    const registered = await request(port, token, 'POST', '/projects/register', { path: project })
    assert.equal(registered.status, 200)
    assert.equal(registered.body.ok, true)
    assert.equal(registered.body.project.path, project)
    assert.match(registered.body.project.registeredAt, SECONDS_SHAPE)
    const registeredAgain = await request(port, token, 'POST', '/projects/register', { path: project })
    assert.equal(registeredAgain.body.project.registeredAt, registered.body.project.registeredAt)

    // ── session creation is refused while the project holds no record tree ──
    const early = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'hold the next node' })
    assert.equal(early.status, 200)
    assert.equal(early.body.ok, false)
    assert.equal(early.body.error, 'project_records_unreadable')

    // ── init the workspace through the inlined engine, then the session opens ──
    const engine = open(project, { homeDir: join(root, 'engine-home') })
    await engine.ledger.init()
    const created = await request(port, token, 'POST', '/sessions/create', {
      project,
      prompt: 'hold the next node',
      model: 'flash',
    })
    assert.equal(created.status, 200)
    assert.equal(created.body.ok, true)
    const session = created.body.session
    assert.equal(session.id, 'fake-1')
    assert.equal(session.project, project)
    assert.equal(session.state, 'idle')
    assert.equal(session.lastPrompt, 'hold the next node')
    assert.match(session.createdAt, SECONDS_SHAPE)
    assert.match(session.updatedAt, SECONDS_SHAPE)
    if (validate) {
      assert.deepEqual(validate(await schemaOf('sidecar-session'), session), [])
      assert.deepEqual(validate(await schemaOf('control-plane-response'), created.body), [])
    }
    const persisted = JSON.parse(await readFile(join(dataDir, 'sessions.json'), 'utf8'))
    assert.equal(persisted.sessions.length, 1)
    assert.equal(persisted.sessions[0].id, 'fake-1')

    const unknownProject = await request(port, token, 'POST', '/sessions/create', { project: join(root, 'never-registered') })
    assert.equal(unknownProject.status, 404)
    assert.equal(unknownProject.body.error, 'project_not_registered')

    // ── wake: prompt rides along, state moves ──
    const wake = await request(port, token, 'POST', '/sessions/wake', { sessionId: 'fake-1', prompt: 'resume the line' })
    assert.equal(wake.body.ok, true)
    assert.equal(wake.body.session.state, 'running')
    assert.equal(wake.body.session.lastPrompt, 'resume the line')
    const wakeUnknown = await request(port, token, 'POST', '/sessions/wake', { sessionId: 'missing', prompt: 'x' })
    assert.equal(wakeUnknown.status, 404)
    assert.equal(wakeUnknown.body.error, 'session_not_found')

    // ── status: the executor's definite word wins over the registry ──
    const status = await request(port, token, 'GET', '/sessions/status?sessionId=fake-1')
    assert.equal(status.body.ok, true)
    assert.equal(status.body.session.state, 'idle')
    const statusMissing = await request(port, token, 'GET', '/sessions/status')
    assert.equal(statusMissing.status, 400)
    const statusUnknown = await request(port, token, 'GET', '/sessions/status?sessionId=nope')
    assert.equal(statusUnknown.status, 404)

    // ── stop: controllable abort through the executor ──
    const stop = await request(port, token, 'POST', '/sessions/stop', { sessionId: 'fake-1' })
    assert.equal(stop.body.ok, true)
    assert.equal(stop.body.session.state, 'stopped')
    const stopUnknown = await request(port, token, 'POST', '/sessions/stop', { sessionId: 'nope' })
    assert.equal(stopUnknown.status, 404)

    // ── protocol-level refusals ──
    const malformed = await rawRequest(port, token, 'POST', '/sessions/create', '{not json')
    assert.equal(malformed.status, 400)
    assert.equal(malformed.body.error, 'invalid_json')
    const unknownKey = await request(port, token, 'POST', '/sessions/create', { project, extra: 'nope' })
    assert.equal(unknownKey.status, 400)
    assert.equal(unknownKey.body.error, 'invalid_body')
    const wrongMethod = await request(port, token, 'GET', '/sessions/create')
    assert.equal(wrongMethod.status, 405)
    const unknownRoute = await request(port, token, 'GET', '/nope')
    assert.equal(unknownRoute.status, 404)

    // ── shutdown: answer first, exit clean, discovery file gone, registry kept ──
    const shutdown = await request(port, token, 'POST', '/shutdown', {})
    assert.equal(shutdown.status, 200)
    assert.equal(shutdown.body.ok, true)
    const code = await within(sidecar.exitedPromise, 5000, 'sidecar never exited')
    assert.equal(code, 0)
    assert.equal(existsSync(discoveryFile), false, 'discovery file removed at exit')
    assert.equal(existsSync(join(dataDir, 'sessions.json')), true, 'session registry persists')
    assert.equal(existsSync(join(dataDir, 'projects.json')), true, 'project registry persists')
  } finally {
    if (!sidecar.exited()) child.kill()
    await rm(root, { recursive: true, force: true })
  }
})

test('sidecar refuses to start while the discovery file records a live process', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-refuse-'))
  try {
    const discoveryFile = join(root, 'sidecar-discovery.json')
    const live = {
      kind: 'superworker-sidecar',
      plugin: 'antigravity-superworker',
      protocolVersion: '1',
      pid: process.pid,
      port: 1,
      host: '127.0.0.1',
      token: 'x'.repeat(32),
      startedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    }
    await writeFile(discoveryFile, JSON.stringify(live, null, 2), 'utf8')
    const child = spawn(process.execPath, [MAIN_SCRIPT], {
      env: {
        ...process.env,
        SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
        SW_SIDECAR_DATA_DIR: join(root, 'data'),
      },
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
    })
    let stderr = ''
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    const code = await waitForExit(child)
    assert.equal(code, 3)
    assert.match(stderr, /refusing to start/)
    assert.equal(existsSync(discoveryFile), true, 'the live file is left untouched')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('inboundDoor defaults to true and hot-toggles discovery file and external inbound routes via /api/ui/prefs', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-inbound-'))
  const project = join(root, 'project')
  await mkdir(project, { recursive: true })
  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR, 'utf8')
  const discoveryFile = join(root, 'runtime', 'sidecar-discovery.json')
  const dataDir = join(root, 'data')

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
    SW_SIDECAR_DATA_DIR: dataDir,
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
  })
  const { child } = sidecar

  const uiPortOf = () => {
    const match = /\{"event":"ui-ready"[^\n]*\}/.exec(sidecar.stderr())
    if (!match) return null
    try {
      return JSON.parse(match[0]).port
    } catch {
      return null
    }
  }

  try {
    await within(sidecar.ready, 5000, 'sidecar never became ready')
    await within(
      (async () => {
        while (uiPortOf() === null) await delay(20)
        return uiPortOf()
      })(),
      5000,
      'ui never became ready',
    )
    const uiPort = uiPortOf()
    const discovery = JSON.parse(await readFile(discoveryFile, 'utf8'))
    const { port, token } = discovery

    // Default true: external inbound route succeeds
    const reg1 = await request(port, token, 'POST', '/projects/register', { path: project })
    assert.equal(reg1.status, 200)
    assert.equal(reg1.body.ok, true)

    // Toggle inboundDoor -> false via UI prefs
    const offRes = await request(uiPort, null, 'POST', '/api/ui/prefs', { field: 'inboundDoor', value: false })
    assert.equal(offRes.status, 200)
    assert.equal(offRes.body.ok, true)
    await within(
      (async () => {
        while (existsSync(discoveryFile)) await delay(20)
      })(),
      5000,
      'discovery file was not removed when inboundDoor turned off',
    )

    // External inbound routes return 403 inbound_door_disabled
    const regOff = await request(port, token, 'POST', '/projects/register', { path: project })
    assert.equal(regOff.status, 403)
    assert.equal(regOff.body.error, 'inbound_door_disabled')
    const createOff = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'x' })
    assert.equal(createOff.status, 403)
    assert.equal(createOff.body.error, 'inbound_door_disabled')

    // /health and /conduct/stop remain active
    const healthOff = await request(port, token, 'GET', '/health')
    assert.equal(healthOff.status, 200)
    assert.equal(healthOff.body.ok, true)
    const stopNotice = await request(port, token, 'POST', '/conduct/stop', {
      sessionId: 'unknown-session',
      fullyIdle: true,
    })
    assert.equal(stopNotice.status, 200)
    assert.equal(stopNotice.body.ok, true)

    // Toggle inboundDoor -> true via UI prefs
    const onRes = await request(uiPort, null, 'POST', '/api/ui/prefs', { field: 'inboundDoor', value: true })
    assert.equal(onRes.status, 200)
    assert.equal(onRes.body.ok, true)
    await within(
      (async () => {
        while (!existsSync(discoveryFile)) await delay(20)
      })(),
      5000,
      'discovery file was not restored when inboundDoor turned on',
    )
    const reg2 = await request(port, token, 'POST', '/projects/register', { path: project })
    assert.equal(reg2.status, 200)
    assert.equal(reg2.body.ok, true)

    await request(port, token, 'POST', '/shutdown', {})
    await within(sidecar.exitedPromise, 5000, 'sidecar never exited')
  } finally {
    if (!sidecar.exited()) child.kill()
    await rm(root, { recursive: true, force: true })
  }
})
