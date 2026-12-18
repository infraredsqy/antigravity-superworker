import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

/**
 * The cross-harness fixture directory — the schema contract the sidecar's records and envelopes
 * must satisfy — with one loader every schema-checking test shares. The directory lives in the
 * sibling `dsh-superworker` checkout (`SW_FIXTURES_DIR` overrides it), so the layout moving means
 * one edit here instead of one per consuming test file. Consumers ask this module for the
 * directory's whereabouts, its presence, its skip reason and its validator bundle.
 */

const DEFAULT_FIXTURES_DIR = fileURLToPath(new URL('../../../dsh-superworker/packages/superworker-core/fixtures/cross-harness', import.meta.url))

/** The fixture directory in effect: the environment override, else the sibling checkout default. */
export const fixturesDir = process.env.SW_FIXTURES_DIR ? resolve(process.env.SW_FIXTURES_DIR) : DEFAULT_FIXTURES_DIR

/** The reason every fixture-dependent assertion skips on when the directory is absent. */
export const FIXTURES_SKIP_REASON = `cross-harness fixtures directory not present at ${fixturesDir}`

/** Whether the fixture directory is present at all. */
export const fixturesPresent = existsSync(fixturesDir)

/**
 * The validator bundle: `validate(schema, record)` from the fixtures' own checker, `schemaOf(name)`
 * for the pinned schemas, and `readFixture(...parts)` for the samples — or null when the directory
 * is absent. Whole-test contract checks skip with `FIXTURES_SKIP_REASON`; behavior tests that only
 * guard their schema assertions with the bundle register `announceFixtureSkip()` instead.
 */
export async function loadFixtureValidator() {
  if (!fixturesPresent) return null
  const { validate } = await import(pathToFileURL(join(fixturesDir, 'check.mjs')).href)
  return {
    validate,
    schemaOf: (name) => readFile(join(fixturesDir, 'schemas', `${name}.schema.json`), 'utf8').then(JSON.parse),
    readFixture: (...parts) => readFile(join(fixturesDir, ...parts), 'utf8').then(JSON.parse),
  }
}

/**
 * Make a fixtures-absent run honest for the files whose schema assertions hide behind the bundle:
 * one explicitly skipped test naming the reason lands in the run output, so the contract checks
 * never vanish silently while the suite stays green.
 */
export function announceFixtureSkip() {
  if (fixturesPresent) return
  test('cross-harness fixture schema contracts riding the sidecar envelopes', { skip: FIXTURES_SKIP_REASON }, () => {})
}
