import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createUiChanges } from '../sidecars/superworker/ui-changes.mjs'

async function makeTempDir(prefix) {
  return mkdtemp(join(tmpdir(), prefix))
}

test('waitForChanges returns baseline immediately when cursor is missing and times out cleanly when idle', async (t) => {
  const dir = await makeTempDir('sw-changes-idle-')
  t.after(() => rm(dir, { recursive: true, force: true }))
  const changes = createUiChanges({
    projectsDir: join(dir, 'projects'),
    appDataDir: join(dir, 'appdata'),
    coalesceMs: 20,
    lsPollMs: 0,
  })
  t.after(() => changes.dispose())

  const base = await changes.waitForChanges({ root: dir, watched: [], timeoutMs: 500 })
  assert.equal(base.timeout, false)
  assert.deepEqual(base.changed, { frame: false, sessions: false, workspaces: false, events: [] })
  assert.equal(typeof base.cursor.frame, 'number')
  assert.equal(typeof base.cursor.sessions, 'number')
  assert.equal(typeof base.cursor.workspaces, 'number')

  const idle = await changes.waitForChanges({
    root: dir,
    watched: [],
    frame: base.cursor.frame,
    sessions: base.cursor.sessions,
    workspaces: base.cursor.workspaces,
    timeoutMs: 60,
  })
  assert.equal(idle.timeout, true)
  assert.deepEqual(idle.changed, { frame: false, sessions: false, workspaces: false, events: [] })
  assert.equal(changes.activeWaiters(), 0)
})

test('fs.watch on .superworker/ wakes pending waiter on file changes', async (t) => {
  const root = await makeTempDir('sw-changes-root-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const recordDir = join(root, '.superworker')
  await mkdir(recordDir, { recursive: true })
  await writeFile(join(recordDir, 'state.json'), '{"cycles":[]}\n', 'utf8')

  const changes = createUiChanges({
    projectsDir: join(root, 'projects'),
    appDataDir: join(root, 'appdata'),
    coalesceMs: 25,
    lsPollMs: 0,
  })
  t.after(() => changes.dispose())

  const base = await changes.waitForChanges({ root, timeoutMs: 0 })
  const pending = changes.waitForChanges({
    root,
    frame: base.cursor.frame,
    sessions: base.cursor.sessions,
    workspaces: base.cursor.workspaces,
    timeoutMs: 3000,
  })
  await new Promise((r) => setTimeout(r, 40))
  await writeFile(join(recordDir, 'state.json'), '{"cycles":[{"id":"c1"}]}\n', 'utf8')

  const result = await pending
  assert.equal(result.timeout, false)
  assert.equal(result.changed.frame, true)
  assert.ok(result.cursor.frame > base.cursor.frame)
})

test('stirRoot wakes pending waiter immediately without touching disk', async (t) => {
  const root = await makeTempDir('sw-changes-stir-')
  t.after(() => rm(root, { recursive: true, force: true }))

  const changes = createUiChanges({
    projectsDir: join(root, 'projects'),
    appDataDir: join(root, 'appdata'),
    coalesceMs: 50,
    lsPollMs: 0,
  })
  t.after(() => changes.dispose())

  const base = await changes.waitForChanges({ root, timeoutMs: 0 })
  const pending = changes.waitForChanges({
    root,
    frame: base.cursor.frame,
    sessions: base.cursor.sessions,
    workspaces: base.cursor.workspaces,
    timeoutMs: 3000,
  })
  changes.stirRoot(root)

  const result = await pending
  assert.equal(result.timeout, false)
  assert.equal(result.changed.frame, true)
})

test('fs.watch on transcript.jsonl wakes only waiters watching that session id', async (t) => {
  const dir = await makeTempDir('sw-changes-tx-')
  t.after(() => rm(dir, { recursive: true, force: true }))
  const idA = '11111111-1111-4111-8111-111111111111'
  const idB = '22222222-2222-4222-8222-222222222222'
  const logsA = join(dir, 'brain', idA, '.system_generated', 'logs')
  const logsB = join(dir, 'brain', idB, '.system_generated', 'logs')
  await mkdir(logsA, { recursive: true })
  await mkdir(logsB, { recursive: true })
  await writeFile(join(logsA, 'transcript.jsonl'), '{}\n', 'utf8')
  await writeFile(join(logsB, 'transcript.jsonl'), '{}\n', 'utf8')

  const changes = createUiChanges({
    projectsDir: join(dir, 'projects'),
    appDataDir: dir,
    coalesceMs: 25,
    lsPollMs: 0,
  })
  t.after(() => changes.dispose())

  const base = await changes.waitForChanges({ watched: [idA, idB], timeoutMs: 0 })
  const waitA = changes.waitForChanges({
    watched: [idA],
    sessions: base.cursor.sessions,
    workspaces: base.cursor.workspaces,
    events: `${idA}:${base.cursor.events[idA]}`,
    timeoutMs: 3000,
  })
  const waitB = changes.waitForChanges({
    watched: [idB],
    sessions: base.cursor.sessions,
    workspaces: base.cursor.workspaces,
    events: `${idB}:${base.cursor.events[idB]}`,
    timeoutMs: 200,
  })

  await new Promise((r) => setTimeout(r, 40))
  await writeFile(join(logsA, 'transcript.jsonl'), '{"type":"USER_INPUT"}\n', 'utf8')

  const [resA, resB] = await Promise.all([waitA, waitB])
  assert.equal(resA.timeout, false)
  assert.deepEqual(resA.changed.events, [idA])
  assert.equal(resB.timeout, true)
  assert.deepEqual(resB.changed.events, [])
})

test('fs.watch on projectsDir wakes workspaces change', async (t) => {
  const dir = await makeTempDir('sw-changes-proj-')
  t.after(() => rm(dir, { recursive: true, force: true }))
  const projectsDir = join(dir, 'projects')
  await mkdir(projectsDir, { recursive: true })

  const changes = createUiChanges({
    projectsDir,
    appDataDir: join(dir, 'appdata'),
    coalesceMs: 25,
    lsPollMs: 0,
  })
  t.after(() => changes.dispose())

  const base = await changes.waitForChanges({ timeoutMs: 0 })
  const pending = changes.waitForChanges({
    sessions: base.cursor.sessions,
    workspaces: base.cursor.workspaces,
    timeoutMs: 3000,
  })
  await new Promise((r) => setTimeout(r, 40))
  await writeFile(join(projectsDir, 'demo.json'), '{"name":"demo"}\n', 'utf8')

  const result = await pending
  assert.equal(result.timeout, false)
  assert.equal(result.changed.workspaces, true)
})

test('LS sessions polling runs only while waiters are active and wakes only on signature change', async (t) => {
  const dir = await makeTempDir('sw-changes-ls-')
  t.after(() => rm(dir, { recursive: true, force: true }))
  let running = true
  let calls = 0

  const changes = createUiChanges({
    projectsDir: join(dir, 'projects'),
    appDataDir: join(dir, 'appdata'),
    coalesceMs: 20,
    lsPollMs: 30,
    readSessionsSnapshot: async () => {
      calls += 1
      return { ids: ['s1'], byId: { s1: { id: 's1', running } } }
    },
  })
  t.after(() => changes.dispose())

  assert.equal(changes.lsTimerActive(), false)
  changes.seedSessions({ ids: ['s1'], byId: { s1: { id: 's1', running: true } } })
  const base = await changes.waitForChanges({ timeoutMs: 0 })
  assert.equal(changes.lsTimerActive(), false, 'zero waiters means LS timer stays off')

  // Wait while signature is unchanged -> should time out without spurious wake.
  const unchanged = await changes.waitForChanges({
    sessions: base.cursor.sessions,
    workspaces: base.cursor.workspaces,
    timeoutMs: 85,
  })
  assert.equal(unchanged.timeout, true)
  assert.equal(unchanged.changed.sessions, false)
  assert.ok(calls >= 1, 'LS polled while waiter was active')
  assert.equal(changes.lsTimerActive(), false, 'LS timer stops when last waiter finishes')

  const callsAfterIdle = calls
  await new Promise((r) => setTimeout(r, 90))
  assert.equal(calls, callsAfterIdle, 'no LS calls happen with zero active waiters')

  // Flip running state while a waiter is active -> wakes immediately on next poll.
  const waiting = changes.waitForChanges({
    sessions: base.cursor.sessions,
    workspaces: base.cursor.workspaces,
    timeoutMs: 2000,
  })
  assert.equal(changes.lsTimerActive(), true)
  running = false
  const flipped = await waiting
  assert.equal(flipped.timeout, false)
  assert.equal(flipped.changed.sessions, true)
  assert.equal(changes.lsTimerActive(), false)
})

test('dispose resolves active waiters immediately and stops LS polling', async (t) => {
  const dir = await makeTempDir('sw-changes-dispose-')
  t.after(() => rm(dir, { recursive: true, force: true }))
  const changes = createUiChanges({
    projectsDir: join(dir, 'projects'),
    appDataDir: join(dir, 'appdata'),
    lsPollMs: 50,
    readSessionsSnapshot: async () => ({ ids: [], byId: {} }),
  })
  changes.seedSessions({ ids: [], byId: {} })
  const base = await changes.waitForChanges({ timeoutMs: 0 })
  const pending = changes.waitForChanges({
    sessions: base.cursor.sessions,
    workspaces: base.cursor.workspaces,
    timeoutMs: 30_000,
  })
  assert.equal(changes.activeWaiters(), 1)
  assert.equal(changes.lsTimerActive(), true)
  changes.dispose()
  const result = await pending
  assert.equal(result.timeout, false)
  assert.equal(changes.activeWaiters(), 0)
  assert.equal(changes.lsTimerActive(), false)
})
