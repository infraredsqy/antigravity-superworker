import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { answer, open } from '../sidecars/superworker/vendor/superworker-core/dist/index.mjs'

/**
 * The sidecar control plane, driven end to end the way the host drives it: a real child process on
 * a real loopback port, its discovery file, the bearer-token gate, the health and session endpoints
 * against a scripted executor, and the discovery file's removal at exit.
 */

const MAIN_SCRIPT = fileURLToPath(new URL('../sidecars/superworker/main.mjs', import.meta.url))
const DEFAULT_FIXTURES_DIR = fileURLToPath(new URL('../../dsh-superworker/packages/superworker-core/fixtures/cross-harness', import.meta.url))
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
  const doorsDir = join(root, 'doors')
  const dataDir = join(root, 'data')

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
    SW_SIDECAR_DATA_DIR: dataDir,
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DOORS_DIR: doorsDir,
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
    const unifiedDoorFile = join(doorsDir, `antigravity-${child.pid}.json`)
    assert.equal(existsSync(unifiedDoorFile), true, 'unified door file written beside discovery file')
    const unifiedDoor = JSON.parse(await readFile(unifiedDoorFile, 'utf8'))
    assert.equal(unifiedDoor.kind, 'superworker-door')
    assert.equal(unifiedDoor.host, 'antigravity')
    assert.equal(unifiedDoor.address, '127.0.0.1')
    assert.equal(unifiedDoor.pid, child.pid)
    assert.equal(unifiedDoor.port, discovery.port)
    assert.equal(unifiedDoor.token, discovery.token)
    assert.equal(unifiedDoor.startedAt, discovery.startedAt)
    if (validate) assert.deepEqual(validate(await schemaOf('door'), unifiedDoor), [])
    const { port, token } = discovery

    // ── every route refuses a missing or wrong token before anything else runs ──
    for (const [method, path] of [
      ['GET', '/health'],
      ['GET', '/models'],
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
    const modelsWrongMethod = await request(port, token, 'POST', '/models', {})
    assert.equal(modelsWrongMethod.status, 405)

    // ── health contract ──
    const health = await request(port, token, 'GET', '/health')
    assert.equal(health.status, 200)
    assert.equal(health.body.ok, true)
    assert.equal(health.body.protocolVersion, '1')
    assert.equal(health.body.pid, child.pid)
    assert.ok(health.body.uptimeMs >= 0)
    assert.equal(health.body.sessions, 0)
    assert.deepEqual(health.body.capabilities, ['models'])
    assert.equal(health.body.requireExplicitModel, false)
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
    const early = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'hold the next node', model: 'flash' })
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
    assert.equal(existsSync(unifiedDoorFile), false, 'unified door file removed at exit')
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
        SW_DOORS_DIR: join(root, 'doors'),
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
  const doorsDir = join(root, 'doors')
  const dataDir = join(root, 'data')

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
    SW_SIDECAR_DATA_DIR: dataDir,
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DOORS_DIR: doorsDir,
  })
  const { child } = sidecar
  const unifiedDoorFile = join(doorsDir, `antigravity-${child.pid}.json`)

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
        while (existsSync(discoveryFile) || existsSync(unifiedDoorFile)) await delay(20)
      })(),
      5000,
      'discovery and unified door files were not removed when inboundDoor turned off',
    )

    // External inbound routes return 403 inbound_door_disabled
    const regOff = await request(port, token, 'POST', '/projects/register', { path: project })
    assert.equal(regOff.status, 403)
    assert.equal(regOff.body.error, 'inbound_door_disabled')
    const createOff = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'x', model: 'flash' })
    assert.equal(createOff.status, 403)
    assert.equal(createOff.body.error, 'inbound_door_disabled')

    // /health, /models, and /conduct/stop remain active
    const healthOff = await request(port, token, 'GET', '/health')
    assert.equal(healthOff.status, 200)
    assert.equal(healthOff.body.ok, true)
    const modelsOff = await request(port, token, 'GET', '/models')
    assert.equal(modelsOff.status, 200)
    assert.equal(modelsOff.body.ok, true)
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
        while (!existsSync(discoveryFile) || !existsSync(unifiedDoorFile)) await delay(20)
      })(),
      5000,
      'discovery and unified door files were not restored when inboundDoor turned on',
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

function uiPortOf(sidecar) {
  const match = /\{"event":"ui-ready"[^\n]*\}/.exec(sidecar.stderr())
  if (!match) return null
  try {
    return JSON.parse(match[0]).port
  } catch {
    return null
  }
}

async function waitForUiPort(sidecar) {
  return within(
    (async () => {
      while (uiPortOf(sidecar) === null) await delay(20)
      return uiPortOf(sidecar)
    })(),
    5000,
    'ui never became ready',
  )
}

test('GET /models queries LS GetAvailableModels via env, filters non-text/image models, and integrates with hosts --models antigravity', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-models-live-'))
  const doorsDir = join(root, 'doors')
  const project = join(root, 'project')
  await mkdir(project, { recursive: true })
  const engine = open(project, { homeDir: join(root, 'engine-home') })
  await engine.ledger.init()

  const lsToken = 'ls-csrf-token-123456'
  const lsRequests = []
  const lsServer = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      lsRequests.push({ url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString('utf8') })
      if (req.url !== '/exa.language_server_pb.LanguageServerService/GetAvailableModels') {
        res.writeHead(404).end()
        return
      }
      if (req.headers['x-codeium-csrf-token'] !== lsToken || req.headers['connect-protocol-version'] !== '1') {
        res.writeHead(401).end()
        return
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({
        imageGenerationModelIds: ['imagen-4-ultra'],
        models: {
          'gemini-4-argon-high': {
            model: 'MODEL_PLACEHOLDER_M417',
            displayName: 'Gemini 4 Argon (High)',
            apiProvider: 'API_PROVIDER_GOOGLE_GEMINI',
            maxTokens: 1048576,
          },
          'claude-sonnet-5-5-medium': {
            modelId: 'claude-sonnet-5-5-medium',
            model: 'MODEL_PLACEHOLDER_M501',
            displayName: 'Claude Sonnet 5.5 (Medium)',
            apiProvider: 'API_PROVIDER_ANTHROPIC',
            maxTokens: 200000,
          },
          'imagen-4-ultra': {
            model: 'MODEL_PLACEHOLDER_IMG1',
            displayName: 'Imagen 4 Ultra',
            apiProvider: 'API_PROVIDER_GOOGLE',
          },
          'image-flag-model': {
            model: 'MODEL_PLACEHOLDER_IMG2',
            displayName: 'Image Flag Model',
            isImageGeneration: true,
          },
          'audio-only-model': {
            model: 'MODEL_PLACEHOLDER_AUDIO',
            displayName: 'Audio Model',
            outputModalities: ['AUDIO'],
          },
          'internal-tab': {
            model: 'MODEL_CHAT_TAB_1',
            displayName: 'Internal Tab',
          },
        },
      }))
    })
  })
  await new Promise((resolveListen) => lsServer.listen(0, '127.0.0.1', resolveListen))
  const lsPort = lsServer.address().port

  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR, 'utf8')
  const discoveryFile = join(root, 'runtime', 'sidecar-discovery.json')
  const dataDir = join(root, 'data')

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
    SW_SIDECAR_DATA_DIR: dataDir,
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DOORS_DIR: doorsDir,
    ANTIGRAVITY_LS_ADDRESS: `127.0.0.1:${lsPort}`,
    ANTIGRAVITY_CSRF_TOKEN: lsToken,
    SW_AG_DEFAULT_MODEL: 'gemini-4-argon-high',
  })

  const savedEnv = {
    SW_DOORS_DIR: process.env.SW_DOORS_DIR,
    SW_SIDECAR_DISCOVERY_FILE: process.env.SW_SIDECAR_DISCOVERY_FILE,
    SW_DSH_DOORS_DIR: process.env.SW_DSH_DOORS_DIR,
    SW_DSH_DOOR_FILE: process.env.SW_DSH_DOOR_FILE,
  }

  try {
    await within(sidecar.ready, 5000, 'sidecar never became ready')
    const { port, token } = JSON.parse(await readFile(discoveryFile, 'utf8'))

    const modelsRes = await request(port, token, 'GET', '/models')
    assert.equal(modelsRes.status, 200)
    assert.equal(modelsRes.body.ok, true)
    assert.equal(modelsRes.body.host, 'antigravity')
    assert.equal(modelsRes.body.complete, true)
    assert.deepEqual(modelsRes.body.defaultModel, { id: 'gemini-4-argon-high', label: 'Gemini 4 Argon (High)' })
    assert.deepEqual(modelsRes.body.models, [
      { id: 'gemini-4-argon-high', label: 'Gemini 4 Argon (High)', group: 'Google' },
      { id: 'claude-sonnet-5-5-medium', label: 'Claude Sonnet 5.5 (Medium)', group: 'Anthropic' },
    ])
    assert.equal(lsRequests.length, 1)
    if (validate) assert.deepEqual(validate(await schemaOf('models-response'), modelsRes.body), [])

    // Also verify vendored `hosts --models antigravity --json` reads the unified door and live /models.
    process.env.SW_DOORS_DIR = doorsDir
    process.env.SW_SIDECAR_DISCOVERY_FILE = discoveryFile
    process.env.SW_DSH_DOORS_DIR = join(root, 'no-dsh-doors')
    delete process.env.SW_DSH_DOOR_FILE
    const hostsOut = await answer(['hosts', '--models', 'antigravity', '--json'], { root: project, homeDir: join(root, 'engine-home') })
    assert.equal(hostsOut.code, 0)
    const parsedHosts = JSON.parse(hostsOut.stdout)
    assert.equal(parsedHosts.hosts.length, 1)
    assert.equal(parsedHosts.hosts[0].host, 'antigravity')
    assert.deepEqual(parsedHosts.hosts[0].capabilities, ['models'])
    assert.equal(parsedHosts.hosts[0].requireExplicitModel, false)
    assert.equal(parsedHosts.models.supported, true)
    assert.equal(parsedHosts.models.complete, true)
    assert.deepEqual(parsedHosts.models.models, [
      { id: 'gemini-4-argon-high', label: 'Gemini 4 Argon (High)', group: 'Google' },
      { id: 'claude-sonnet-5-5-medium', label: 'Claude Sonnet 5.5 (Medium)', group: 'Anthropic' },
    ])

    await request(port, token, 'POST', '/shutdown', {})
    await within(sidecar.exitedPromise, 5000, 'sidecar never exited')
  } finally {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
    if (!sidecar.exited()) sidecar.child.kill()
    lsServer.close()
    lsServer.closeAllConnections?.()
    await rm(root, { recursive: true, force: true })
  }
})

test('GET /models degrades gracefully when LS env is missing or LS RPC fails', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-models-degrade-'))
  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR, 'utf8')

  const failingLs = http.createServer((_req, res) => {
    res.writeHead(500).end('boom')
  })
  await new Promise((resolveListen) => failingLs.listen(0, '127.0.0.1', resolveListen))
  const failingPort = failingLs.address().port

  // Case A: No LS env vars, with defaultModel set
  const sidecarNoEnv = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: join(root, 'a', 'sidecar-discovery.json'),
    SW_SIDECAR_DATA_DIR: join(root, 'a', 'data'),
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DOORS_DIR: join(root, 'a', 'doors'),
    ANTIGRAVITY_LS_ADDRESS: '',
    ANTIGRAVITY_CSRF_TOKEN: '',
    SW_AG_DEFAULT_MODEL: 'gemini-pro-orchestrator-neon',
  })

  // Case B: LS RPC returns HTTP 500, without defaultModel
  const sidecarLsFail = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: join(root, 'b', 'sidecar-discovery.json'),
    SW_SIDECAR_DATA_DIR: join(root, 'b', 'data'),
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DOORS_DIR: join(root, 'b', 'doors'),
    ANTIGRAVITY_LS_ADDRESS: `127.0.0.1:${failingPort}`,
    ANTIGRAVITY_CSRF_TOKEN: 'token-123',
    SW_AG_DEFAULT_MODEL: '',
  })

  try {
    await within(sidecarNoEnv.ready, 5000, 'sidecarNoEnv never became ready')
    const discA = JSON.parse(await readFile(join(root, 'a', 'sidecar-discovery.json'), 'utf8'))
    const modelsA = await request(discA.port, discA.token, 'GET', '/models')
    assert.equal(modelsA.status, 200)
    assert.equal(modelsA.body.complete, false)
    assert.deepEqual(modelsA.body.defaultModel, { id: 'gemini-pro-orchestrator-neon', label: 'gemini-pro-orchestrator-neon' })
    assert.ok(modelsA.body.models.some((m) => m.id === 'gemini-pro-orchestrator-neon'))
    assert.ok(modelsA.body.models.some((m) => m.id === 'flash'))
    assert.ok(modelsA.body.models.some((m) => m.id === 'pro'))
    assert.ok(modelsA.body.models.some((m) => m.id === 'flash_lite'))
    if (validate) assert.deepEqual(validate(await schemaOf('models-response'), modelsA.body), [])

    await within(sidecarLsFail.ready, 5000, 'sidecarLsFail never became ready')
    const discB = JSON.parse(await readFile(join(root, 'b', 'sidecar-discovery.json'), 'utf8'))
    const modelsB = await request(discB.port, discB.token, 'GET', '/models')
    assert.equal(modelsB.status, 200)
    assert.equal(modelsB.body.complete, false)
    assert.equal(modelsB.body.defaultModel, null)
    assert.deepEqual(modelsB.body.models.map((m) => m.id), ['flash_lite', 'flash', 'pro'])
    if (validate) assert.deepEqual(validate(await schemaOf('models-response'), modelsB.body), [])

    await request(discA.port, discA.token, 'POST', '/shutdown', {})
    await request(discB.port, discB.token, 'POST', '/shutdown', {})
    await within(sidecarNoEnv.exitedPromise, 5000, 'sidecarNoEnv exit')
    await within(sidecarLsFail.exitedPromise, 5000, 'sidecarLsFail exit')
  } finally {
    if (!sidecarNoEnv.exited()) sidecarNoEnv.child.kill()
    if (!sidecarLsFail.exited()) sidecarLsFail.child.kill()
    failingLs.close()
    failingLs.closeAllConnections?.()
    await rm(root, { recursive: true, force: true })
  }
})

test('requireExplicitModel defaults to false, hot-reloads from ui-prefs.json, falls back on bad values, and does not block local dispatch', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-req-model-'))
  const project = join(root, 'project')
  await mkdir(project, { recursive: true })
  const engine = open(project, { homeDir: join(root, 'engine-home') })
  await engine.ledger.init()
  const node = await engine.ledger.dag.add({ title: 'local self-dispatch node', mode: 'auto' })
  await engine.ledger.cycles.start({ id: 'local', title: 'Local', nodes: [node.id] })

  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR, 'utf8')
  const discoveryFile = join(root, 'runtime', 'sidecar-discovery.json')
  const dataDir = join(root, 'data')

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
    SW_SIDECAR_DATA_DIR: dataDir,
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DOORS_DIR: join(root, 'doors'),
    SW_CONDUCTOR_HOME_DIR: join(root, 'engine-home'),
  })

  try {
    await within(sidecar.ready, 5000, 'sidecar never became ready')
    const uiPort = await waitForUiPort(sidecar)
    const { port, token } = JSON.parse(await readFile(discoveryFile, 'utf8'))

    await request(port, token, 'POST', '/projects/register', { path: project })

    // Default false: /health says false, external /sessions/create without model is allowed
    const health1 = await request(port, token, 'GET', '/health')
    assert.equal(health1.body.requireExplicitModel, false)

    const allowedDefault = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'no model' })
    assert.equal(allowedDefault.status, 200)
    assert.equal(allowedDefault.body.ok, true)

    // Bad non-boolean value in ui-prefs.json falls back to false
    await writeFile(join(dataDir, 'ui-prefs.json'), JSON.stringify({ revision: 1, fields: { requireExplicitModel: 'true' } }), 'utf8')
    const healthBad = await request(port, token, 'GET', '/health')
    assert.equal(healthBad.body.requireExplicitModel, false)
    const allowedBad = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'still allowed' })
    assert.equal(allowedBad.status, 200)
    assert.equal(allowedBad.body.ok, true)

    // Toggle requireExplicitModel -> true via UI prefs: hot-reloaded immediately without restart
    const toggleOn = await request(uiPort, null, 'POST', '/api/ui/prefs', { field: 'requireExplicitModel', value: true })
    assert.equal(toggleOn.status, 200)
    assert.equal(toggleOn.body.ok, true)
    const healthOn = await request(port, token, 'GET', '/health')
    assert.equal(healthOn.body.requireExplicitModel, true)

    const refusedOmitted = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'no model' })
    assert.equal(refusedOmitted.status, 200)
    assert.equal(refusedOmitted.body.ok, false)
    assert.equal(refusedOmitted.body.error, 'model_required')
    if (validate) assert.deepEqual(validate(await schemaOf('control-plane-response'), refusedOmitted.body), [])

    const refusedBlank = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'blank model', model: '   ' })
    assert.equal(refusedBlank.status, 200)
    assert.equal(refusedBlank.body.ok, false)
    assert.equal(refusedBlank.body.error, 'model_required')

    // Local self-dispatch via UI gateway does NOT require explicit model while requireExplicitModel is true
    const localConsult = await request(uiPort, null, 'POST', '/api/ui/open', { root: project, kind: 'route' })
    assert.equal(localConsult.status, 200)
    assert.equal(localConsult.body.ok, true)
    const localConduct = await request(uiPort, null, 'POST', '/api/ui/conduct', { root: project, action: 'advance', cycle: 'local' })
    assert.equal(localConduct.status, 200)
    assert.equal(localConduct.body.ok, true)
    assert.equal(localConduct.body.sessions.length, 1)

    // Explicit model passes external /sessions/create while gate is on
    const explicitCreate = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'with model', model: 'flash' })
    assert.equal(explicitCreate.status, 200)
    assert.equal(explicitCreate.body.ok, true)

    // Toggle requireExplicitModel -> false via UI prefs: allows again
    const toggleOff = await request(uiPort, null, 'POST', '/api/ui/prefs', { field: 'requireExplicitModel', value: false })
    assert.equal(toggleOff.status, 200)
    assert.equal(toggleOff.body.ok, true)
    const healthOff = await request(port, token, 'GET', '/health')
    assert.equal(healthOff.body.requireExplicitModel, false)
    const allowedNoModel = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'allowed now' })
    assert.equal(allowedNoModel.status, 200)
    assert.equal(allowedNoModel.body.ok, true)

    await request(port, token, 'POST', '/shutdown', {})
    await within(sidecar.exitedPromise, 5000, 'sidecar never exited')
  } finally {
    if (!sidecar.exited()) sidecar.child.kill()
    await rm(root, { recursive: true, force: true })
  }
})

test('unified door respects SUPERWORKER_HOME_DIR, SW_DOORS_DIR, and ownership-safe cleanup on exit', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-door-env-'))
  const swHome = join(root, 'sw-home')
  const overrideDoors = join(root, 'override-doors')
  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR, 'utf8')

  // 1. SUPERWORKER_HOME_DIR resolves <SUPERWORKER_HOME_DIR>/.superworker/doors/antigravity-<pid>.json
  const sidecarHome = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: join(root, 'h', 'sidecar-discovery.json'),
    SW_SIDECAR_DATA_DIR: join(root, 'h', 'data'),
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SUPERWORKER_HOME_DIR: swHome,
    SW_DOORS_DIR: '',
  })

  // 2. SW_DOORS_DIR overrides SUPERWORKER_HOME_DIR; ownership check preserves foreign file on exit
  const sidecarOverride = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: join(root, 'o', 'sidecar-discovery.json'),
    SW_SIDECAR_DATA_DIR: join(root, 'o', 'data'),
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SUPERWORKER_HOME_DIR: swHome,
    SW_DOORS_DIR: overrideDoors,
  })

  try {
    await within(sidecarHome.ready, 5000, 'sidecarHome never became ready')
    const homeDoorFile = join(swHome, '.superworker', 'doors', `antigravity-${sidecarHome.child.pid}.json`)
    assert.equal(existsSync(homeDoorFile), true)
    const homeDisc = JSON.parse(await readFile(join(root, 'h', 'sidecar-discovery.json'), 'utf8'))
    await request(homeDisc.port, homeDisc.token, 'POST', '/shutdown', {})
    await within(sidecarHome.exitedPromise, 5000, 'sidecarHome exit')
    assert.equal(existsSync(homeDoorFile), false)

    await within(sidecarOverride.ready, 5000, 'sidecarOverride never became ready')
    const overrideDoorFile = join(overrideDoors, `antigravity-${sidecarOverride.child.pid}.json`)
    assert.equal(existsSync(overrideDoorFile), true)
    // Simulate foreign process replacing the file before exit; sidecar must leave foreign file alone.
    await writeFile(
      overrideDoorFile,
      JSON.stringify({ kind: 'superworker-door', protocolVersion: '1', host: 'antigravity', pid: 999999, address: '127.0.0.1', port: 1, token: 'foreign-token-123456', startedAt: '2026-12-15T00:00:00Z' }),
      'utf8',
    )
    const overrideDisc = JSON.parse(await readFile(join(root, 'o', 'sidecar-discovery.json'), 'utf8'))
    await request(overrideDisc.port, overrideDisc.token, 'POST', '/shutdown', {})
    await within(sidecarOverride.exitedPromise, 5000, 'sidecarOverride exit')
    assert.equal(existsSync(overrideDoorFile), true, 'foreign-owned door file is preserved on exit')
  } finally {
    if (!sidecarHome.exited()) sidecarHome.child.kill()
    if (!sidecarOverride.exited()) sidecarOverride.child.kill()
    await rm(root, { recursive: true, force: true })
  }
})
