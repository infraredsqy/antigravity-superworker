import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRecordReader } from '../sidecars/superworker/ui-reading.mjs'
import { workspaceOf } from './helpers/workspace.mjs'

/**
 * The record reading face: the five records, the session side and the directory-change version,
 * read straight off a workspace the way the panel draws them — with the shape judgements (unusable
 * sources sink alone, retired scopes drop at the door, pending tickets are no verdict) and the
 * version fingerprint (same tree, same number; a moved record file, a new number).
 */

const VENDOR_ROOT = fileURLToPath(new URL('../sidecars/superworker/vendor/superworker-core', import.meta.url))

/**
 * A legacy tree: the `.pf` directory carrying the two marker files the engine's `init` lays down —
 * the recognition mark the legacy judgement reads, stated once here instead of per case.
 */
async function makeLegacyWorkspace(dir) {
  await mkdir(join(dir, '.pf'), { recursive: true })
  await writeFile(join(dir, '.pf', '.gitignore'), '', 'utf8')
  await writeFile(join(dir, '.pf', '.gitattributes'), '', 'utf8')
}

test('the five records read with their source states, and a legacy tree reads as legacy', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-read-'))
  const reader = createRecordReader({ vendorRoot: VENDOR_ROOT })
  try {
    // A bare directory (no .superworker/): every source missing, state uninitialized.
    const bare = join(root, 'bare')
    await mkdir(bare, { recursive: true })
    const empty = await reader.reading(bare)
    assert.equal(empty.state, 'uninitialized')
    // The five sources judged by name, never by the record reader's key insertion order.
    assert.deepEqual(empty.sources, {
      nodes: 'missing',
      cycles: 'missing',
      instructions: 'missing',
      issues: 'missing',
      sparks: 'missing',
    })
    assert.deepEqual(Object.keys(empty.nodes), [])

    // An initialized .superworker/ directory with no record files yet: state records, all sources
    // missing — project settings remain available before the first node exists.
    const initializedEmpty = join(root, 'init-empty')
    await mkdir(join(initializedEmpty, '.superworker'), { recursive: true })
    await writeFile(join(initializedEmpty, '.superworker', 'config.json'), '{}', 'utf8')
    const initReading = await reader.reading(initializedEmpty)
    assert.equal(initReading.state, 'records')
    assert.deepEqual(initReading.sources, {
      nodes: 'missing',
      cycles: 'missing',
      instructions: 'missing',
      issues: 'missing',
      sparks: 'missing',
    })
    assert.deepEqual(Object.keys(initReading.nodes), [])

    // A record tree: nodes and cycles read from the engine's own writes.
    const { project, engine } = await workspaceOf(root, 'work')
    const node = await engine.ledger.dag.add({ title: 'reading probe', mode: 'auto' })
    await engine.ledger.cycles.start({ id: 'line-a', title: 'Line A', nodes: [node.id] })
    const reading = await reader.reading(project)
    assert.equal(reading.state, 'records')
    assert.equal(reading.recordPath, '.superworker')
    assert.equal(reading.sources.nodes, 'read')
    assert.equal(reading.sources.cycles, 'read')
    assert.equal(reading.sources.instructions, 'missing')
    assert.equal(reading.nodes[node.id].title, 'reading probe')
    assert.equal(reading.cycles.length, 1)
    assert.equal(reading.cycles[0].id, 'line-a')
    assert.equal(typeof reading.poolWeights, 'object')
    assert.ok(reading.poolWeights !== null)
    assert.equal(reading.poolWeights.P1, 4)

    // An ill-shaped record sinks its own source alone; a bad node cell drops alone.
    const recordDir = join(project, '.superworker')
    const ideas = JSON.parse(await readFile(join(recordDir, 'ideas.json'), 'utf8'))
    ideas.nodes.broken = 'not a node record'
    await writeFile(join(recordDir, 'ideas.json'), JSON.stringify(ideas), 'utf8')
    await writeFile(join(recordDir, 'sparks.json'), '{not json', 'utf8')
    const partial = await reader.reading(project)
    assert.equal(partial.sources.nodes, 'read')
    assert.equal(partial.nodes.broken, undefined, 'a non-node cell drops alone')
    assert.equal(partial.sources.sparks, 'unusable')
    assert.equal(partial.sources.cycles, 'read')

    // The workspace whose records sit only in the older layer reads as legacy — and no file of that
    // layer is opened to produce the empty collections.
    const legacy = join(root, 'old')
    await makeLegacyWorkspace(legacy)
    const legacyReading = await reader.reading(legacy)
    assert.equal(legacyReading.state, 'legacy')
    assert.deepEqual(legacyReading.sources, {
      nodes: 'legacy',
      cycles: 'legacy',
      instructions: 'legacy',
      issues: 'legacy',
      sparks: 'legacy',
    })
    assert.deepEqual(legacyReading.cycles, [])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('retired instruction scopes drop at the one door records enter the reading', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-scope-'))
  const reader = createRecordReader({ vendorRoot: VENDOR_ROOT })
  try {
    const { project } = await workspaceOf(root, 'scoped')
    const storage = await import(pathToFileURL(join(VENDOR_ROOT, 'plugins', 'instruction', 'tools', 'storage.mjs')).href)
    const scopes = { valid: storage.VALID_SCOPES ?? [], retired: storage.RETIRED_SCOPES ?? [] }
    assert.ok(scopes.valid.length > 0, 'the plugin declares a scope vocabulary')
    const recordDir = join(project, '.superworker')
    const retired = scopes.retired[0] ?? 'project'
    await writeFile(join(recordDir, 'instructions.json'), JSON.stringify({
      instructions: [
        { id: 'keep-1', text: 'stays', scope: scopes.valid[0] },
        { id: 'drop-1', text: 'vanishes from the reading', scope: retired },
      ],
    }), 'utf8')
    const reading = await reader.reading(project)
    assert.equal(reading.sources.instructions, 'read')
    assert.deepEqual(reading.instructions.map((entry) => entry.id), ['keep-1'], 'the retired-scope row stays on disk but leaves the reading')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the session side reads notes verbatim, dispatch claims, and handed-in tickets only', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-sess-'))
  const reader = createRecordReader({ vendorRoot: VENDOR_ROOT })
  try {
    const { project, engine } = await workspaceOf(root, 'sessions')

    const fresh = await reader.sessions(project)
    // A workspace that never held a note has no layer at all: 'missing', drawn as "no sessions" —
    // the same judgement the DSH host makes on the same absent listing.
    assert.equal(fresh.state, 'missing')
    assert.deepEqual(Object.keys(fresh.notes), [])
    assert.equal(fresh.alive, null, 'the sidecar cannot say who is alive, and says so')

    const node = await engine.ledger.dag.add({ title: 'session probe' })
    await engine.ledger.cycles.start({ id: 'line-b', title: 'Line B', nodes: [node.id] })

    await engine.sessions.note(node.id, 'run', 'sess-42')
    await engine.conductor.handoff({ cycle: 'line-b', node: node.id, status: 'completed', summary: 'handed in' })
    const side = await reader.sessions(project)
    assert.equal(side.state, 'read')
    assert.match(side.notes[`${node.id}.json`], /sess-42/, 'the note file travels verbatim')
    assert.deepEqual({ ...side.claims }, {}, 'no dispatch ran, so no cell carries a claim')
    assert.equal(side.tickets[node.id], 'completed')

    // The re-run's pending mark is not a verdict; an unparsable ticket drops alone.
    const signals = join(project, '.superworker', 'signals', 'line-b')
    await writeFile(join(signals, `${node.id}.json`), JSON.stringify({ status: 'pending' }), 'utf8')
    await writeFile(join(signals, 'other.json'), '{not json', 'utf8')
    const reread = await reader.sessions(project)
    assert.equal(reread.tickets[node.id], undefined)
    assert.equal(reread.tickets.other, undefined)

    // A dispatch claim on disk: the started marker names the cell.
    const claimDir = join(project, '.superworker', 'meta', 'launch', 'line-b', node.id)
    await mkdir(claimDir, { recursive: true })
    await writeFile(join(claimDir, 'started'), '', 'utf8')
    const claimed = await reader.sessions(project)
    assert.deepEqual({ ...claimed.claims }, { [node.id]: 'line-b' })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the session side carries the alive set the supplier states, and a host that cannot say reads as null', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-alive-'))
  const reader = createRecordReader({ vendorRoot: VENDOR_ROOT, aliveOf: async () => ['live-1', '', 42, 'live-2'] })
  try {
    const { project } = await workspaceOf(root, 'alive')
    const bare = join(root, 'bare')
    await mkdir(bare, { recursive: true })

    assert.deepEqual((await reader.sessions(project)).alive, ['live-1', 'live-2'], 'session ids only, deduped, in the order the supplier named them')
    const empty = await reader.emptyFrame(bare)
    assert.deepEqual(empty.sessions.alive, ['live-1', 'live-2'], 'a recordless workspace still carries the machine roster')

    /* Anything that is not a real answer is "cannot say": never an empty set, which would call
     * every known session gone. */
    const cannotSay = [
      ['a null answer', async () => null],
      ['a non-array answer', async () => ({ ids: ['live-1'] })],
      ['a throwing supplier', async () => { throw new Error('LS down') }],
    ]
    for (const [why, aliveOf] of cannotSay) {
      const mute = createRecordReader({ vendorRoot: VENDOR_ROOT, aliveOf })
      assert.equal((await mute.sessions(project)).alive, null, `${why} reads as null`)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the version fingerprint moves with the records and stands still without them', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-ver-'))
  const reader = createRecordReader({ vendorRoot: VENDOR_ROOT })
  try {
    const { project, engine } = await workspaceOf(root, 'versioned')
    const first = await reader.version(project)
    const again = await reader.version(project)
    assert.equal(first, again, 'an unchanged tree keeps its fingerprint')

    const node = await engine.ledger.dag.add({ title: 'version probe' })
    const afterNode = await reader.version(project)
    assert.notEqual(afterNode, first, 'a node record moves the fingerprint')

    await engine.sessions.note(node.id, 'run', 'sess-7')
    const afterNote = await reader.version(project)
    assert.notEqual(afterNote, afterNode, 'a session note moves the fingerprint')

    // The panels' own read set only: a node's run doc is not part of the fingerprint, so writing one
    // does not send every watching panel off to refetch.
    const runDoc = join(project, '.superworker', 'nodes', node.id)
    await mkdir(runDoc, { recursive: true })
    await writeFile(join(runDoc, 'run.md'), 'prose nobody watches', 'utf8')
    assert.equal(await reader.version(project), afterNote, 'an unread file does not move the fingerprint')

    const other = await workspaceOf(root, 'versioned-too')
    const otherVersion = await reader.version(other.project)
    assert.notEqual(otherVersion, afterNote, 'another workspace carries its own fingerprint')

    // The legacy judgement rides the fingerprint: a tree that migrates flips the number.
    const legacy = join(root, 'legacy')
    await makeLegacyWorkspace(legacy)
    const bare = await reader.version(join(root, 'nothing-here'))
    const legacyVersion = await reader.version(legacy)
    assert.notEqual(bare, legacyVersion)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
