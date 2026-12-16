import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { startFakeDshDoor } from './helpers/fake-dsh-door.mjs'

/**
 * The sidecar's reverse dispatch face (AG → DSH), driven end to end the way the host drives the
 * control plane: a real sidecar child on a real loopback port, a fake DSH inbound door in the
 * door's place (never a real `dsh web`), and the pinned cross-harness envelope and session shapes.
 * The sidecar discovers the fake through a temporary `doors/*.json` file (`SW_DSH_DOORS_DIR`), the
 * same per-process discovery file the real DSH host writes. One sidecar serves both roads in the
 * last test — the DSH → AG road through the executor endpoints, the AG → DSH road through the
 * `/dsh/…` endpoints — each against its own fake.
 */

const MAIN_SCRIPT = fileURLToPath(new URL('../sidecars/superworker/main.mjs', import.meta.url))
const DEFAULT_FIXTURES_DIR = fileURLToPath(new URL('../../dsh-superworker/packages/superworker-core/fixtures/cross-harness', import.meta.url))
const fixturesDir = process.env.SW_FIXTURES_DIR ? resolve(process.env.SW_FIXTURES_DIR) : DEFAULT_FIXTURES_DIR
const SECONDS_SHAPE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
const DOOR_TOKEN = 'reverse-door-token-0123456789abcdef'

let validate = null
async function schemaOf(name) {
  return JSON.parse(await readFile(join(fixturesDir, 'schemas', `${name}.schema.json`), 'utf8'))
}
if (existsSync(fixturesDir)) {
  validate = (await import(pathToFileURL(join(fixturesDir, 'check.mjs')).href)).validate
}

/** A scripted executor standing in for `agentapi` — the DSH → AG road's fake. */
const FAKE_EXECUTOR = `export function createExecutor() {
  let created = 0
  return {
    name: 'fake',
    async create() { created += 1; return { ok: true, sessionId: 'ag-' + created, state: 'idle' } },
    async wake({ sessionId }) { return { ok: true, state: 'running' } },
    async status({ sessionId }) { return { ok: true, state: 'idle' } },
    async stop({ sessionId }) { return { ok: true, supported: true, state: 'stopped' } },
  }
}
`

/** Lay the door file the real DSH host would write: one live pid (this test runner), the fake's port. */
async function layDoorFile(doorsDir, port, startedAt = '2026-01-01T00:00:00Z') {
  await mkdir(doorsDir, { recursive: true })
  await writeFile(
    join(doorsDir, `${process.pid}.json`),
    `${JSON.stringify({
      kind: 'superworker-dsh-door',
      protocolVersion: '1',
      pid: process.pid,
      profile: 'web',
      port,
      host: '127.0.0.1',
      token: DOOR_TOKEN,
      startedAt,
    }, null, 2)}\n`,
    'utf8',
  )
}

function delay(ms) {
  return new Promise((resolvePromise) => {
    const timer = setTimeout(resolvePromise, ms)
    timer.unref?.()
  })
}

function within(promise, ms, label) {
  const guard = delay(ms).then(() => {
    throw new Error(`${label} within ${ms}ms`)
  })
  return Promise.race([promise, guard]).finally(() => {
    guard.catch(() => {})
  })
}

/** Start one sidecar child; ready is its own stderr `{"event":"ready"}` line. */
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

test('reverse DSH face: the sidecar drives a fake DSH door end to end; offline says so plainly', async (t) => {
  const fake = await startFakeDshDoor({ pid: process.pid, token: DOOR_TOKEN, usageReading: { input: 20, cacheRead: 30, output: 8 } })
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-dsh-rev-'))
  const doorsDir = join(root, 'doors')
  const project = join(root, 'project')
  await mkdir(project, { recursive: true })
  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR, 'utf8')
  const discoveryFile = join(root, 'runtime', 'sidecar-discovery.json')
  const dataDir = join(root, 'data')
  await layDoorFile(doorsDir, fake.port())

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
    SW_SIDECAR_DATA_DIR: dataDir,
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DSH_DOORS_DIR: doorsDir,
    SW_DOORS_DIR: join(root, 'ag-doors'),
  })

  try {
    await within(sidecar.ready, 5000, 'sidecar never became ready')
    const discovery = JSON.parse(await readFile(discoveryFile, 'utf8'))
    const { port, token } = discovery

    // ── the pinned token gate guards the reverse face too ──
    const denied = await request(port, null, 'POST', '/dsh/sessions/create', { path: project, prompt: 'x' })
    assert.equal(denied.status, 401)
    assert.equal(denied.body.error, 'unauthorized')

    // ── registration and the record-tree gate stand before the DSH road ──
    const unregistered = await request(port, token, 'POST', '/dsh/sessions/create', { path: join(root, 'never'), prompt: 'x' })
    assert.equal(unregistered.status, 404)
    assert.equal(unregistered.body.error, 'project_not_registered')
    const registered = await request(port, token, 'POST', '/projects/register', { path: project })
    assert.equal(registered.body.ok, true, JSON.stringify(registered.body))
    const gated = await request(port, token, 'POST', '/dsh/sessions/create', { path: project, prompt: 'x' })
    assert.equal(gated.status, 200)
    assert.equal(gated.body.ok, false)
    assert.equal(gated.body.error, 'project_records_unreadable')

    // ── the record tree laid by the engine opens the road; the session envelope is the pinned one ──
    await mkdir(join(project, '.superworker'), { recursive: true })
    const core = await import('../sidecars/superworker/vendor/superworker-core/dist/index.mjs')
    const opened = await core.open(project, { homeDir: join(root, 'engine-home') })
    await opened.ledger.init()

    const created = await request(port, token, 'POST', '/dsh/sessions/create', {
      path: project,
      prompt: 'hold the next node on DSH',
      model: 'deepseek/glm-5.3-flash',
    })
    assert.equal(created.status, 200)
    assert.equal(created.body.ok, true)
    const session = created.body.session
    assert.equal(session.state, 'created')
    assert.equal(session.project, project)
    assert.equal(session.lastPrompt, 'hold the next node on DSH')
    assert.match(session.createdAt, SECONDS_SHAPE)
    assert.match(session.updatedAt, SECONDS_SHAPE)
    const doorOpen = fake.state.opens[0]
    assert.equal(doorOpen.cwd, project, 'the workspace root arrived as the DSH session cwd')
    assert.equal(doorOpen.prompt, 'hold the next node on DSH')
    assert.equal(doorOpen.model, 'deepseek/glm-5.3-flash', 'the model route rode the open verbatim')
    if (validate) {
      assert.deepEqual(validate(await schemaOf('sidecar-session'), session), [])
      assert.deepEqual(validate(await schemaOf('control-plane-response'), created.body), [])
    }

    // ── a bare model word refuses by name and never reaches the door ──
    const bare = await request(port, token, 'POST', '/dsh/sessions/create', { path: project, prompt: 'x', model: 'just-a-model' })
    assert.equal(bare.body.ok, false)
    assert.equal(bare.body.error, 'dsh_refused')
    assert.equal(fake.state.opens.length, 1, 'the refused create opened no DSH session')

    // ── removed cross-host verbs return 404 ──
    for (const removed of ['/dsh/sessions/wake', '/dsh/sessions/stop']) {
      const res = await request(port, token, 'POST', removed, { sessionId: session.id })
      assert.equal(res.status, 404, `${removed} is removed`)
    }
    for (const removed of [`/dsh/sessions/status?sessionId=${session.id}`, `/dsh/usage?sessionId=${session.id}`]) {
      const res = await request(port, token, 'GET', removed)
      assert.equal(res.status, 404, `${removed} is removed`)
    }
    const wrongMethod = await request(port, token, 'GET', '/dsh/sessions/create')
    assert.equal(wrongMethod.status, 405)

    // ── shutdown: discovery file gone, the AG session registry untouched by the reverse face ──
    const shutdown = await request(port, token, 'POST', '/shutdown', {})
    assert.equal(shutdown.status, 200)
    const code = await within(sidecar.exitedPromise, 5000, 'sidecar never exited')
    assert.equal(code, 0)
    assert.equal(existsSync(discoveryFile), false)
    assert.equal(existsSync(join(dataDir, 'sessions.json')), false, 'no DSH session ever entered the AG registry')
  } finally {
    if (!sidecar.exited()) sidecar.child.kill()
    await fake.stop()
    await rm(root, { recursive: true, force: true })
  }

  // ── the offline road: a dead door address answers the mapped word, not a hang ──
  const free = await new Promise((resolveFree) => {
    const probe = net.createServer()
    probe.listen(0, '127.0.0.1')
    probe.once('listening', () => {
      const port = probe.address().port
      probe.close(() => resolveFree(port))
    })
  })
  const offlineRoot = await mkdtemp(join(tmpdir(), 'ag-sw-dsh-off-'))
  try {
    await layDoorFile(join(offlineRoot, 'doors'), free)
    const offlineSidecar = startSidecar({
      SW_SIDECAR_DISCOVERY_FILE: join(offlineRoot, 'sidecar-discovery.json'),
      SW_SIDECAR_DATA_DIR: join(offlineRoot, 'data'),
      SW_SIDECAR_STDIN_SHUTDOWN: '1',
      SW_DSH_DOORS_DIR: join(offlineRoot, 'doors'),
      SW_DOORS_DIR: join(offlineRoot, 'ag-doors'),
    })
    await within(offlineSidecar.ready, 5000, 'offline sidecar never became ready')
    const offlineDiscovery = JSON.parse(await readFile(join(offlineRoot, 'sidecar-discovery.json'), 'utf8'))
    const project = join(offlineRoot, 'project')
    await mkdir(join(project, '.superworker'), { recursive: true })
    const register = await request(offlineDiscovery.port, offlineDiscovery.token, 'POST', '/projects/register', { path: project })
    assert.equal(register.body.ok, true)
    const offlineCreate = await request(offlineDiscovery.port, offlineDiscovery.token, 'POST', '/dsh/sessions/create', {
      path: project,
      prompt: 'go',
    })
    assert.equal(offlineCreate.status, 200, 'a refused road is still protocol-valid')
    assert.equal(offlineCreate.body.ok, false)
    assert.equal(offlineCreate.body.error, 'dsh_offline')
    const shutdown = await request(offlineDiscovery.port, offlineDiscovery.token, 'POST', '/shutdown', {})
    assert.equal(shutdown.body.ok, true)
    const exitCode = await within(offlineSidecar.exitedPromise, 5000, 'offline sidecar never exited')
    assert.equal(exitCode, 0)
  } finally {
    await rm(offlineRoot, { recursive: true, force: true })
  }
})

test('one sidecar, both directions: the DSH→AG and AG→DSH roads answer the same pinned shapes', async (t) => {
  const fake = await startFakeDshDoor({ pid: process.pid, token: DOOR_TOKEN })
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-both-'))
  const project = join(root, 'project')
  await mkdir(join(project, '.superworker'), { recursive: true })
  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR, 'utf8')
  const discoveryFile = join(root, 'sidecar-discovery.json')
  await layDoorFile(join(root, 'doors'), fake.port())

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
    SW_SIDECAR_DATA_DIR: join(root, 'data'),
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DSH_DOORS_DIR: join(root, 'doors'),
    SW_DOORS_DIR: join(root, 'ag-doors'),
  })

  try {
    await within(sidecar.ready, 5000, 'sidecar never became ready')
    const { port, token } = JSON.parse(await readFile(discoveryFile, 'utf8'))
    const registered = await request(port, token, 'POST', '/projects/register', { path: project })
    assert.equal(registered.body.ok, true)

    // The DSH → AG road: the executor session envelope.
    const agSession = await request(port, token, 'POST', '/sessions/create', { project, prompt: 'hold the node on AG', model: 'flash' })
    assert.equal(agSession.body.ok, true)
    assert.equal(agSession.body.session.state, 'idle')
    // The AG → DSH road: the adapter session envelope, the same pinned shape.
    const dshSession = await request(port, token, 'POST', '/dsh/sessions/create', { path: project, prompt: 'hold the node on DSH', model: 'deepseek/glm-5.3-flash' })
    assert.equal(dshSession.body.ok, true)
    assert.equal(dshSession.body.session.state, 'created')

    if (validate) {
      const responseSchema = await schemaOf('control-plane-response')
      assert.deepEqual(validate(responseSchema, agSession.body), [], 'the AG road envelope satisfies the pinned contract')
      assert.deepEqual(validate(responseSchema, dshSession.body), [], 'the DSH road envelope satisfies the pinned contract')
      assert.deepEqual(validate(await schemaOf('sidecar-session'), agSession.body.session), [])
      assert.deepEqual(validate(await schemaOf('sidecar-session'), dshSession.body.session), [])
    }
    assert.notEqual(agSession.body.session.id, dshSession.body.session.id, 'the two roads never mint one session')

    const persisted = JSON.parse(await readFile(join(root, 'data', 'sessions.json'), 'utf8'))
    assert.deepEqual(
      persisted.sessions.map((entry) => entry.id),
      [agSession.body.session.id],
      'the executor registry stays the AG sessions alone; DSH sessions live only on the reverse face',
    )

    const shutdown = await request(port, token, 'POST', '/shutdown', {})
    assert.equal(shutdown.body.ok, true)
    assert.equal(await within(sidecar.exitedPromise, 5000, 'sidecar never exited'), 0)
  } finally {
    if (!sidecar.exited()) sidecar.child.kill()
    await fake.stop()
    await rm(root, { recursive: true, force: true })
  }
})

test('AG -> DSH surfaces model_required from DSH inbound door cleanly across /dsh/sessions/create and /conduct/advance', async () => {
  const fake = await startFakeDshDoor({ pid: process.pid, token: DOOR_TOKEN, requireExplicitModel: true })
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-dsh-model-req-'))
  const doorsDir = join(root, 'doors')
  const agDoorsDir = join(root, 'ag-doors')
  const project = join(root, 'project')
  await mkdir(project, { recursive: true })
  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR, 'utf8')
  const discoveryFile = join(root, 'runtime', 'sidecar-discovery.json')
  const dataDir = join(root, 'data')
  await layDoorFile(doorsDir, fake.port())

  const core = await import('../sidecars/superworker/vendor/superworker-core/dist/index.mjs')
  const engine = core.open(project, { homeDir: join(root, 'engine-home') })
  await engine.ledger.init()
  const node = await engine.ledger.dag.add({ title: 'cross-host DSH node', mode: 'auto' })
  await engine.ledger.cycles.start({ id: 'guard', title: 'Guard', nodes: [node.id] })

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: discoveryFile,
    SW_SIDECAR_DATA_DIR: dataDir,
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DSH_DOORS_DIR: doorsDir,
    SW_DOORS_DIR: agDoorsDir,
    SW_CONDUCTOR_HOME_DIR: join(root, 'engine-home'),
  })

  try {
    await within(sidecar.ready, 5000, 'sidecar never became ready')
    const { port, token } = JSON.parse(await readFile(discoveryFile, 'utf8'))
    await request(port, token, 'POST', '/projects/register', { path: project })

    const reverseRefused = await request(port, token, 'POST', '/dsh/sessions/create', {
      path: project,
      prompt: 'run without model',
    })
    assert.equal(reverseRefused.status, 200)
    assert.equal(reverseRefused.body.ok, false)
    assert.equal(reverseRefused.body.error, 'model_required')
    if (validate) {
      assert.deepEqual(validate(await schemaOf('control-plane-response'), reverseRefused.body), [])
    }

    const conductRefused = await request(port, token, 'POST', '/conduct/advance', {
      root: project,
      cycle: 'guard',
      host: 'dsh',
    })
    assert.equal(conductRefused.status, 200)
    assert.equal(conductRefused.body.ok, false)
    assert.equal(conductRefused.body.error, 'model_required')

    const dispatchRefused = await request(port, token, 'POST', '/conduct/dispatch', {
      root: project,
      cycle: 'guard',
      node: node.id,
      host: 'dsh',
    })
    assert.equal(dispatchRefused.status, 200)
    assert.equal(dispatchRefused.body.ok, false)
    assert.equal(dispatchRefused.body.error, 'model_required')

    const allowed = await request(port, token, 'POST', '/dsh/sessions/create', {
      path: project,
      prompt: 'run with explicit model',
      model: 'zhipu/glm-5.3-flash',
    })
    assert.equal(allowed.status, 200)
    assert.equal(allowed.body.ok, true)
    assert.equal(allowed.body.session.state, 'created')

    const shutdown = await request(port, token, 'POST', '/shutdown', {})
    assert.equal(shutdown.status, 200)
    assert.equal(await within(sidecar.exitedPromise, 5000, 'sidecar never exited'), 0)
  } finally {
    if (!sidecar.exited()) sidecar.child.kill()
    await fake.stop()
    await rm(root, { recursive: true, force: true })
  }
})
