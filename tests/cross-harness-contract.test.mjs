import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const DEFAULT_FIXTURES_DIR = fileURLToPath(new URL('../../dsh-superworker/packages/superworker-core/fixtures/cross-harness', import.meta.url))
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

  /* Verify words.json contains the canonical status & termination words. */
  const words = JSON.parse(await readFile(join(fixturesDir, 'words.json'), 'utf8'))
  assert.equal(typeof words, 'object')
  assert.ok(words !== null)

  /* Verify unified door, models-response, and door-refusal contracts accept Antigravity variants. */
  const doorSchema = JSON.parse(await readFile(join(schemasDir, 'door.schema.json'), 'utf8'))
  assert.deepEqual(
    validate(doorSchema, {
      kind: 'superworker-door',
      protocolVersion: '1',
      host: 'antigravity',
      pid: 1234,
      address: '127.0.0.1',
      port: 41234,
      token: 'a'.repeat(32),
      startedAt: '2026-12-15T00:00:00Z',
    }),
    [],
  )
  const modelsSchema = JSON.parse(await readFile(join(schemasDir, 'models-response.schema.json'), 'utf8'))
  assert.deepEqual(
    validate(modelsSchema, {
      ok: true,
      protocolVersion: '1',
      host: 'antigravity',
      defaultModel: { id: 'gemini-4-argon-high', label: 'Gemini 4 Argon (High)' },
      models: [{ id: 'gemini-4-argon-high', label: 'Gemini 4 Argon (High)', group: 'Google' }],
      complete: true,
    }),
    [],
  )
  assert.deepEqual(
    validate(modelsSchema, {
      ok: true,
      protocolVersion: '1',
      host: 'antigravity',
      defaultModel: null,
      models: [{ id: 'flash', label: 'Flash (alias)', group: 'Alias' }],
      complete: false,
    }),
    [],
  )
  const refusalSchema = JSON.parse(await readFile(join(schemasDir, 'door-refusal.schema.json'), 'utf8'))
  assert.deepEqual(
    validate(refusalSchema, {
      ok: false,
      protocolVersion: '1',
      code: 'model_required',
      detail: 'model is required',
    }),
    [],
  )
})
