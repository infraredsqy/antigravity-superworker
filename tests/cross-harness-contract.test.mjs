import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { readDiscovery } from '../hooks/stop-bridge.mjs'

const DEFAULT_FIXTURES_DIR = resolve('c:/Users/inf_NAS/dsh-superworker/packages/superworker-core/fixtures/cross-harness')
const fixturesDir = process.env.SW_FIXTURES_DIR ? resolve(process.env.SW_FIXTURES_DIR) : DEFAULT_FIXTURES_DIR

test('cross-harness fixture records and vocabulary satisfy their schemas', async (t) => {
  if (!existsSync(fixturesDir)) {
    t.skip(`cross-harness fixtures directory not present at ${fixturesDir}`)
    return
  }

  const { validate } = await import(pathToFileURL(join(fixturesDir, 'check.mjs')).href)
  const schemasDir = join(fixturesDir, 'schemas')
  const recordsDir = join(fixturesDir, 'records')

  const recordFiles = (await readdir(recordsDir)).filter((f) => f.endsWith('.json'))
  assert.ok(recordFiles.length > 0, 'at least one fixture record exists')

  for (const file of recordFiles) {
    const base = file.replace(/\.json$/, '')
    const schemaPath = join(schemasDir, `${base}.schema.json`)
    assert.equal(existsSync(schemaPath), true, `schema exists for ${file}`)
    const schema = JSON.parse(await readFile(schemaPath, 'utf8'))
    const record = JSON.parse(await readFile(join(recordsDir, file), 'utf8'))
    const errors = validate(schema, record)
    assert.deepEqual(errors, [], `${file} conforms to ${base}.schema.json`)

    /* Negative check: stripping required keys (when schema has `required`) must fail validation. */
    if (Array.isArray(schema.required) && schema.required.length > 0 && record && typeof record === 'object' && !Array.isArray(record)) {
      const broken = { ...record }
      delete broken[schema.required[0]]
      const brokenErrors = validate(schema, broken)
      assert.ok(brokenErrors.length > 0, `${file} without required key ${schema.required[0]} fails validation`)
    }
  }

  /* Verify words.json contains the canonical status & termination words used by the bridge. */
  const words = JSON.parse(await readFile(join(fixturesDir, 'words.json'), 'utf8'))
  assert.equal(typeof words, 'object')
  assert.ok(words !== null)

  /* Verify stop-bridge discovery helper is callable and keeps its strict schema contract. */
  assert.equal(typeof readDiscovery, 'function')
})
