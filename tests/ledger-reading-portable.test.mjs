import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRecordReader, instructionScopesAt } from '../sidecars/superworker/ui-reading.mjs'
import { workspaceOf } from './helpers/workspace.mjs'

/**
 * The shared ledger module is portable: copied alone into a foreign directory (another
 * installation tree) it loads with no sibling or source-tree dependency and reads a content-bearing
 * ledger exactly as the Antigravity face does — the five records with their source judgements, the
 * session side with the config-layering info, the fingerprint, and the `alive` semantics where a
 * host that cannot say reads as `null`. The Antigravity install boundary is exercised the same way:
 * only `mcp/shared/ledger-reading.mjs` and `sidecars/superworker/ui-reading.mjs`, laid out as the
 * install tree lays them out, are enough for the sidecar face to load and read.
 */

const VENDOR_ROOT = fileURLToPath(new URL('../sidecars/superworker/vendor/superworker-core', import.meta.url))
const SHARED_MODULE = fileURLToPath(new URL('../mcp/shared/ledger-reading.mjs', import.meta.url))
const SIDECAR_FACE = fileURLToPath(new URL('../sidecars/superworker/ui-reading.mjs', import.meta.url))

/** Copy the named repo files into a foreign root, preserving their relative layout. */
async function mirrorInto(root, files) {
  for (const [source, relative] of files) {
    const dest = join(root, ...relative.split('/'))
    await mkdir(join(dest, '..'), { recursive: true })
    await cp(source, dest)
  }
}

/** Build one content-bearing ledger through the engine's own writes, plus the record layers a
 * workspace gains outside the engine (instructions, sparks, a node-layer config override). */
async function contentLedgerOf(root) {
  const { project, engine } = await workspaceOf(root, 'ledger')
  const node = await engine.ledger.dag.add({ title: 'portable probe', mode: 'auto' })
  await engine.ledger.cycles.start({ id: 'line-1', title: 'Line 1', nodes: [node.id] })
  await engine.sessions.note(node.id, 'run', 'sess-1')
  await engine.conductor.handoff({ cycle: 'line-1', node: node.id, status: 'completed', summary: 'handed in' })
  const recordDir = join(project, '.superworker')
  /* A dispatch claim on disk: the started marker names the cell, the way a real dispatch lays it. */
  const claimDir = join(recordDir, 'meta', 'launch', 'line-1', node.id)
  await mkdir(claimDir, { recursive: true })
  await writeFile(join(claimDir, 'started'), '', 'utf8')
  const configDir = join(recordDir, 'nodes', node.id)
  await mkdir(configDir, { recursive: true })
  await writeFile(join(configDir, 'config.json'), JSON.stringify({ host: 'dsh' }), 'utf8')
  await writeFile(join(recordDir, 'instructions.json'), JSON.stringify({
    instructions: [{ id: 'i1', text: 'stays' }],
  }), 'utf8')
  await writeFile(join(recordDir, 'sparks.json'), JSON.stringify({
    sparks: { s1: { title: 'an idea' } },
  }), 'utf8')
  return { project, engine, node }
}

async function makeLegacyWorkspace(dir) {
  await mkdir(join(dir, '.pf'), { recursive: true })
  await writeFile(join(dir, '.pf', '.gitignore'), '', 'utf8')
  await writeFile(join(dir, '.pf', '.gitattributes'), '', 'utf8')
}

/** Every file under a root as (relative path, size, mtime): the no-side-effects witness. */
async function allFilesOf(dir, prefix = '') {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) out.push(...await allFilesOf(join(dir, entry.name), relative))
    else if (entry.isFile()) {
      const info = await stat(join(dir, entry.name))
      out.push(`${relative}:${info.size}:${Math.round(info.mtimeMs)}`)
    }
  }
  return out.sort()
}

test('the shared module copied alone into a foreign tree reads identically to the AG face', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-portable-'))
  try {
    const foreign = join(root, 'another-install', 'mcp', 'shared')
    await mirrorInto(root, [[SHARED_MODULE, 'another-install/mcp/shared/ledger-reading.mjs']])
    const portable = await import(pathToFileURL(join(foreign, 'ledger-reading.mjs')).href)

    const { project, node } = await contentLedgerOf(root)
    const ag = createRecordReader({ vendorRoot: VENDOR_ROOT })
    const copy = portable.createRecordReader({ vendorRoot: VENDOR_ROOT })

    const agReading = await ag.reading(project)
    assert.deepEqual(await copy.reading(project), agReading, 'the five records read identically')
    assert.equal(agReading.state, 'records')
    assert.equal(agReading.sources.nodes, 'read')
    assert.equal(agReading.sources.instructions, 'read')
    assert.equal(agReading.sources.sparks, 'read')
    assert.equal(agReading.nodes[node.id].title, 'portable probe')

    const agSessions = await ag.sessions(project)
    assert.deepEqual(await copy.sessions(project), agSessions, 'the session side reads identically')
    assert.equal(agSessions.state, 'read')
    assert.match(agSessions.notes[`${node.id}.json`], /sess-1/)
    assert.deepEqual({ ...agSessions.claims }, { [node.id]: 'line-1' })
    assert.equal(agSessions.tickets[node.id], 'completed')
    assert.deepEqual(agSessions.nodeConfigs, [node.id], 'the node-layer config override travels')

    assert.equal(await copy.version(project), await ag.version(project), 'the fingerprint is the same number from both faces')
    assert.notEqual(await copy.version(project), await copy.version(join(root, 'elsewhere')), 'another root carries its own fingerprint')

    /* The reads are read-only: a full frame over the ledger touches no file of the workspace. */
    const before = await allFilesOf(project)
    await copy.reading(project)
    await copy.sessions(project)
    await copy.version(project)
    assert.deepEqual(await allFilesOf(project), before, 'no file of the ledger changed on disk')

    /* The legacy judgement rides the portable copy too: an older-layer tree reads as legacy. */
    const legacy = join(root, 'old')
    await makeLegacyWorkspace(legacy)
    assert.equal((await copy.reading(legacy)).state, 'legacy')
    assert.notEqual(await copy.version(legacy), await copy.version(join(root, 'nothing-here')))

    /* The plugin declarations read identically off both faces. */
    assert.deepEqual(await portable.instructionScopesAt(VENDOR_ROOT), await instructionScopesAt(VENDOR_ROOT))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the AG install boundary loads from the two shared files alone and reads the same ledger', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-boundary-'))
  try {
    /* Exactly the files the install tree carries for this face — the shared module and the
     * sidecar re-export — with no gateway, no words face, no dev-tree siblings beside them. */
    await mirrorInto(root, [
      [SHARED_MODULE, 'mcp/shared/ledger-reading.mjs'],
      [SIDECAR_FACE, 'sidecars/superworker/ui-reading.mjs'],
    ])
    const face = await import(pathToFileURL(join(root, 'sidecars', 'superworker', 'ui-reading.mjs')).href)
    const { project, node } = await contentLedgerOf(root)
    const reader = face.createRecordReader({ vendorRoot: VENDOR_ROOT })

    const reading = await reader.reading(project)
    assert.equal(reading.state, 'records')
    assert.equal(reading.nodes[node.id].title, 'portable probe')
    const sessions = await reader.sessions(project)
    assert.equal(sessions.nodeConfigs.includes(node.id), true)
    const version = await reader.version(project)
    assert.equal(await createRecordReader({ vendorRoot: VENDOR_ROOT }).version(project), version)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the portable copy keeps the unknown-alive judgement: a host that cannot say reads null', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-portable-alive-'))
  try {
    await mirrorInto(root, [[SHARED_MODULE, 'mcp/shared/ledger-reading.mjs']])
    const portable = await import(pathToFileURL(join(root, 'mcp', 'shared', 'ledger-reading.mjs')).href)
    const { project } = await contentLedgerOf(root)
    const bare = join(root, 'bare')
    await mkdir(bare, { recursive: true })

    const speaking = portable.createRecordReader({ vendorRoot: VENDOR_ROOT, aliveOf: async () => ['live-1', '', 42, 'live-2'] })
    assert.deepEqual((await speaking.sessions(project)).alive, ['live-1', 'live-2'])
    assert.deepEqual((await speaking.emptyFrame(bare)).sessions.alive, ['live-1', 'live-2'])

    const cannotSay = [
      ['a null answer', async () => null],
      ['a non-array answer', async () => ({ ids: ['live-1'] })],
      ['a throwing supplier', async () => { throw new Error('LS down') }],
      ['no supplier at all', undefined],
    ]
    for (const [why, aliveOf] of cannotSay) {
      const mute = portable.createRecordReader({ vendorRoot: VENDOR_ROOT, ...(aliveOf !== undefined ? { aliveOf } : {}) })
      assert.equal((await mute.sessions(project)).alive, null, `${why} reads as null`)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
