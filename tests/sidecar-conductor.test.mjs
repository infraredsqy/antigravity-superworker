import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { open, readRelayFaults } from '../sidecars/superworker/vendor/superworker-core/dist/index.mjs'
import { startFakeCodexDoor } from './helpers/fake-codex-door.mjs'
import { createPreflightHostProbe, hostsProbe } from '../sidecars/superworker/hosts-probe.mjs'
import { SidecarRegistry } from '../sidecars/superworker/registry.mjs'
import { createRequestHandler } from '../sidecars/superworker/control-plane.mjs'
import {
  CONDUCT_DISCOVERY_KIND,
  CONDUCT_PATH,
  RETRYABLE_TERMINATION_REASON,
  TERMINAL_CUSTOM_HOOK,
  conductDiscoveryPath,
  createConductor,
  resolveConductHost,
} from '../sidecars/superworker/conductor.mjs'
import { handleStopPayload, readConductDiscovery } from '../hooks/stop-bridge.mjs'
import { dshDoorRecord, startFakeDshDoor } from './helpers/fake-dsh-door.mjs'
import { fakeExecutor, fakeExecutorSource } from './helpers/fake-executor.mjs'
import { request, startSidecar } from './helpers/sidecar-harness.mjs'

/**
 * The sidecar's own Conductor, driven end to end with no DSH anywhere: the inlined engine, a real
 * `.superworker/` record tree in a temporary workspace, a scripted executor standing in for
 * `agentapi`, and the `Stop` callback arriving the way Antigravity's hook delivers it. Every
 * assertion is an invariant of the closure — which session was opened, whether a node was settled,
 * which road a knock took — never a layout or an internal function name.
 */

const VENDOR_ROOT = fileURLToPath(new URL('../sidecars/superworker/vendor/superworker-core', import.meta.url))
const TOKEN = 'conduct-test-token-0123456789'

/**
 * One sandbox: a temporary workspace with its `.superworker/` tree, one machine layer both the
 * engine and the conductor read, a scripted executor, and a conductor whose log and backoff wait are
 * captured instead of written and slept.
 */
async function sandbox(t, overrides = {}) {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-conduct-'))
  const home = join(root, 'home')
  const project = join(root, 'project')
  const dataDir = join(root, 'data')
  await mkdir(project, { recursive: true })
  const engine = open(project, { homeDir: home })
  await engine.ledger.init()
  const executor = fakeExecutor({ sessionIdPrefix: 'ag' })
  const logs = []
  const waits = []
  const registry = new SidecarRegistry(dataDir)
  await registry.load()
  const conduct = await createConductor({
    vendorRoot: VENDOR_ROOT,
    dataDir,
    registry,
    executor,
    token: TOKEN,
    env: { SW_CONDUCTOR_HOME_DIR: home },
    homeDir: home,
    log: (line) => logs.push(line),
    backoffMs: 50,
    delay: async (ms) => {
      waits.push(ms)
    },
    ...overrides,
  })
  /* The control plane publishes its address as soon as it listens, exactly as `main.mjs` does; the
   * callback record needs a door before it can name one. */
  await conduct.publish({ port: 41_234, host: '127.0.0.1', token: TOKEN })
  t.after(async () => {
    await conduct.dispose()
    await rm(root, { recursive: true, force: true })
  })
  return { root, home, project, dataDir, engine, executor, registry, conduct, logs, waits }
}

/** One two-leg line: a first node, and a second that depends on it. */
async function twoLegLine(engine, id = 'relay') {
  const first = await engine.ledger.dag.add({ title: 'first leg' })
  const second = await engine.ledger.dag.add({ title: 'second leg', depends_on: [first.id] })
  await engine.ledger.cycles.start({ id, title: 'Relay line', nodes: [first.id, second.id] })
  return { id, first, second }
}

/** The control plane's own listener, the way `main.mjs` serves it: one handler, one JSON answer. */
async function startControlPlane(handler) {
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', async () => {
      const answer = await handler(req.method, req.url, req.headers, Buffer.concat(chunks).toString('utf8'))
        .catch(() => ({ status: 500, body: { ok: false, error: 'internal_error' } }))
      res.writeHead(answer.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(answer.body))
    })
  })
  await new Promise((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()))
  return {
    port: server.address().port,
    close: () => new Promise((resolveClose) => server.close(() => resolveClose())),
  }
}

/** The conductor verbs ride the shared loopback request, always as POSTs. */
const httpPost = (port, token, path, body) => request(port, token, 'POST', path, body)

/** One node's session note off the record tree, parsed — the file a dispatch lands its run entry in. */
const sessionNoteOf = async (project, nodeId) =>
  JSON.parse(await readFile(join(project, '.superworker', 'meta', 'sessions', `${nodeId}.json`), 'utf8'))

test('a dispatch lands its run note with the real host word, and a reused session never lands twice', async (t) => {
  const s = await sandbox(t)
  const { id, first, second } = await twoLegLine(s.engine)

  const started = await s.conduct.advance({ root: s.project, cycle: id })
  assert.equal(started.ok, true)
  const note = await sessionNoteOf(s.project, first.id)
  assert.equal(note.v, 1)
  assert.deepEqual(note.run.map((entry) => [entry.session, entry.host]), [['ag-1', 'antigravity']], 'the run note names this host, never a dsh fallback')
  assert.ok(typeof note.run[0].at === 'string' && note.run[0].at.length > 0)

  /* The carry from a judged round notes the next leg the same way. */
  await s.engine.conductor.handoff({ cycle: id, node: first.id, status: 'completed', summary: 'first leg done' })
  const judged = await s.conduct.stopNotice({ sessionId: 'ag-1', fullyIdle: true })
  assert.equal(judged.action, 'settled')
  const carried = await sessionNoteOf(s.project, second.id)
  assert.deepEqual(carried.run.map((entry) => [entry.session, entry.host]), [['ag-2', 'antigravity']])

  /* A rework that reuses the woken session adds nothing: the note keeps its one run entry. */
  const waited = await s.conduct.stopNotice({ sessionId: 'ag-2', fullyIdle: true })
  assert.equal(waited.action, 'wait')
  const rework = await s.conduct.dispatchCell({ root: s.project, cycle: id, node: second.id, rework: true })
  assert.equal(rework.ok, true)
  assert.equal(rework.session, 'ag-2', 'the rework reuses the session that already ran a round')
  const reused = await sessionNoteOf(s.project, second.id)
  assert.deepEqual(reused.run.map((entry) => [entry.session, entry.host]), [['ag-2', 'antigravity']], 'no second entry for the same session')
})

test('a cross-host dispatch notes the target host word and lands no capability record of this host', async (t) => {
  const door = await startFakeDshDoor({ pid: process.pid })
  t.after(() => door.stop())
  const doorFile = join(tmpdir(), `ag-sw-conduct-note-dsh-${process.pid}-${Date.now()}.json`)
  await writeFile(doorFile, JSON.stringify(dshDoorRecord({ port: door.port() })), 'utf8')
  t.after(() => rm(doorFile, { force: true }))

  const s = await sandbox(t, { env: { SW_CONDUCT_HOST: 'dsh', SW_DSH_DOOR_FILE: doorFile } })
  const { id, first } = await twoLegLine(s.engine)
  const started = await s.conduct.advance({ root: s.project, cycle: id, model: 'deepseek/glm-5.3-flash' })
  assert.equal(started.ok, true)
  assert.equal(started.host, 'dsh')
  const note = await sessionNoteOf(s.project, first.id)
  assert.deepEqual(note.run.map((entry) => [entry.session, entry.host]), [['door-1', 'dsh']], 'the note names the host the session really opened on')
  assert.equal(existsSync(join(s.project, '.superworker', 'meta', 'host.json')), false, 'a dsh road writes no antigravity capability record')
})

test('the capability record lands beside the first antigravity dispatch, and never claims a fork', async (t) => {
  /* A fresh tree: the first dispatch states exactly what this host can do. */
  const fresh = await sandbox(t)
  const { id, first } = await twoLegLine(fresh.engine)
  const capFile = join(fresh.project, '.superworker', 'meta', 'host.json')
  assert.equal(existsSync(capFile), false)
  await fresh.conduct.advance({ root: fresh.project, cycle: id })
  assert.deepEqual(JSON.parse(await readFile(capFile, 'utf8')), { v: 1, host: 'antigravity', fork: false, compact: false })

  /* If the capability record is removed mid-process, the next dispatch restores it cleanly. */
  await unlink(capFile)
  assert.equal(existsSync(capFile), false)
  await fresh.conduct.dispatchCell({ root: fresh.project, cycle: id, node: first.id, rework: true })
  assert.deepEqual(JSON.parse(await readFile(capFile, 'utf8')), { v: 1, host: 'antigravity', fork: false, compact: false })

  /* A statement another host wrote stays on disk byte for byte: this side never overwrites a word it did not spell. */
  const foreign = await sandbox(t)
  const { id: foreignCycle } = await twoLegLine(foreign.engine)
  const foreignFile = join(foreign.project, '.superworker', 'meta', 'host.json')
  const foreignWords = `${JSON.stringify({ v: 1, host: 'dsh', fork: true, compact: true }, null, 2)}\n`
  await writeFile(foreignFile, foreignWords, 'utf8')
  await foreign.conduct.advance({ root: foreign.project, cycle: foreignCycle })
  assert.equal(await readFile(foreignFile, 'utf8'), foreignWords, 'a dsh statement is never overwritten by this host')

  /* A forged fork under this host's own word is corrected to what this host can really do. */
  const forged = await sandbox(t)
  const { id: forgedCycle } = await twoLegLine(forged.engine)
  const forgedFile = join(forged.project, '.superworker', 'meta', 'host.json')
  await writeFile(forgedFile, JSON.stringify({ v: 1, host: 'antigravity', fork: true }), 'utf8')
  await forged.conduct.advance({ root: forged.project, cycle: forgedCycle })
  assert.deepEqual(JSON.parse(await readFile(forgedFile, 'utf8')), { v: 1, host: 'antigravity', fork: false, compact: false }, 'a claimed fork this host cannot run is corrected, never preserved')
})

test('a two-leg line carries itself: the first round closes and the second leg opens', async (t) => {
  const s = await sandbox(t)
  const { id, first, second } = await twoLegLine(s.engine)

  const started = await s.conduct.advance({ root: s.project, cycle: id })
  assert.equal(started.ok, true)
  assert.equal(started.host, 'antigravity')
  assert.deepEqual(started.sessions, ['ag-1'], 'the first leg opened one session')
  assert.equal(s.executor.created.length, 1)
  assert.ok(s.executor.created[0].prompt.includes(first.id), 'the session was handed the first node')

  /* The worker files its verdict; the round then goes fully idle and the callback lands. */
  await s.engine.conductor.handoff({ cycle: id, node: first.id, status: 'completed', summary: 'first leg done' })
  const answer = await s.conduct.stopNotice({ sessionId: 'ag-1', fullyIdle: true, terminationReason: 'NO_TOOL_CALL' })
  assert.equal(answer.action, 'settled')
  assert.deepEqual(answer.sessions, ['ag-2'], 'the second leg opened from the stop alone')
  assert.equal(answer.settled, 'completed', 'the verdict the worker handed in closed the node')
  assert.equal(s.executor.created.length, 2)
  assert.ok(s.executor.created[1].prompt.includes(second.id), 'the second session works the second node')

  assert.equal((await s.engine.ledger.cycles.standing(id, first.id)).standing, 'walked')
  assert.equal((await s.engine.ledger.cycles.standing(id, second.id)).standing, 'holding')
  assert.equal(s.registry.getSession('ag-1').project, s.project, 'the session joined the sidecar registry')

  /* The machine-local callback record names the sessions this process owns, and only those. */
  const record = JSON.parse(await readFile(conductDiscoveryPath(s.dataDir), 'utf8'))
  assert.equal(record.kind, CONDUCT_DISCOVERY_KIND)
  assert.equal(record.path, CONDUCT_PATH)
  assert.equal(record.auth, 'bearer')
  assert.equal(record.host, '127.0.0.1')
  assert.equal(record.pid, process.pid)
  assert.deepEqual(record.sessions, ['ag-2'], 'the settled session left the table, the live one stays')

  /* The normal road: the worker settled its own node, so the judge settles nothing twice and only
   * carries the plan — which here has nothing left to open. */
  await s.engine.conductor.handoff({ cycle: id, node: second.id, status: 'completed', summary: 'second leg done' })
  await s.engine.conductor.close({ cycle: id, node: second.id })
  const last = await s.conduct.stopNotice({ sessionId: 'ag-2', fullyIdle: true })
  assert.equal(last.action, 'settled')
  assert.equal(last.plan, 'stop_pipeline')
  assert.equal(last.settled, null, 'an already-settled node is never settled a second time')
  assert.equal(s.executor.created.length, 2)

  /* A clean stop withdraws the record: a stopped sidecar publishes nothing to misroute a knock. */
  await s.conduct.dispose()
  assert.equal(existsSync(conductDiscoveryPath(s.dataDir)), false)
})

test('a stop with background work still out is ignored, and the node keeps its claim', async (t) => {
  const s = await sandbox(t)
  const { id, first } = await twoLegLine(s.engine)
  await s.conduct.advance({ root: s.project, cycle: id })
  /* Even a real verdict on disk does not make an intermediate stop the round's end. */
  await s.engine.conductor.handoff({ cycle: id, node: first.id, status: 'completed', summary: 'not the end yet' })

  const answer = await s.conduct.stopNotice({ sessionId: 'ag-1', fullyIdle: false, terminationReason: 'NO_TOOL_CALL' })
  assert.equal(answer.action, 'ignored')
  assert.equal(answer.reason, 'not-fully-idle')
  assert.equal((await s.engine.ledger.cycles.standing(id, first.id)).standing, 'holding', 'the node stays in hand')
  assert.equal((await s.engine.ledger.cycles.standing(id, first.id)).signal.status, 'completed', 'the ticket is untouched')
  assert.equal(s.executor.created.length, 1, 'no next leg is opened on an intermediate stop')
  assert.ok(s.logs.some((line) => line.reason === 'not-fully-idle'), 'the log says why it was ignored')

  /* The fully idle stop that follows is the one that judges. */
  const settled = await s.conduct.stopNotice({ sessionId: 'ag-1', fullyIdle: true, terminationReason: 'NO_TOOL_CALL' })
  assert.equal(settled.action, 'settled')
  assert.equal((await s.engine.ledger.cycles.standing(id, first.id)).standing, 'walked')
})

test('rework reuses a session that ran a round, and never writes to an empty one', async (t) => {
  const s = await sandbox(t)
  const { id, first } = await twoLegLine(s.engine)
  const started = await s.conduct.advance({ root: s.project, cycle: id })
  assert.deepEqual(started.sessions, ['ag-1'], 'the opening round opened the session the executor minted')
  assert.equal(s.executor.created.length, 1, 'the opening round opened exactly one session')

  /* A rework before any round finished: the session has never been invoked, so it is empty and the
   * probe's hard boundary applies — nothing may be sent to it, and a fresh session opens instead. */
  const early = await s.conduct.dispatchCell({ root: s.project, cycle: id, node: first.id, rework: true })
  assert.equal(early.ok, true)
  assert.equal(early.session, 'ag-2', 'an empty session is never written to')
  assert.deepEqual(s.executor.woken, [], 'no message was sent to any session')
  assert.equal(s.executor.created.length, 2)

  /* A round on that session finishes; from then on the same cell keeps its conversation. */
  const ended = await s.conduct.stopNotice({ sessionId: 'ag-2', fullyIdle: true })
  assert.equal(ended.action, 'wait', 'a round that handed no verdict waits; it is never forced closed')
  const later = await s.conduct.dispatchCell({ root: s.project, cycle: id, node: first.id, rework: true })
  assert.equal(later.session, 'ag-2', 'the rework reuses the session that already ran a round')
  assert.equal(s.executor.created.length, 2, 'no third session was opened')
  assert.deepEqual(s.executor.woken.map((call) => call.sessionId), ['ag-2'])
  assert.ok(typeof s.executor.woken[0].prompt === 'string' && s.executor.woken[0].prompt.length > 0)
})

test('the budget gate stops the line: nothing settles, nothing retries, and no next leg opens', async (t) => {
  const s = await sandbox(t)
  const { id, first } = await twoLegLine(s.engine)
  await s.conduct.advance({ root: s.project, cycle: id })
  await s.engine.conductor.handoff({ cycle: id, node: first.id, status: 'completed', summary: 'gate cut it' })

  const answer = await s.conduct.stopNotice({
    sessionId: 'ag-1',
    fullyIdle: true,
    terminationReason: TERMINAL_CUSTOM_HOOK,
  })
  assert.equal(answer.action, 'halted')
  assert.equal(answer.reason, 'budget-gate')
  const standing = await s.engine.ledger.cycles.standing(id, first.id)
  assert.equal(standing.standing, 'holding', 'the node is not settled by a gate-cut round')
  assert.equal(standing.signal.status, 'completed', 'the verdict on disk is left exactly as it landed')
  assert.equal((await s.engine.ledger.cycles.show(id)).paused, true, 'the line is parked')
  assert.equal(s.executor.created.length, 1, 'no next leg is opened')
  assert.deepEqual(s.executor.woken, [], 'a terminal word is never retried')

  const halted = s.logs.filter((line) => line.action === 'halted')
  assert.equal(halted.length, 1, 'one readable line says what stopped the line')
  assert.equal(halted[0].terminationReason, TERMINAL_CUSTOM_HOOK)

  /* A parked line claims and opens nothing, even when somebody asks it again. */
  const again = await s.conduct.advance({ root: s.project, cycle: id })
  assert.equal(again.ok, true)
  assert.deepEqual(again.sessions, [])
  assert.equal(s.executor.created.length, 1)
})

test('a checkpoint gate stops the line at the node it closed', async (t) => {
  const s = await sandbox(t)
  const gate = await s.engine.ledger.dag.add({ title: 'human gate', mode: 'checkpoint' })
  const after = await s.engine.ledger.dag.add({ title: 'after the gate', depends_on: [gate.id] })
  await s.engine.ledger.cycles.start({ id: 'gate', title: 'Gated line', nodes: [gate.id, after.id] })

  const started = await s.conduct.advance({ root: s.project, cycle: 'gate' })
  assert.deepEqual(started.sessions, ['ag-1'])
  await s.engine.conductor.handoff({ cycle: 'gate', node: gate.id, status: 'completed', summary: 'gate done' })

  const answer = await s.conduct.stopNotice({ sessionId: 'ag-1', fullyIdle: true })
  assert.equal(answer.action, 'settled')
  assert.equal(answer.plan, 'stop_pipeline', 'the checkpoint gate is what the plan says next')
  assert.equal(answer.settled, 'completed', 'closing the gate node is the round it earned')
  assert.equal(s.executor.created.length, 1, 'the next leg never opens past a checkpoint')

  assert.equal((await s.engine.ledger.cycles.standing('gate', gate.id)).standing, 'walked')
  assert.equal((await s.engine.ledger.cycles.standing('gate', after.id)).standing, 'nothing')
  assert.equal((await s.conduct.plan({ root: s.project, cycle: 'gate' })).plan.action, 'stop_pipeline')

  /* Nor does a hand-asked advance cross it. */
  const forced = await s.conduct.advance({ root: s.project, cycle: 'gate' })
  assert.deepEqual(forced.sessions, [])
  assert.equal(s.executor.created.length, 1)
})

test('an ERROR round walks the bounded recovery chain: the claim comes down, then the cell goes back out', async (t) => {
  const s = await sandbox(t, { backoffMs: 50, retryLimit: 1 })
  const { id, first } = await twoLegLine(s.engine)
  await s.conduct.advance({ root: s.project, cycle: id })

  const recovered = await s.conduct.stopNotice({
    sessionId: 'ag-1',
    fullyIdle: true,
    terminationReason: RETRYABLE_TERMINATION_REASON,
    error: 'region blocked',
  })
  assert.equal(recovered.action, 'settled')
  assert.equal(recovered.reason, 'retry')
  assert.equal(recovered.attempt, 1)
  assert.deepEqual(s.waits, [50], 'exactly one backoff wait precedes the re-dispatch')
  assert.deepEqual(s.executor.woken.map((call) => call.sessionId), ['ag-1'], 'the rework reuses the session that ran the round')
  assert.equal(s.executor.created.length, 1, 'no second conversation is paid for')
  assert.equal((await s.engine.ledger.cycles.standing(id, first.id)).standing, 'holding', 'the cell stays in hand for the retry')

  /* The chain is bounded: the second ERROR notice spends the one retry and gives up on that cell. */
  const spent = await s.conduct.stopNotice({
    sessionId: 'ag-1',
    fullyIdle: true,
    terminationReason: RETRYABLE_TERMINATION_REASON,
    error: 'still blocked',
  })
  assert.equal(spent.action, 'refused')
  assert.equal(spent.reason, 'recovery-spent')
  assert.deepEqual(s.waits, [50], 'a spent chain waits for nothing')
  assert.equal(s.executor.created.length, 1, 'nothing more is opened')
  assert.ok(s.logs.some((line) => line.action === 'recovery-spent'))
})

test('the Stop hook routes by ownership: the sidecar knocks its own door, and DSH keeps its own road', async (t) => {
  const s = await sandbox(t)
  const { id, first } = await twoLegLine(s.engine)
  const handler = createRequestHandler({
    token: TOKEN,
    protocolVersion: '1',
    registry: s.registry,
    executor: s.executor,
    conduct: s.conduct,
    readProjectRecords: async () => ({ ok: true }),
  })
  const plane = await startControlPlane(handler)
  t.after(() => plane.close())
  await s.conduct.publish({ port: plane.port, host: '127.0.0.1', token: TOKEN })

  /* DSH's own record in this workspace, pointed at a stub door that counts its knocks. */
  const dshKnocks = []
  const dshStub = http.createServer((req, res) => {
    dshKnocks.push({ url: req.url, cookie: req.headers.cookie })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, action: 'settled' }))
  })
  await new Promise((resolveListen) => dshStub.listen(0, '127.0.0.1', () => resolveListen()))
  t.after(() => new Promise((resolveClose) => dshStub.close(() => resolveClose())))
  await mkdir(join(s.project, '.superworker', 'meta'), { recursive: true })
  await writeFile(
    join(s.project, '.superworker', 'meta', 'stop-callback.json'),
    JSON.stringify({
      kind: 'superworker-stop-callback',
      port: dshStub.address().port,
      path: '/superworker/stop',
      cookie: 'sw_stop',
      token: 'dsh-token',
    }),
    'utf8',
  )

  const conductFile = conductDiscoveryPath(s.dataDir)
  await s.conduct.advance({ root: s.project, cycle: id })
  await s.engine.conductor.handoff({ cycle: id, node: first.id, status: 'completed', summary: 'first leg done' })

  /* A session this sidecar opened: its knock goes to the sidecar's door, and nowhere else. */
  const answers = await handleStopPayload(
    { conversationId: 'ag-1', fullyIdle: true, terminationReason: 'NO_TOOL_CALL', workspacePaths: [s.project] },
    { conductFile },
  )
  assert.equal(answers.length, 1)
  assert.equal(answers[0].road, 'conduct')
  assert.equal(answers[0].status, 200)
  assert.equal(answers[0].body.action, 'settled')
  assert.equal(dshKnocks.length, 0, 'DSH is never told about a session it does not hold')
  assert.equal(s.executor.created.length, 2, 'the wholly idle stop carried the line to the second leg')

  /* A session the sidecar never opened is ignored — no cross-host DSH callback. */
  const dshOnly = await handleStopPayload(
    { conversationId: 'dsh-owned-1', fullyIdle: true, workspacePaths: [s.project] },
    { conductFile },
  )
  assert.deepEqual(dshOnly, [])
  assert.equal(dshKnocks.length, 0, 'the DSH door is never knocked')

  /* The sidecar's door itself refuses what is not its business, behind the same bearer gate. */
  const unregistered = await httpPost(plane.port, TOKEN, CONDUCT_PATH, { sessionId: 'nobody', fullyIdle: true })
  assert.equal(unregistered.status, 200)
  assert.equal(unregistered.body.action, 'ignored')
  assert.equal(unregistered.body.reason, 'session-not-registered')
  const notIdle = await httpPost(plane.port, TOKEN, CONDUCT_PATH, { sessionId: 'ag-2', fullyIdle: false })
  assert.equal(notIdle.body.action, 'ignored')
  assert.equal(notIdle.body.reason, 'not-fully-idle')
  const denied = await httpPost(plane.port, null, CONDUCT_PATH, { sessionId: 'ag-2', fullyIdle: true })
  assert.equal(denied.status, 401, 'the callback rides the control plane’s own bearer gate')
  const malformed = await httpPost(plane.port, TOKEN, CONDUCT_PATH, { sessionId: 'ag-2', fullyIdle: 'yes' })
  assert.equal(malformed.status, 400, 'fullyIdle is a boolean, never a word')
})

test('the control plane carries the conductor’s four words behind its own bearer gate', async (t) => {
  const s = await sandbox(t)
  const { id, first } = await twoLegLine(s.engine)
  const plane = await startControlPlane(createRequestHandler({
    token: TOKEN,
    protocolVersion: '1',
    registry: s.registry,
    executor: s.executor,
    conduct: s.conduct,
    readProjectRecords: async () => ({ ok: true }),
  }))
  t.after(() => plane.close())

  /* The conversation's road rides the very gate the callback does: no bearer, no request. */
  const denied = await httpPost(plane.port, null, '/conduct/advance', { root: s.project })
  assert.equal(denied.status, 401)
  assert.equal(denied.body.ok, false)

  /* The body is the closed four-key set: a missing root, an unknown key and an empty word are all
   * `invalid_body`; a root that is not absolute is refused before it can name a workspace. */
  const missingRoot = await httpPost(plane.port, TOKEN, '/conduct/plan', { cycle: id })
  assert.equal(missingRoot.status, 400)
  assert.equal(missingRoot.body.error, 'invalid_body')
  const unknownKey = await httpPost(plane.port, TOKEN, '/conduct/plan', { root: s.project, unknownKey: 'x' })
  assert.equal(unknownKey.status, 400)
  assert.equal(unknownKey.body.error, 'invalid_body')
  const emptyWord = await httpPost(plane.port, TOKEN, '/conduct/plan', { root: s.project, cycle: '' })
  assert.equal(emptyWord.status, 400)
  assert.equal(emptyWord.body.error, 'invalid_body')
  const relative = await httpPost(plane.port, TOKEN, '/conduct/plan', { root: 'project' })
  assert.equal(relative.status, 200)
  assert.equal(relative.body.ok, false)
  assert.equal(relative.body.error, 'path_not_absolute')

  /* `plan` is the read-only word: it answers the next step and leaves the record tree, the claims and
   * the executor exactly where they were. */
  const before = JSON.stringify(await s.engine.ledger.cycles.show(id))
  const planned = await httpPost(plane.port, TOKEN, '/conduct/plan', { root: s.project, cycle: id })
  assert.equal(planned.status, 200)
  assert.equal(planned.body.ok, true)
  assert.equal(planned.body.plan.action, 'dispatch')
  assert.equal(JSON.stringify(await s.engine.ledger.cycles.show(id)), before, 'plan writes no record')
  assert.equal((await s.engine.ledger.cycles.standing(id, first.id)).standing, 'holding', 'the opening claim stays in hand')
  assert.equal(s.executor.created.length, 0, 'plan opens no session')

  /* `advance` is the one that carries the line: the same conductor, one leg out. */
  const advanced = await httpPost(plane.port, TOKEN, '/conduct/advance', { root: s.project, cycle: id })
  assert.equal(advanced.status, 200)
  assert.equal(advanced.body.ok, true)
  assert.equal(advanced.body.host, 'antigravity')
  assert.deepEqual(advanced.body.sessions, ['ag-1'])
  assert.equal(s.executor.created.length, 1)

  /* `pause` / `resume` are the line's own parked bit, answered through the same door. */
  const paused = await httpPost(plane.port, TOKEN, '/conduct/pause', { root: s.project, cycle: id })
  assert.equal(paused.body.ok, true)
  assert.equal((await s.engine.ledger.cycles.show(id)).paused, true)
  const resumed = await httpPost(plane.port, TOKEN, '/conduct/resume', { root: s.project, cycle: id })
  assert.equal(resumed.body.ok, true)
  assert.ok(!(await s.engine.ledger.cycles.show(id)).paused, 'resume takes the parked bit off')

  /* A conductor refusal keeps the envelope's `{ ok: false, error }` shape, its code as the word. */
  const refused = await httpPost(plane.port, TOKEN, '/conduct/advance', { root: s.project, cycle: 'no-such-line' })
  assert.equal(refused.status, 200)
  assert.equal(refused.body.ok, false)
  assert.ok(typeof refused.body.error === 'string' && refused.body.error.length > 0)
  assert.notEqual(refused.body.error, 'invalid_body')

  /* A control plane assembled without a conductor answers, never throws. */
  const barePlane = await startControlPlane(createRequestHandler({
    token: TOKEN,
    protocolVersion: '1',
    registry: s.registry,
    executor: s.executor,
    readProjectRecords: async () => ({ ok: true }),
  }))
  t.after(() => barePlane.close())
  const unavailable = await httpPost(barePlane.port, TOKEN, '/conduct/plan', { root: s.project })
  assert.equal(unavailable.status, 200)
  assert.equal(unavailable.body.ok, false)
  assert.equal(unavailable.body.error, 'conductor_unavailable')
})

test('the host knob sends a line to DSH through the inbound door instead of agentapi', async (t) => {
  const door = await startFakeDshDoor({ pid: process.pid })
  t.after(() => door.stop())
  const doorFile = join(tmpdir(), `ag-sw-conduct-door-${process.pid}-${Date.now()}.json`)
  await writeFile(
    doorFile,
    JSON.stringify(dshDoorRecord({ port: door.port() })),
    'utf8',
  )
  t.after(() => rm(doorFile, { force: true }))

  const s = await sandbox(t, { env: { SW_CONDUCT_HOST: 'dsh', SW_DSH_DOOR_FILE: doorFile } })
  const { id, first } = await twoLegLine(s.engine)
  const started = await s.conduct.advance({ root: s.project, cycle: id, model: 'deepseek/glm-5.3-flash' })
  assert.equal(started.ok, true)
  assert.equal(started.host, 'dsh')
  assert.deepEqual(started.sessions, ['door-1'], 'the DSH door named the session')
  assert.equal(s.executor.created.length, 0, 'agentapi was never asked')
  assert.equal(door.state.opens.length, 1)
  assert.equal(door.state.opens[0].cwd, s.project)
  assert.ok(door.state.opens[0].prompt.includes(first.id))

  /* Rework on DSH opens a fresh session via `/open` (fire-and-forget, no cross-host wake). */
  const rework = await s.conduct.dispatchCell({ root: s.project, cycle: id, node: first.id, rework: true, model: 'deepseek/glm-5.3-flash' })
  assert.equal(rework.ok, true)
  assert.equal(rework.session, 'door-2')
  assert.equal(door.state.opens.length, 2, 'the rework opened a fresh DSH session')
  assert.deepEqual(door.state.wakes, [])
})

test('the host word resolves call over env over the data directory record over the factory', async (t) => {
  assert.equal(resolveConductHost({ env: {} }), 'antigravity')
  assert.equal(resolveConductHost({ env: {}, record: { host: 'dsh' } }), 'dsh')
  assert.equal(resolveConductHost({ env: { SW_CONDUCT_HOST: 'antigravity' }, record: { host: 'dsh' } }), 'antigravity')
  assert.equal(resolveConductHost({ env: { SW_CONDUCT_HOST: 'dsh' }, override: 'antigravity' }), 'antigravity')
  assert.equal(resolveConductHost({ env: { SW_CONDUCT_HOST: 'nope' }, record: { host: 'also-nope' } }), 'antigravity')

  /* The data directory's own record is what a deployment without environment plumbing writes. */
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-conduct-knob-'))
  const project = join(root, 'project')
  const dataDir = join(root, 'data')
  await mkdir(project, { recursive: true })
  await mkdir(dataDir, { recursive: true })
  const engine = open(project, { homeDir: join(root, 'home') })
  await engine.ledger.init()
  await twoLegLine(engine)
  await writeFile(join(dataDir, 'conductor.json'), JSON.stringify({ host: 'dsh' }), 'utf8')

  const executor = fakeExecutor({ sessionIdPrefix: 'ag' })
  const conductor = await createConductor({
    vendorRoot: VENDOR_ROOT,
    dataDir,
    executor,
    token: TOKEN,
    env: {},
    homeDir: join(root, 'home'),
    log: () => {},
  })
  t.after(async () => {
    await conductor.dispose()
    await rm(root, { recursive: true, force: true })
  })
  const plan = await conductor.plan({ root: project, cycle: 'relay' })
  assert.equal(plan.host, 'dsh', 'the settings record chose the host')
  /* The one call's own word still wins over the record. */
  const overridden = await conductor.plan({ root: project, cycle: 'relay', host: 'antigravity' })
  assert.equal(overridden.host, 'antigravity')
})

test('the callback record is judged strictly, and a dead publisher is no publisher at all', async (t) => {
  const s = await sandbox(t)
  const { id } = await twoLegLine(s.engine)
  const file = conductDiscoveryPath(s.dataDir)
  await s.conduct.publish({ port: 4321, host: '127.0.0.1', token: TOKEN })
  assert.equal(existsSync(file), false, 'a process owning no session publishes nothing')

  await s.conduct.advance({ root: s.project, cycle: id })
  const record = JSON.parse(await readFile(file, 'utf8'))
  assert.deepEqual(record.sessions, ['ag-1'])
  assert.equal(record.token, TOKEN)
  assert.ok(record.pid === process.pid)

  /* Read back through the hook's own reader: the shape it accepts, and the shapes it refuses. */
  const accepted = await readConductDiscovery(file)
  assert.notEqual(accepted, null)
  assert.deepEqual(accepted.sessions, ['ag-1'])
  assert.equal(accepted.auth, 'bearer')

  assert.equal(await readConductDiscovery(file, { pidIsAlive: () => false }), null, 'a dead pid publishes nothing')
  await writeFile(file, JSON.stringify({ ...record, host: '0.0.0.0' }), 'utf8')
  assert.equal(await readConductDiscovery(file), null, 'only the loopback host is a door')
  await writeFile(file, JSON.stringify({ ...record, auth: 'cookie' }), 'utf8')
  assert.equal(await readConductDiscovery(file), null, 'the sidecar door takes a bearer token')
  await writeFile(file, JSON.stringify({ ...record, kind: 'superworker-stop-callback' }), 'utf8')
  assert.equal(await readConductDiscovery(file), null, 'DSH’s own kind word is not this record')
  await writeFile(file, 'not json', 'utf8')

  /* With no readable record the hook keeps its old road and asks for no new one. */
  const answers = await handleStopPayload(
    { conversationId: 'ag-1', fullyIdle: true, workspacePaths: [s.project] },
    { conductFile: file },
  )
  assert.deepEqual(answers, [], 'no DSH record, no readable sidecar record: nothing is knocked')
  assert.equal(s.executor.created.length, 1)
  /* The watch is untouched: the live entry still holds this session. */
  assert.deepEqual(s.conduct.sessions(), ['ag-1'])
})

/** A scripted executor for the child process, handed in through `SW_SIDECAR_EXECUTOR_SCRIPT`. */
const FAKE_EXECUTOR_SCRIPT = fakeExecutorSource({ fixedSessionId: 'fake-child', createState: 'running' })

test('a plain Node child assembles the conductor: the panel door drives a line and the record follows it', { timeout: 20000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-conduct-child-'))
  const project = join(root, 'project')
  const dataDir = join(root, 'data')
  await mkdir(project, { recursive: true })
  const seeded = open(project, { homeDir: join(root, 'home') })
  await seeded.ledger.init()
  await twoLegLine(seeded)
  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR_SCRIPT, 'utf8')

  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: join(root, 'runtime', 'sidecar-discovery.json'),
    SW_SIDECAR_DATA_DIR: dataDir,
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_TOKEN: TOKEN,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DOORS_DIR: join(root, 'doors'),
  })
  t.after(async () => {
    if (!sidecar.exited()) sidecar.child.kill()
    await rm(root, { recursive: true, force: true })
  })

  const ready = await sidecar.waitFor('ready', 8000)
  const uiReady = await sidecar.waitFor('ui-ready', 8000)
  assert.ok(ready, 'the control plane is ready')
  assert.ok(uiReady, 'the UI road announced itself')

  /* The panel's own door: one POST starts the line, and the sidecar's session is a real one. */
  const advanced = await httpPost(uiReady.port, null, '/api/ui/conduct', { root: project, action: 'advance', cycle: 'relay' })
  assert.equal(advanced.status, 200)
  assert.equal(advanced.body.ok, true)
  assert.deepEqual(advanced.body.sessions, ['fake-child'])

  /* The conversation's road to that same conductor: the control plane answers the four words too,
   * behind the bearer token the discovery file already publishes. */
  const planned = await httpPost(ready.port, TOKEN, '/conduct/plan', { root: project, cycle: 'relay' })
  assert.equal(planned.status, 200)
  assert.equal(planned.body.ok, true)
  assert.equal(planned.body.cycle, 'relay')
  assert.equal(planned.body.host, 'antigravity')

  /* The machine-local record names that session, its endpoint and the bearer kind. */
  const record = JSON.parse(await readFile(join(dataDir, 'conduct-stop.json'), 'utf8'))
  assert.equal(record.kind, CONDUCT_DISCOVERY_KIND)
  assert.equal(record.path, CONDUCT_PATH)
  assert.equal(record.auth, 'bearer')
  assert.deepEqual(record.sessions, ['fake-child'])
  assert.equal(record.port, ready.port)

  /* The callback rides the control plane's own token, judges, and finds nothing to settle yet. */
  const denied = await httpPost(ready.port, null, CONDUCT_PATH, { sessionId: 'fake-child', fullyIdle: true })
  assert.equal(denied.status, 401)
  const judged = await httpPost(ready.port, TOKEN, CONDUCT_PATH, { sessionId: 'fake-child', fullyIdle: true })
  assert.equal(judged.status, 200)
  assert.equal(judged.body.ok, true)
  assert.equal(judged.body.action, 'wait', 'a round with no verdict to settle waits')
  const unknown = await httpPost(ready.port, TOKEN, CONDUCT_PATH, { sessionId: 'nobody', fullyIdle: true })
  assert.equal(unknown.body.action, 'ignored')

  sidecar.child.stdin.end()
  const code = await sidecar.exitedPromise
  assert.equal(code, 0, 'the child exits cleanly')
  assert.equal(existsSync(join(dataDir, 'conduct-stop.json')), false, 'the record is withdrawn at exit')
})

test('cross-host rework skips mismatched wake and only antigravity sessions are persisted in registry', async (t) => {
  const door = await startFakeDshDoor({ pid: process.pid })
  t.after(() => door.stop())
  const doorFile = join(tmpdir(), `ag-sw-conduct-cross-host-${process.pid}-${Date.now()}.json`)
  await writeFile(
    doorFile,
    JSON.stringify(dshDoorRecord({ port: door.port() })),
    'utf8',
  )
  t.after(() => rm(doorFile, { force: true }))

  const s = await sandbox(t, { env: { SW_DSH_DOOR_FILE: doorFile } })
  const line = await twoLegLine(s.engine, 'host-switch')

  // First round on antigravity: session is opened and persisted in AG registry.
  const firstAdvance = await s.conduct.advance({ root: s.project, cycle: line.id })
  assert.equal(firstAdvance.ok, true)
  assert.deepEqual(firstAdvance.sessions, ['ag-1'])
  assert.ok(s.registry.getSession('ag-1') !== undefined)

  // End round 1 so rounds >= 1, then rework on dsh.
  await s.conduct.stopNotice({ sessionId: 'ag-1', fullyIdle: true })
  const rework = await s.conduct.dispatchCell({
    root: s.project,
    cycle: line.id,
    node: line.first.id,
    host: 'dsh',
    rework: true,
    model: 'deepseek/glm-5.3-flash',
  })
  assert.equal(rework.ok, true)
  assert.equal(rework.host, 'dsh')
  assert.equal(rework.session, 'door-1')

  // AG executor wake must not be called for a cross-host rework, and DSH door wake must not be called for ag-1.
  assert.equal(s.executor.woken.length, 0)
  assert.equal(door.state.wakes.length, 0)
  assert.equal(door.state.opens.length, 1)

  // DSH session must not be written into AG's sessions.json registry.
  assert.equal(s.registry.getSession('door-1'), undefined)
})

test('per-node and per-cycle host routing: node > cycle > project > driving host, and unsupported host refuses without fallback', async (t) => {
  const door = await startFakeDshDoor({ pid: process.pid })
  t.after(() => door.stop())
  const doorFile = join(tmpdir(), `ag-sw-conduct-layer-host-${process.pid}-${Date.now()}.json`)
  await writeFile(
    doorFile,
    JSON.stringify(dshDoorRecord({ port: door.port() })),
    'utf8',
  )
  t.after(() => rm(doorFile, { force: true }))

  const s = await sandbox(t, { env: { SW_DSH_DOOR_FILE: doorFile } })
  const nAg = await s.engine.ledger.dag.add({ title: 'runs on ag', mode: 'auto' })
  const nDsh = await s.engine.ledger.dag.add({ title: 'runs on dsh', mode: 'auto' })
  const nBad = await s.engine.ledger.dag.add({ title: 'unsupported host', mode: 'auto' })
  await s.engine.ledger.cycles.create({ id: 'mixed', title: 'Mixed hosts', nodes: [nAg.id, nDsh.id, nBad.id] })
  await s.engine.ledger.cycles.hold('mixed', nAg.id)
  await s.engine.ledger.cycles.hold('mixed', nDsh.id)
  await s.engine.ledger.cycles.hold('mixed', nBad.id)

  await s.engine.config.set('host', 'dsh', { node: nDsh.id })
  await s.engine.config.set('host', 'unsupported', { node: nBad.id })

  // nAg has no host set: uses driving default ('antigravity').
  const agRes = await s.conduct.dispatchCell({ root: s.project, cycle: 'mixed', node: nAg.id })
  assert.equal(agRes.ok, true)
  assert.equal(agRes.session, 'ag-1')
  assert.equal(s.executor.created.length, 1)
  assert.equal(door.state.opens.length, 0)

  // nDsh overrides to 'dsh' at node layer: dispatches through DSH door.
  const dshRes = await s.conduct.dispatchCell({ root: s.project, cycle: 'mixed', node: nDsh.id, model: 'deepseek/glm-5.3-flash' })
  assert.equal(dshRes.ok, true)
  assert.equal(dshRes.session, 'door-1')
  assert.equal(door.state.opens.length, 1)
  assert.equal(s.executor.created.length, 1)

  // nBad has an unsupported host: refuses without falling back to AG or DSH.
  const badRes = await s.conduct.dispatchCell({ root: s.project, cycle: 'mixed', node: nBad.id })
  assert.equal(badRes.ok, false)
  assert.equal(badRes.code, 'dispatch-refused')
  assert.match(badRes.detail ?? '', /unsupported conduct host "unsupported"/)
  assert.equal(s.executor.created.length, 1)
  assert.equal(door.state.opens.length, 1)
})

const codexSelection = { model: 'test-model', effort: 'high' }

test('a settled AG leg passes the next node to Codex and records its started session', async (t) => {
  const s = await sandbox(t)
  const door = await startFakeCodexDoor(t, s.home)
  const { id, first, second } = await twoLegLine(s.engine)
  await s.engine.config.set('host', 'codex', { node: second.id })
  await s.engine.config.set('model', { codex: codexSelection }, { node: second.id })
  await s.conduct.advance({ root: s.project, cycle: id, model: 'local-ag', effort: 'low' })
  await s.engine.conductor.handoff({ cycle: id, node: first.id, status: 'completed', summary: 'first leg done' })
  const result = await s.conduct.stopNotice({ sessionId: 'ag-1', fullyIdle: true })
  assert.deepEqual(result.sessions, ['codex-thread-1'], JSON.stringify(result))
  assert.deepEqual(door.opens, [{
    cwd: s.project, cycle: id, node: second.id, prompt: `/sw-conduct ${second.id} [pipeline]\n`, ...codexSelection, startTurn: true,
  }])
  assert.deepEqual(door.calls, ['/health', '/models', '/open'])
  assert.equal((await s.engine.ledger.cycles.standing(id, second.id)).standing, 'holding')
  const runs = (await sessionNoteOf(s.project, second.id)).run
  assert.deepEqual(runs.map(({ session, host }) => [session, host]), [['codex-thread-1', 'codex']])
  const ignored = await s.conduct.stopNotice({ sessionId: 'codex-thread-1', fullyIdle: true, terminationReason: 'ERROR' })
  assert.equal(ignored.reason, 'session-not-registered')
  await s.conduct.advance({ root: s.project, cycle: id })
  assert.equal(door.opens.length, 1)
  assert.equal(s.executor.created.length, 1)
})

test('Codex dispatch and preflight respect door requireExplicitModel, optional effort, and single live door', async (t) => {
  const s = await sandbox(t)
  const { id, first } = await twoLegLine(s.engine)
  await s.engine.ledger.cycles.hold(id, first.id)
  const door = await startFakeCodexDoor(t, s.home)
  const plane = await startControlPlane(createRequestHandler({
    token: TOKEN, protocolVersion: '1', registry: s.registry, executor: s.executor, conduct: s.conduct,
  }))
  t.after(() => plane.close())
  const dispatch = async (selection) => (await httpPost(plane.port, TOKEN, '/conduct/dispatch', {
    root: s.project, cycle: id, node: first.id, host: 'codex', ...selection,
  })).body
  const probe = { ...hostsProbe, discover: () => hostsProbe.discover(s.home, {}) }
  const preflight = createPreflightHostProbe({ probe, homeDir: s.home })
  const blocked = async (selection) => (await preflight({
    host: 'codex', models: [selection.model], selections: [selection],
  })).some((check) => check.severity === 'block')
  assert.equal((await dispatch({})).error, 'model_required')
  assert.equal(await blocked(codexSelection), false)
  const mixed = await preflight({
    host: 'codex', models: [codexSelection.model], selections: [codexSelection],
    nodeIds: [first.id, 'unconfigured'], unselected: ['unconfigured'],
  })
  const blockers = mixed.filter(check => check.severity === 'block')
  assert.equal(blockers.length, 1)
  assert.match(blockers[0].summary, /unconfigured/)
  const availability = await preflight({ host: 'codex', nodeIds: [], models: [], unselected: [] })
  assert.ok(!availability.some(check => check.severity === 'block' || check.check === 'explicit-model-missing'))
  assert.equal((await dispatch({ model: 'test-model', effort: 'medium' })).ok, false)
  door.health.pid++
  assert.equal(await blocked(codexSelection), true)
  assert.equal((await dispatch(codexSelection)).ok, false)
  door.health.pid--
  door.health.capabilities = ['models']
  const checks = await preflight({ host: 'codex', models: [codexSelection.model], selections: [codexSelection] })
  assert.ok(checks.some((check) => check.severity === 'block' && check.check === 'codex-auto-start-required'))
  assert.equal((await dispatch(codexSelection)).error, 'codex-auto-start-required')
  door.health.capabilities.push('auto-start')
  const other = await startFakeCodexDoor(t, s.home, process.ppid)
  assert.equal(await blocked(codexSelection), true)
  assert.equal((await dispatch(codexSelection)).ok, false)
  other.health.capabilities = ['models']
  assert.equal((await dispatch(codexSelection)).error, 'codex-ambiguous')
  assert.deepEqual(other.opens, [])
  assert.deepEqual(door.opens, [])
  other.health.host = 'antigravity'
  door.health.requireExplicitModel = false
  const noModel = await dispatch({})
  assert.equal(noModel.ok, true, JSON.stringify(noModel))
  assert.equal(noModel.host, 'codex')
  assert.equal(noModel.session, 'codex-thread-1')
  assert.equal(door.opens.length, 1)
  assert.equal((await sessionNoteOf(s.project, first.id)).run.some((entry) => entry.session === 'codex-thread-1' && entry.host === 'codex'), true)
  assert.deepEqual(s.executor.created, [])
})

test('Codex accepts receipt IDs without requiring broadcastObserved or turnId', async (t) => {
  const s = await sandbox(t)
  const { id } = await twoLegLine(s.engine)
  const door = await startFakeCodexDoor(t, s.home)
  const session = 'thread:example.'.padEnd(256, 'a')
  door.receipt = { ok: true, protocolVersion: '1', host: 'codex', sessionId: session }
  const result = await s.conduct.advance({ root: s.project, cycle: id, host: 'codex', ...codexSelection })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(result.sessions, [session])
})

for (const [mode, receiptOf] of [
  ['refused', ({ token }) => ({ ok: false, protocolVersion: '1', host: 'codex', code: 'refused', detail: token })],
  ['outcome_unknown', ({ token }) => ({ ok: false, protocolVersion: '1', host: 'codex', code: 'outcome_unknown', detail: token })],
  ['disconnect', () => null],
  ['empty session id', ({ receipt }) => ({ ...receipt, sessionId: '' })],
  ['session id reflects token', ({ receipt, token }) => ({ ...receipt, sessionId: `thread:${token}` })],
]) {
  test(`Codex /open ${mode} leaves a normal relay fault without pausing or locking`, async (t) => {
    const s = await sandbox(t)
    const { id, first } = await twoLegLine(s.engine)
    const door = await startFakeCodexDoor(t, s.home)
    door.receipt = receiptOf(door)
    const request = { root: s.project, cycle: id, host: 'codex', ...codexSelection }
    const result = await s.conduct.advance(request)
    if (mode === 'outcome_unknown') {
      assert.equal(result.ok, false)
      assert.equal(result.code, 'outcome_unknown')
    } else {
      assert.equal(result.failures?.length, 1)
    }
    const fault = (await readRelayFaults(s.project))[first.id]
    assert.equal(fault.host, 'codex')
    assert.equal(fault.requiresReconciliation, undefined)
    assert.ok(!JSON.stringify([result, fault, s.logs]).includes(door.token))
    assert.notEqual((await s.engine.ledger.cycles.show(id)).paused, true)
    const started = join(s.project, '.superworker', 'meta', 'launch', id, first.id, 'started')
    await assert.rejects(readFile(started), { code: 'ENOENT' })
    assert.equal(door.opens.length, 1)
    assert.deepEqual(s.executor.created, [])
    assert.deepEqual(s.waits, [])
  })
}

test('conductor local AG dispatch runs without an explicit model even when DSH host requires explicit models', async (t) => {
  const door = await startFakeDshDoor({ pid: process.pid, requireExplicitModel: true })
  t.after(() => door.stop())
  const doorFile = join(tmpdir(), `ag-sw-conduct-req-model-${process.pid}-${Date.now()}.json`)
  await writeFile(
    doorFile,
    JSON.stringify(dshDoorRecord({ port: door.port() })),
    'utf8',
  )
  t.after(() => rm(doorFile, { force: true }))

  const s = await sandbox(t, { env: { SW_DSH_DOOR_FILE: doorFile } })
  const nAg = await s.engine.ledger.dag.add({ title: 'local ag node', mode: 'auto' })
  const nDsh = await s.engine.ledger.dag.add({ title: 'remote dsh node', mode: 'auto' })
  await s.engine.ledger.cycles.create({ id: 'mix-model', title: 'Mix model', nodes: [nAg.id, nDsh.id] })
  await s.engine.ledger.cycles.hold('mix-model', nAg.id)
  await s.engine.ledger.cycles.hold('mix-model', nDsh.id)

  const agRes = await s.conduct.dispatchCell({ root: s.project, cycle: 'mix-model', node: nAg.id, host: 'antigravity' })
  assert.equal(agRes.ok, true)
  assert.equal(agRes.session, 'ag-1')

  const dshRefused = await s.conduct.dispatchCell({ root: s.project, cycle: 'mix-model', node: nDsh.id, host: 'dsh' })
  assert.equal(dshRefused.ok, false)
  assert.equal(dshRefused.code, 'model_required')
  assert.match(dshRefused.detail ?? '', /model_required/)
})

test('a host-level dispatch failure during the carry lands as host-offline, not dispatch-refused', async (t) => {
  const noDoorFile = join(tmpdir(), `ag-sw-no-door-${process.pid}.json`)
  const s = await sandbox(t, { env: { SW_DSH_DOOR_FILE: noDoorFile } })
  const first = await s.engine.ledger.dag.add({ title: 'local leg' })
  const second = await s.engine.ledger.dag.add({ title: 'leg on a dead door', depends_on: [first.id] })
  await s.engine.ledger.cycles.start({ id: 'dead-door', title: 'Dead door line', nodes: [first.id, second.id] })
  await s.engine.config.set('host', 'dsh', { node: second.id })

  const started = await s.conduct.advance({ root: s.project, cycle: 'dead-door' })
  assert.deepEqual(started.sessions, ['ag-1'])
  await s.engine.conductor.handoff({ cycle: 'dead-door', node: first.id, status: 'completed', summary: 'done' })

  const judged = await s.conduct.stopNotice({ sessionId: 'ag-1', fullyIdle: true, terminationReason: 'ERROR' })
  assert.equal(judged.action, 'wait', 'the failed leg is a wait, and the shape of the judge answer is unchanged')

  /* The structured refusal word rides the fault record: the panel's host-offline reading fires. */
  const fault = JSON.parse(await readFile(join(s.project, '.superworker', 'meta', 'relay-faults', `${second.id}.json`), 'utf8'))
  assert.equal(fault.code, 'host-offline')
  assert.match(fault.detail, /no live DSH door found at/)
})
