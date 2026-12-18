import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { RECORD_DIR_NAME, answer, open } from '../sidecars/superworker/vendor/superworker-core/dist/index.mjs'
import { FIXTURES_SKIP_REASON, loadFixtureValidator } from './helpers/cross-harness-fixtures.mjs'

/**
 * The inlined `superworker-core` product, exercised exactly the way the sidecar consumes it: the
 * vendored `dist` imports under plain Node, opens a workspace, and writes and reads the
 * `.superworker` record tree through the engine. The fixture-schema side is its own test — it
 * names the cross-harness contract through the shared fixture loader and skips out loud when the
 * fixtures directory is absent.
 */

test('the vendored engine imports, opens a workspace, and writes readable records', async () => {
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
})

test('engine-written records satisfy the cross-harness fixture schemas', async (t) => {
  const fixtures = await loadFixtureValidator()
  if (!fixtures) {
    t.skip(FIXTURES_SKIP_REASON)
    return
  }
  const { validate, readFixture } = fixtures

  const root = await mkdtemp(join(tmpdir(), 'ag-sw-inline-fixture-'))
  try {
    const engine = open(root, { homeDir: join(root, 'home') })
    await engine.ledger.init()
    const node = await engine.ledger.dag.add({ title: 'fixture probe node', mode: 'checkpoint', weight: 'light' })
    await engine.ledger.cycles.start({ id: 'demo', title: 'Demo line', nodes: [node.id], parallel: 2 })

    const ideas = JSON.parse(await readFile(join(root, RECORD_DIR_NAME, 'ideas.json'), 'utf8'))
    const state = JSON.parse(await readFile(join(root, RECORD_DIR_NAME, 'state.json'), 'utf8'))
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
    await rm(root, { recursive: true, force: true })
  }
})

test('fixture samples pin the sidecar control-plane contract', async (t) => {
  const fixtures = await loadFixtureValidator()
  if (!fixtures) {
    t.skip(FIXTURES_SKIP_REASON)
    return
  }
  const { readFixture, validate } = fixtures

  for (const name of ['sidecar-discovery', 'sidecar-session', 'control-plane-request', 'control-plane-response', 'door', 'models-response', 'door-refusal']) {
    const schema = await readFixture('schemas', `${name}.schema.json`)
    const sample = await readFixture('records', `${name}.json`)
    assert.deepEqual(validate(schema, sample), [], `${name} sample validates against its schema`)
  }
})
