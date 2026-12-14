import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { once } from 'node:events'
import http from 'node:http'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  createDshAdapter,
  defaultDshDeps,
  discoverDshDoors,
  dshLoopbackRequest,
  resolveDoorDiscoveryConfig,
  validateDoorRecord,
} from '../sidecars/superworker/dsh-adapter.mjs'
import { startFakeDshDoor } from './helpers/fake-dsh-door.mjs'

/**
 * The DSH adapter, driven against a local fake DSH inbound door and a temporary doors directory —
 * never a real `dsh web`, never the machine's own `~/.dsh` (every discovery setting in these tests
 * is overridden through the environment object). The fake (`tests/helpers/fake-dsh-door.mjs`)
 * speaks the door's bearer-authed roads, so the tests lock the invariants: discovery overrides and
 * shape judgments, the latest-start-first choice, zombie-pid filtering, the one re-read after a
 * dead port or a rotated token, and the health + five verb wire shapes.
 */

const TOKEN_A = 'door-token-aaaa-0123456789abcdef'
const TOKEN_B = 'door-token-bbbb-0123456789abcdef'
const PID_A = 410
const PID_B = 411

/** A seconds-shape moment, offset in seconds from a fixed instant — no sleeping clocks. */
function isoAt(offsetSeconds) {
  return new Date(Date.UTC(2026, 0, 1, 0, 0, offsetSeconds)).toISOString().replace(/\.\d{3}Z$/, 'Z')
}

async function tempDoorsDir() {
  return mkdtemp(join(tmpdir(), 'ag-sw-doors-'))
}

async function writeDoorRecord(doorsDir, name, record) {
  await mkdir(doorsDir, { recursive: true })
  await writeFile(join(doorsDir, name), `${JSON.stringify(record, null, 2)}\n`, 'utf8')
}

async function writeRawFile(doorsDir, name, text) {
  await mkdir(doorsDir, { recursive: true })
  await writeFile(join(doorsDir, name), text, 'utf8')
}

function doorRecord({ pid, port, token, startedAt, profile = 'web', overrides = {} }) {
  return { kind: 'superworker-dsh-door', protocolVersion: '1', pid, profile, port, host: '127.0.0.1', token, startedAt, ...overrides }
}

/** The machine seams under the test's hand: pid liveness and request counts, rest real. */
function testDeps({ alivePids, calls } = {}) {
  const base = defaultDshDeps()
  return {
    ...base,
    pidIsAlive: alivePids ? (pid) => alivePids.has(pid) : base.pidIsAlive,
    request: calls
      ? async (url, init) => {
          calls.push(`${init?.method ?? 'GET'} ${url}`)
          return base.request(url, init)
        }
      : base.request,
  }
}

function adapterOf(env, depsOptions = {}) {
  return createDshAdapter(testDeps(depsOptions), { env })
}

async function stopFake(fake) {
  await fake.stop()
}

test('resolveDoorDiscoveryConfig: explicit file wins, then explicit dir, then the home default; unusable values refuse by name', () => {
  assert.deepEqual(
    resolveDoorDiscoveryConfig({ HOME: '/home/u', USERPROFILE: 'C:\\u' }),
    { doorsDir: join('/home/u', '.dsh', 'superworker', 'doors') },
    'HOME is the default home',
  )
  assert.deepEqual(
    resolveDoorDiscoveryConfig({ USERPROFILE: 'C:\\u' }),
    { doorsDir: join('C:\\u', '.dsh', 'superworker', 'doors') },
    'USERPROFILE answers when HOME is absent',
  )
  assert.deepEqual(
    resolveDoorDiscoveryConfig({ HOME: '/h', DSH_HOME: 'D:\\dsh-home' }),
    { doorsDir: join('D:\\dsh-home', 'superworker', 'doors') },
    'DSH_HOME overrides the default home',
  )
  assert.deepEqual(
    resolveDoorDiscoveryConfig({ HOME: '/h', DSH_HOME: 'D:\\dsh-home', SW_DSH_DOORS_DIR: 'D:\\doors' }),
    { doorsDir: 'D:\\doors' },
    'SW_DSH_DOORS_DIR wins over DSH_HOME',
  )
  assert.deepEqual(
    resolveDoorDiscoveryConfig({ HOME: '/h', DSH_HOME: 'D:\\dsh-home', SW_DSH_DOORS_DIR: 'D:\\doors', SW_DSH_DOOR_FILE: 'D:\\doors\\7.json' }),
    { doorFile: 'D:\\doors\\7.json' },
    'the explicit file wins over the explicit dir',
  )
  assert.deepEqual(
    resolveDoorDiscoveryConfig({ HOME: '/h', SW_DSH_DOORS_DIR: 'D:\\doors', SW_DSH_DOOR_FILE: '   ' }),
    { doorsDir: 'D:\\doors' },
    'a blank override counts as unset',
  )
  assert.equal(resolveDoorDiscoveryConfig({ SW_DSH_DOORS_DIR: 42 }), null, 'a non-string override is unusable')
  assert.equal(resolveDoorDiscoveryConfig({}), null, 'no home and no override — no road to guess')
})

test('validateDoorRecord: each broken field refuses by name; a sound record reads back whole', () => {
  const path = 'C:/doors/7.json'
  const good = validateDoorRecord(doorRecord({ pid: 7, port: 4000, token: TOKEN_A, startedAt: isoAt(0) }), path)
  assert.equal(good.ok, true)
  assert.deepEqual(
    { pid: good.door.pid, port: good.door.port, host: good.door.host, token: good.door.token, startedAt: good.door.startedAt },
    { pid: 7, port: 4000, host: '127.0.0.1', token: TOKEN_A, startedAt: isoAt(0) },
  )
  for (const [field, overrides] of [
    ['kind', { kind: '' }],
    ['kind', { kind: 'other-door' }],
    ['protocolVersion', { protocolVersion: 'one' }],
    ['protocolVersion', { protocolVersion: '2' }],
    ['pid', { pid: 0 }],
    ['profile', { profile: '' }],
    ['port', { port: 70_000 }],
    ['host', { host: '0.0.0.0' }],
    ['token', { token: 'short' }],
    ['startedAt', { startedAt: 'not-a-time' }],
  ]) {
    const judged = validateDoorRecord(doorRecord({ pid: 7, port: 4000, token: TOKEN_A, startedAt: isoAt(0), overrides }), path)
    assert.equal(judged.ok, false, `${field} must refuse`)
    assert.match(judged.detail, new RegExp(field))
  }
  assert.equal(validateDoorRecord('not an object', path).ok, false)
})

test('discoverDshDoors: scans *.json, skips broken files and dead pids, orders latest start first', async () => {
  const doorsDir = await tempDoorsDir()
  const emptyDir = await tempDoorsDir()
  try {
    const alivePids = new Set([PID_A, PID_B])
    await writeRawFile(doorsDir, 'garbage.json', '{oops')
    await writeDoorRecord(doorsDir, '998.json', doorRecord({ pid: 998, port: 4001, token: TOKEN_A, startedAt: isoAt(0), overrides: { kind: 'something-else' } }))
    await writeDoorRecord(doorsDir, '997.json', doorRecord({ pid: 997, port: 0, token: TOKEN_A, startedAt: isoAt(0) }))
    await writeDoorRecord(doorsDir, '996.json', doorRecord({ pid: 996, port: 4002, token: 'short', startedAt: isoAt(0) }))
    await writeDoorRecord(doorsDir, '995.json', doorRecord({ pid: 995, port: 4003, token: TOKEN_A, startedAt: isoAt(60) }), )
    await writeDoorRecord(doorsDir, 'a.json', doorRecord({ pid: PID_A, port: 4004, token: TOKEN_A, startedAt: isoAt(0) }))
    await writeDoorRecord(doorsDir, 'b.json', doorRecord({ pid: PID_B, port: 4005, token: TOKEN_B, startedAt: isoAt(30) }))
    await writeRawFile(doorsDir, 'stray.tmp', 'not a door')

    const found = await discoverDshDoors(testDeps({ alivePids }), { SW_DSH_DOORS_DIR: doorsDir })
    assert.equal(found.ok, true)
    assert.deepEqual(
      found.doors.map((door) => door.pid),
      [PID_B, PID_A],
      'latest start first; garbage, wrong shape, and dead-pid files skipped; non-json names skipped',
    )
    assert.equal(found.doors[0].path, join(doorsDir, 'b.json'))

    const none = await discoverDshDoors(testDeps({ alivePids }), { SW_DSH_DOORS_DIR: emptyDir })
    assert.deepEqual(none.doors, [], 'an empty doors dir is an honest none')
    const absent = await discoverDshDoors(testDeps({ alivePids }), { SW_DSH_DOORS_DIR: join(doorsDir, 'never-created') })
    assert.deepEqual(absent.doors, [], 'an absent doors dir is a none, not a throw')
  } finally {
    await rm(emptyDir, { recursive: true, force: true })
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('health and the five verbs ride the door with the bearer token and the pinned shapes', async () => {
  const fake = await startFakeDshDoor({ pid: PID_A, token: TOKEN_A, goneSessionIds: ['door-gone'] })
  const doorsDir = await tempDoorsDir()
  try {
    await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: fake.port(), token: TOKEN_A, startedAt: isoAt(0) }))
    const adapter = adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]) })

    assert.deepEqual(await adapter.health(), { ok: true, pid: PID_A, profile: 'web', protocolVersion: '1' })
    assert.equal(fake.state.health, 1)
    assert.deepEqual(await adapter.probe(), { ok: true }, 'a health answer proves the road alive')

    const opened = await adapter.open({ cwd: 'C:/demo/project', prompt: 'hold the next node' })
    assert.deepEqual(opened, { ok: true, sessionId: 'door-1', state: 'created' })
    assert.deepEqual(fake.state.opens[0], { cwd: 'C:/demo/project', prompt: 'hold the next node' }, 'model is absent when none is named')
    const routed = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go', model: 'deepseek/glm-5.3-flash' })
    assert.equal(routed.ok, true)
    assert.deepEqual(fake.state.opens[1], { cwd: 'C:/demo/project', prompt: 'go', model: 'deepseek/glm-5.3-flash' }, 'a full route rides verbatim')

    const calls = []
    const counting = adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]), calls })
    const bare = await counting.open({ cwd: 'C:/demo/project', prompt: 'go', model: 'just-a-model' })
    assert.equal(bare.ok, false)
    assert.equal(bare.code, 'verb-refused')
    assert.match(bare.detail, /provider\/model/)
    assert.deepEqual(calls, [], 'a bare model word never reaches the wire')
    assert.equal((await adapter.open({ prompt: 'go' })).code, 'verb-refused', 'open names no cwd')
    assert.equal((await adapter.open({ cwd: 'C:/demo/project', prompt: '   ' })).code, 'verb-refused', 'open carries no prompt')

    fake.setRunning('door-1', true)
    assert.deepEqual(await adapter.wake({ sessionId: 'door-1', message: 'rework the node' }), { ok: true })
    assert.deepEqual(fake.state.wakes[0], { sessionId: 'door-1', message: 'rework the node' })
    assert.deepEqual(
      await adapter.status({ sessionId: 'door-1' }),
      { ok: true, reading: { session: 'door-1', state: 'alive', running: true } },
    )
    fake.setRunning('door-1', false)
    assert.deepEqual(
      await adapter.status({ sessionId: 'door-1' }),
      { ok: true, reading: { session: 'door-1', state: 'alive', running: false } },
    )
    assert.deepEqual(
      await adapter.status({ sessionId: 'door-vanished' }),
      { ok: true, reading: { session: 'door-vanished', state: 'gone' } },
      'a session/not-found refusal is the one gone',
    )
    assert.deepEqual(
      await adapter.status({ sessionId: 'door-gone' }),
      { ok: true, reading: { session: 'door-gone', state: 'gone' } },
      'a gone reading reads gone directly too',
    )
    assert.deepEqual(
      await adapter.usage({ sessionId: 'door-1' }),
      { ok: true, reading: { session: 'door-1', input: 15, cacheRead: 100, output: 6 } },
    )
    assert.deepEqual(await adapter.stop({ sessionId: 'door-1' }), { ok: true })
    assert.deepEqual(fake.state.stops, [{ sessionId: 'door-1' }])

    assert.equal((await adapter.wake({ sessionId: 'door-1' })).code, 'verb-refused', 'wake carries no message')
    assert.equal((await adapter.status({})).code, 'verb-refused', 'status names no session')
    assert.equal((await adapter.stop({})).code, 'verb-refused', 'stop names no session')
    assert.equal((await adapter.usage({})).code, 'verb-refused', 'usage names no session')
    assert.equal(fake.state.refusals, 0, 'every carried call rode the door file token')
  } finally {
    await stopFake(fake)
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('two live doors: the later start wins while it lives, and its own token rides the call', async () => {
  const early = await startFakeDshDoor({ pid: PID_A, token: TOKEN_A })
  const later = await startFakeDshDoor({ pid: PID_B, token: TOKEN_B })
  const doorsDir = await tempDoorsDir()
  try {
    await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: early.port(), token: TOKEN_A, startedAt: isoAt(0) }))
    await writeDoorRecord(doorsDir, `${PID_B}.json`, doorRecord({ pid: PID_B, port: later.port(), token: TOKEN_B, startedAt: isoAt(30) }))
    const adapter = adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A, PID_B]) })

    const opened = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go-1' })
    assert.equal(opened.ok, true)
    assert.deepEqual(later.state.opens.map((open) => open.prompt), ['go-1'], 'the later start took the call')
    assert.deepEqual(early.state.opens, [], 'the earlier start sat idle behind it')
    assert.equal(later.state.refusals, 0, 'the call rode the later door file token')
  } finally {
    await stopFake(early)
    await stopFake(later)
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('the later door exits: the cached road fails once and the re-read falls back to the earlier live door', async () => {
  const early = await startFakeDshDoor({ pid: PID_A, token: TOKEN_A })
  const later = await startFakeDshDoor({ pid: PID_B, token: TOKEN_B })
  const doorsDir = await tempDoorsDir()
  try {
    await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: early.port(), token: TOKEN_A, startedAt: isoAt(0) }))
    await writeDoorRecord(doorsDir, `${PID_B}.json`, doorRecord({ pid: PID_B, port: later.port(), token: TOKEN_B, startedAt: isoAt(30) }))
    const calls = []
    const adapter = adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A, PID_B]), calls })

    const first = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go-1' })
    assert.equal(first.ok, true)
    assert.equal(later.state.opens.length, 1)

    await stopFake(later)
    await rm(join(doorsDir, `${PID_B}.json`), { force: false })
    const second = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go-2' })
    assert.equal(second.ok, true, JSON.stringify(second))
    assert.deepEqual(early.state.opens.map((open) => open.prompt), ['go-2'], 'the fallback rode the earlier live door')
    assert.equal(later.state.opens.length, 1, 'the closed door took no second call')
    assert.equal(calls.length, 3, 'one call for the first open, a dead-port attempt plus its re-read retry for the second')
  } finally {
    await stopFake(early)
    if (later.server.listening) await stopFake(later)
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('a crashed door leaves its file behind: the dead pid is filtered on the re-read and the earlier door takes over', async () => {
  const early = await startFakeDshDoor({ pid: PID_A, token: TOKEN_A })
  const later = await startFakeDshDoor({ pid: PID_B, token: TOKEN_B })
  const doorsDir = await tempDoorsDir()
  const alivePids = new Set([PID_A, PID_B])
  try {
    await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: early.port(), token: TOKEN_A, startedAt: isoAt(0) }))
    await writeDoorRecord(doorsDir, `${PID_B}.json`, doorRecord({ pid: PID_B, port: later.port(), token: TOKEN_B, startedAt: isoAt(30) }))
    const adapter = adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids })

    const first = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go-1' })
    assert.equal(first.ok, true)
    assert.equal(later.state.opens.length, 1)

    await stopFake(later)
    alivePids.delete(PID_B) // the crash: the file stays, the process behind the pid is gone
    const second = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go-2' })
    assert.equal(second.ok, true, JSON.stringify(second))
    assert.deepEqual(early.state.opens.map((open) => open.prompt), ['go-2'], 'the zombie-pid file was filtered and the earlier door took over')
    assert.ok(await (async () => {
      const found = await discoverDshDoors(testDeps({ alivePids }), { SW_DSH_DOORS_DIR: doorsDir })
      return found.doors.length === 1 && found.doors[0].pid === PID_A
    })(), 'a fresh scan also skips the zombie file')
  } finally {
    await stopFake(early)
    if (later.server.listening) await stopFake(later)
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('a token rotation: the stale cached token earns one 401, the re-read rides the new token', async () => {
  const fake = await startFakeDshDoor({ pid: PID_A, tokens: [TOKEN_A, TOKEN_B] })
  const doorsDir = await tempDoorsDir()
  const doorFile = join(doorsDir, `${PID_A}.json`)
  try {
    await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: fake.port(), token: TOKEN_A, startedAt: isoAt(0) }))
    const adapter = adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]) })
    const first = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go-1' })
    assert.equal(first.ok, true)

    fake.retireToken(TOKEN_A)
    await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: fake.port(), token: TOKEN_B, startedAt: isoAt(30) }))
    const second = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go-2' })
    assert.equal(second.ok, true, JSON.stringify(second))
    assert.equal(fake.state.opens.length, 2, 'the retry rode the rotated token from the re-read file')
    assert.equal(fake.state.refusals, 1, 'exactly one 401 preceded the recovery')
  } finally {
    await stopFake(fake)
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('a port rotation: the cached dead port earns one ECONNREFUSED, the re-read rides the new port', async () => {
  const doorsDir = await tempDoorsDir()
  const first = await startFakeDshDoor({ pid: PID_A, token: TOKEN_A })
  try {
    await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: first.port(), token: TOKEN_A, startedAt: isoAt(0) }))
    const adapter = adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]) })
    assert.equal((await adapter.open({ cwd: 'C:/demo/project', prompt: 'go-1' })).ok, true)
    await stopFake(first)

    const second = await startFakeDshDoor({ pid: PID_A, token: TOKEN_A }) // the restarted door: same pid word, new port
    try {
      await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: second.port(), token: TOKEN_A, startedAt: isoAt(30) }))
      const reopened = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go-2' })
      assert.equal(reopened.ok, true, JSON.stringify(reopened))
      assert.deepEqual(second.state.opens.map((open) => open.prompt), ['go-2'], 'the re-read found the rotated port')
    } finally {
      await stopFake(second)
    }
  } finally {
    if (first.server.listening) await stopFake(first)
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('a door that stays broken is retried exactly once, then the refusal stands', async () => {
  const dead = net.createServer()
  dead.listen(0, '127.0.0.1')
  await once(dead, 'listening')
  const deadPort = dead.address().port
  dead.close()
  await once(dead, 'close')

  const doorsDir = await tempDoorsDir()
  try {
    await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: deadPort, token: TOKEN_A, startedAt: isoAt(0) }))
    const calls = []
    const adapter = adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]), calls })
    const offline = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go' })
    assert.equal(offline.ok, false)
    assert.equal(offline.code, 'dsh-offline')
    assert.match(offline.detail, new RegExp(`127\\.0\\.0\\.1:${deadPort}`))
    assert.deepEqual(calls.length, 2, 'the dead port was attempted once, the re-read retry once, and no more')

    const stubborn = await startFakeDshDoor({ pid: PID_A, token: TOKEN_B })
    try {
      await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: stubborn.port(), token: TOKEN_A, startedAt: isoAt(0) }))
      const refused = await adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]) }).open({ cwd: 'C:/demo/project', prompt: 'go' })
      assert.equal(refused.ok, false)
      assert.equal(refused.code, 'dsh-unauthorized')
      assert.match(refused.detail, /re-read once/)
      assert.equal(stubborn.state.refusals, 2, 'the 401 was attempted once, the re-read retry once')
      const probe = await adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]) }).probe()
      assert.equal(probe.ok, true, 'a 401 is an answer the door itself earned — the road is alive')
      assert.match(probe.refused, /401/)
    } finally {
      await stopFake(stubborn)
    }
  } finally {
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('no live door answers dsh-offline naming the scanned road; a bad override refuses as configuration', async () => {
  const doorsDir = await tempDoorsDir()
  try {
    const adapter = adapterOf({ SW_DSH_DOORS_DIR: doorsDir })
    const none = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go' })
    assert.equal(none.ok, false)
    assert.equal(none.code, 'dsh-offline')
    assert.match(none.detail, new RegExp(doorsDir.replace(/[\\]/g, '\\\\')))

    const fileEnv = { SW_DSH_DOOR_FILE: join(doorsDir, 'absent.json') }
    const absent = await adapterOf(fileEnv).open({ cwd: 'C:/demo/project', prompt: 'go' })
    assert.equal(absent.code, 'dsh-offline')
    assert.match(absent.detail, /absent\.json/)

    const probe = await adapterOf({ SW_DSH_DOORS_DIR: doorsDir }).probe()
    assert.deepEqual(probe, { ok: false, code: 'dsh-offline', detail: none.detail }, 'the probe says offline with the same word')

    const badDir = await adapterOf({ SW_DSH_DOORS_DIR: 42 }).open({ cwd: 'C:/demo/project', prompt: 'go' })
    assert.equal(badDir.code, 'dsh-config-invalid')
    const noHome = await adapterOf({}).open({ cwd: 'C:/demo/project', prompt: 'go' })
    assert.equal(noHome.code, 'dsh-config-invalid')
  } finally {
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('a broken door answer is refused by word: not JSON, missing fields, and a refusal the door earned', async () => {
  const doorsDir = await tempDoorsDir()
  try {
    const notJson = await startFakeDshDoor({ pid: PID_A, token: TOKEN_A, fault: () => 'not-json' })
    try {
      await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: notJson.port(), token: TOKEN_A, startedAt: isoAt(0) }))
      const answer = await adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]) }).open({ cwd: 'C:/demo/project', prompt: 'go' })
      assert.equal(answer.code, 'dsh-invalid-response')
      assert.match(answer.detail, /not JSON/)
    } finally {
      await stopFake(notJson)
    }

    const wrongShape = await startFakeDshDoor({ pid: PID_B, token: TOKEN_A, fault: () => 'wrong-shape' })
    try {
      await writeDoorRecord(doorsDir, `${PID_B}.json`, doorRecord({ pid: PID_B, port: wrongShape.port(), token: TOKEN_A, startedAt: isoAt(1) }))
      const noId = await adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_B]) }).open({ cwd: 'C:/demo/project', prompt: 'go' })
      assert.equal(noId.code, 'dsh-invalid-response')
      assert.match(noId.detail, /named no session id/)
    } finally {
      await stopFake(wrongShape)
    }

    const refusing = await startFakeDshDoor({ pid: PID_B, token: TOKEN_A, fault: () => 'refuse' })
    try {
      await writeDoorRecord(doorsDir, `${PID_B}.json`, doorRecord({ pid: PID_B, port: refusing.port(), token: TOKEN_A, startedAt: isoAt(2) }))
      const refused = await adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_B]) }).open({ cwd: 'C:/demo/project', prompt: 'go' })
      assert.equal(refused.code, 'dsh-refused')
      assert.match(refused.detail, /door\/refused/)
    } finally {
      await stopFake(refusing)
    }
  } finally {
    await rm(doorsDir, { recursive: true, force: true })
  }
})

test('the loopback seam crosses no proxy: agent:false lands on the door with proxy env set', async () => {
  const fake = await startFakeDshDoor({ pid: PID_A, token: TOKEN_A })
  const proxyEnv = {
    http_proxy: 'http://10.255.255.1:9',
    https_proxy: 'http://10.255.255.1:9',
    HTTP_PROXY: 'http://10.255.255.1:9',
    HTTPS_PROXY: 'http://10.255.255.1:9',
    no_proxy: '',
    NODE_USE_ENV_PROXY: '1',
  }
  const saved = new Map(Object.entries(proxyEnv).map(([key]) => [key, process.env[key]]))
  Object.assign(process.env, proxyEnv)
  try {
    const answer = await dshLoopbackRequest(`${fake.url()}/open`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN_A}` },
      body: JSON.stringify({ cwd: 'C:/demo/project', prompt: 'go' }),
    })
    assert.equal(answer.status, 200, 'the loopback listener answered, no proxy in between')
    assert.equal(fake.state.opens.length, 1)
    const doorsDir = await tempDoorsDir()
    try {
      await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port: fake.port(), token: TOKEN_A, startedAt: isoAt(0) }))
      assert.deepEqual(
        await adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]) }).probe(),
        { ok: true },
        'the adapter default seam answers the same way',
      )
    } finally {
      await rm(doorsDir, { recursive: true, force: true })
    }
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await stopFake(fake)
  }
})

test('dshLoopbackRequest selects https client for https:// URLs instead of throwing ERR_INVALID_PROTOCOL', async () => {
  const server = net.createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))

  await assert.rejects(
    () => dshLoopbackRequest(`https://127.0.0.1:${port}/open`, { method: 'POST', body: '{}' }),
    (error) => error?.code !== 'ERR_INVALID_PROTOCOL',
  )
})

test('status preserves unknown state and rejects unrecognized states instead of collapsing to alive', async () => {
  const doorsDir = await tempDoorsDir()
  try {
    let customState = 'unknown'
    const server = http.createServer((req, res) => {
      if (req.url === '/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true, protocolVersion: '1', reading: { session: 's1', state: customState } }))
        return
      }
      res.writeHead(404)
      res.end()
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const port = server.address().port
    try {
      await writeDoorRecord(doorsDir, `${PID_A}.json`, doorRecord({ pid: PID_A, port, token: TOKEN_A, startedAt: isoAt(0) }))
      const adapter = adapterOf({ SW_DSH_DOORS_DIR: doorsDir }, { alivePids: new Set([PID_A]) })

      const unknown = await adapter.status({ sessionId: 's1' })
      assert.deepEqual(unknown, { ok: true, reading: { session: 's1', state: 'unknown' } })

      customState = 'bogus'
      const invalid = await adapter.status({ sessionId: 's1' })
      assert.equal(invalid.ok, false)
      assert.equal(invalid.code, 'dsh-invalid-response')
    } finally {
      server.close()
      server.closeAllConnections()
      await once(server, 'close')
    }
  } finally {
    await rm(doorsDir, { recursive: true, force: true })
  }
})
