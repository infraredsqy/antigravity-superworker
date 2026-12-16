import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { RECORD_DIR_NAME, answer, open } from '../sidecars/superworker/vendor/superworker-core/dist/index.mjs'

/**
 * The inlined `superworker-core` product, exercised exactly the way the sidecar consumes it: the
 * vendored `dist` imports under plain Node, opens a workspace, writes and reads the `.superworker`
 * record tree through the engine, and everything written validates against the cross-harness
 * fixture schemas.
 */

const DEFAULT_FIXTURES_DIR = fileURLToPath(new URL('../../dsh-superworker/packages/superworker-core/fixtures/cross-harness', import.meta.url))
const fixturesDir = process.env.SW_FIXTURES_DIR ? resolve(process.env.SW_FIXTURES_DIR) : DEFAULT_FIXTURES_DIR

test('the vendored engine imports, opens a workspace, and writes readable records', async (t) => {
  assert.equal(RECORD_DIR_NAME, '.superworker')

  const root = await mkdtemp(join(tmpdir(), 'ag-sw-inline-'))
  try {
    const engine = open(root, { homeDir: join(root, 'home') })
    await engine.ledger.init()
    assert.equal(existsSync(join(root, RECORD_DIR_NAME)), true, 'record tree laid down')

    const node = await engine.ledger.dag.add({ title: 'inline probe node' })
    const ideas = JSON.parse(await readFile(join(root, RECORD_DIR_NAME, 'ideas.json'), 'utf8'))
    const record = ideas.nodes[node.id]
    assert.ok(record, 'node record written')
    assert.equal(record.title, 'inline probe node')
    assert.equal(record.status, 'todo')

    await engine.ledger.cycles.start({ id: 'demo', title: 'Demo line', nodes: [node.id] })
    const state = JSON.parse(await readFile(join(root, RECORD_DIR_NAME, 'state.json'), 'utf8'))
    assert.equal(state.cycles.length, 1)
    assert.equal(state.cycles[0].id, 'demo')

    // The engine's read-only words face answers for this workspace (the read the sidecar may make).
    const standing = await answer(['plan'], { root, homeDir: join(root, 'home') })
    assert.equal(standing.code, 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }

  // The fixture schemas are the contract these records must satisfy.
  if (!existsSync(fixturesDir)) {
    t.skip(`cross-harness fixtures directory not present at ${fixturesDir}`)
    return
  }
  const { validate } = await import(pathToFileURL(join(fixturesDir, 'check.mjs')).href)
  const readFixture = async (...parts) => JSON.parse(await readFile(join(fixturesDir, ...parts), 'utf8'))

  const root2 = await mkdtemp(join(tmpdir(), 'ag-sw-inline-fixture-'))
  try {
    const engine = open(root2, { homeDir: join(root2, 'home') })
    await engine.ledger.init()
    const node = await engine.ledger.dag.add({ title: 'fixture probe node', mode: 'checkpoint', weight: 'light' })
    await engine.ledger.cycles.start({ id: 'demo', title: 'Demo line', nodes: [node.id], parallel: 2 })

    const ideas = JSON.parse(await readFile(join(root2, RECORD_DIR_NAME, 'ideas.json'), 'utf8'))
    const state = JSON.parse(await readFile(join(root2, RECORD_DIR_NAME, 'state.json'), 'utf8'))
    assert.deepEqual(
      validate(readFixture('schemas', 'node-record.schema.json'), ideas.nodes[node.id]),
      [],
      'the engine-written node record satisfies the fixture schema',
    )
    assert.deepEqual(
      validate(readFixture('schemas', 'cycle-record.schema.json'), state.cycles[0]),
      [],
      'the engine-written cycle record satisfies the fixture schema',
    )
  } finally {
    await rm(root2, { recursive: true, force: true })
  }
})

test('fixture samples pin the sidecar control-plane contract', async (t) => {
  if (!existsSync(fixturesDir)) {
    t.skip(`cross-harness fixtures directory not present at ${fixturesDir}`)
    return
  }
  const { validate } = await import(pathToFileURL(join(fixturesDir, 'check.mjs')).href)
  const readFixture = async (...parts) => JSON.parse(await readFile(join(fixturesDir, ...parts), 'utf8'))

  for (const name of ['sidecar-discovery', 'sidecar-session', 'control-plane-request', 'control-plane-response', 'door', 'models-response', 'door-refusal']) {
    const schema = await readFixture('schemas', `${name}.schema.json`)
    const sample = await readFixture('records', `${name}.json`)
    assert.deepEqual(validate(schema, sample), [], `${name} sample validates against its schema`)
  }
})
