import assert from 'node:assert/strict'
import http from 'node:http'
import { once } from 'node:events'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { atomicWriteJson } from '../sidecars/superworker/atomic-write.mjs'
import {
  DOOR_TOKEN_MIN_LENGTH,
  SIDECAR_DOOR_HOST_WORD,
  UNIFIED_DOOR_KIND,
  resolveUnifiedDoorFile,
  resolveUnifiedDoorsDir,
} from '../sidecars/superworker/door-convention.mjs'
import { resolveUnifiedDoorsDir as writeSideDoorsDir } from '../sidecars/superworker/main.mjs'
import { defaultDshDeps, discoverDshDoors } from '../sidecars/superworker/dsh-adapter.mjs'
import { hostsProbe } from '../sidecars/superworker/hosts-probe.mjs'
import { loopbackRequest } from '../sidecars/superworker/loopback-request.mjs'

/**
 * The door convention's own pins: the write side and the read side resolve the same unified doors
 * directory from the same environment (the unified-convention item's required test), a door the
 * write side lays down is found by every consumer that scans the directory, junk files are judged
 * out at the shape gate before any network probe, the shared atomic writer serializes one file's
 * writes, and the shared loopback seam refuses past its ceiling and its timeout.
 */

const TOKEN = 'convention-token-0123456789abcdef'

test('write side and read side resolve the same unified doors directory from one env', () => {
  const envs = [
    {},
    { HOME: '/home/u' },
    { USERPROFILE: 'C:\\u' },
    { SW_DOORS_DIR: 'D:\\doors' },
    { SW_DOORS_DIR: '~/doors-from-home', HOME: '/home/u' },
    { SUPERWORKER_HOME_DIR: '/sw-home', HOME: '/home/u' },
    { SUPERWORKER_HOME_DIR: '~/sw-home', HOME: '/home/u' },
    { SW_DOORS_DIR: 'D:\\doors', SUPERWORKER_HOME_DIR: '/sw-home', HOME: '/home/u' },
  ]
  for (const env of envs) {
    assert.equal(resolveUnifiedDoorsDir(env), writeSideDoorsDir(env), `write and read sides agree on ${JSON.stringify(env)}`)
  }
  // The chain itself: HOME, then USERPROFILE, then the OS home — and an override expands `~`.
  assert.equal(resolveUnifiedDoorsDir({ HOME: '/h1', USERPROFILE: 'C:\\u2' }), join('/h1', '.superworker', 'doors'))
  assert.equal(resolveUnifiedDoorsDir({ USERPROFILE: 'C:\\u2' }), join('C:\\u2', '.superworker', 'doors'))
  assert.equal(resolveUnifiedDoorsDir({ HOME: '/h', SW_DOORS_DIR: '~/doors' }), join('/h', 'doors'))
  assert.equal(resolveUnifiedDoorFile({ HOME: '/h' }, 7), join('/h', '.superworker', 'doors', `${SIDECAR_DOOR_HOST_WORD}-7.json`))
})

test('a door the write side lays down is scanned and answered by every reader of the directory', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-convention-'))
  const unifiedDir = join(root, 'unified-doors')
  const dshDir = join(root, 'dsh-doors')
  const home = join(root, 'home')
  await mkdir(unifiedDir, { recursive: true })
  await mkdir(dshDir, { recursive: true })

  /* One live AG door record, laid by the write side's own convention (file name, directory,
   * atomic recipe). The health server behind it answers only for the matching pid and token. */
  const healths = []
  const server = http.createServer((req, res) => {
    healths.push(req.url)
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, pid: process.pid, host: 'antigravity', capabilities: ['models'] }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  t.after(() => {
    server.close()
    server.closeAllConnections()
    return rm(root, { recursive: true, force: true })
  })

  const env = { SW_DOORS_DIR: unifiedDir, HOME: home, USERPROFILE: home }
  const doorFile = resolveUnifiedDoorFile(env, process.pid)
  await atomicWriteJson(doorFile, {
    kind: UNIFIED_DOOR_KIND,
    protocolVersion: '1',
    host: SIDECAR_DOOR_HOST_WORD,
    pid: process.pid,
    address: '127.0.0.1',
    port,
    token: TOKEN,
    startedAt: '2026-01-01T00:00:00Z',
  })

  /* The probe consumer finds it through the unified directory and pins the road by /health. */
  const probeEnv = { ...env, SW_DSH_DOORS_DIR: dshDir, SW_DSH_DOOR_FILE: '' }
  const found = await hostsProbe.discover(home, probeEnv)
  assert.equal(found.length, 1, JSON.stringify(found))
  assert.equal(found[0].capability.host, 'antigravity')
  assert.equal(found[0].capability.port, port)
  assert.equal(found[0].token, TOKEN)
  assert.ok(healths.length >= 1, 'the door was probed once it passed the shape gate')

  /* A DSH door written under the same convention into the same directory is the DSH reader's
   * candidate — and the AG door is not (each reader rides its own host's word). No explicit DSH
   * override here: the reader falls back to the (absent) home default and then scans the unified
   * directory, exactly the walk a DSH-less machine takes. */
  await atomicWriteJson(join(unifiedDir, 'dsh-77.json'), {
    kind: UNIFIED_DOOR_KIND,
    protocolVersion: '1',
    host: 'dsh',
    pid: 77,
    address: '127.0.0.1',
    port,
    token: TOKEN,
    startedAt: '2026-01-01T00:00:01Z',
  })
  const deps = defaultDshDeps()
  const dshFound = await discoverDshDoors({ ...deps, pidIsAlive: (pid) => pid === 77 }, { ...env })
  assert.equal(dshFound.ok, true)
  assert.deepEqual(dshFound.doors.map((door) => door.pid), [77], 'the DSH reader picks exactly the DSH word')
})

test('junk in the unified directory is judged out at the shape gate, never probed', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-convention-junk-'))
  const unifiedDir = join(root, 'unified-doors')
  const dshDir = join(root, 'dsh-doors')
  const home = join(root, 'home')
  await mkdir(unifiedDir, { recursive: true })
  await mkdir(dshDir, { recursive: true })

  const probes = []
  const server = http.createServer((req, res) => {
    probes.push(req.url)
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, pid: process.pid, host: 'antigravity', capabilities: [] }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    server.closeAllConnections()
    return rm(root, { recursive: true, force: true })
  })

  const port = server.address().port
  const junkRecord = { protocolVersion: '1', pid: process.pid, address: '127.0.0.1', port, token: 'short', startedAt: '2026-01-01T00:00:00Z' }
  await writeFile(join(unifiedDir, 'wrong-kind.json'), JSON.stringify({ ...junkRecord, kind: 'not-a-door', token: TOKEN }), 'utf8')
  await writeFile(join(unifiedDir, 'short-token.json'), JSON.stringify({ ...junkRecord, kind: UNIFIED_DOOR_KIND }), 'utf8')
  await writeFile(join(unifiedDir, 'bad-version.json'), JSON.stringify({ ...junkRecord, kind: UNIFIED_DOOR_KIND, token: TOKEN, protocolVersion: '9' }), 'utf8')
  await writeFile(join(unifiedDir, 'garbage.json'), '{oops', 'utf8')

  const found = await hostsProbe.discover(home, { SW_DOORS_DIR: unifiedDir, SW_DSH_DOORS_DIR: dshDir })
  assert.deepEqual(found, [], 'no junk record became a candidate')
  assert.deepEqual(probes, [], 'the shape gate dropped every junk file before any /health probe')
})

test('the shared atomic writer serializes one file\'s concurrent writes and leaves no temp files', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-atomic-'))
  const file = join(root, 'record.json')
  t.after(() => rm(root, { recursive: true, force: true }))

  await Promise.all([
    atomicWriteJson(file, { round: 1 }),
    atomicWriteJson(file, { round: 2 }),
    atomicWriteJson(file, { round: 3 }),
    atomicWriteJson(file, { round: 4 }),
  ])
  const record = JSON.parse(await readFile(file, 'utf8'))
  assert.deepEqual(record, { round: 4 }, 'the writes landed whole, in start order, last one on disk')
  const files = await readdir(root)
  assert.equal(files.some((name) => name.endsWith('.tmp')), false, 'no temp files left behind')

  // A different file runs on its own queue: its write never waits behind the first file's.
  const other = join(root, 'other.json')
  await atomicWriteJson(other, { ok: true })
  assert.deepEqual(JSON.parse(await readFile(other, 'utf8')), { ok: true })
})

test('the shared loopback seam answers status and text, and refuses past ceiling and timeout', async (t) => {
  const big = 'y'.repeat(4096)
  const server = http.createServer((req, res) => {
    if (req.url === '/big') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ blob: big }))
      return
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })

  const answer = await loopbackRequest({ url: `${base}/ok` }, { method: 'GET' })
  assert.deepEqual(answer, { status: 200, text: '{"ok":true}' })

  await assert.rejects(
    () => loopbackRequest({ url: `${base}/big` }, { method: 'GET', maxBytes: 100 }),
    /exceeded 100 bytes/,
    'a body past the ceiling is destroyed mid-stream, never buffered',
  )

  const hanging = http.createServer(() => {}) // never answers
  hanging.listen(0, '127.0.0.1')
  await once(hanging, 'listening')
  t.after(() => {
    hanging.close()
    hanging.closeAllConnections()
  })
  await assert.rejects(
    () => loopbackRequest({ url: `http://127.0.0.1:${hanging.address().port}/slow` }, { method: 'GET', timeoutMs: 100 }),
    /timed out after 100ms/,
    'a wall clock and the socket timeout both bound the call',
  )
  assert.ok(DOOR_TOKEN_MIN_LENGTH >= 16, 'the token floor the convention owns is the door contract\'s')
})
