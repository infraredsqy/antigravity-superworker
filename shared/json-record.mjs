/**
 * One runtime skeleton for the record readers of the plugin's glue surfaces: read a JSON file,
 * parse it, gate on its `kind` word, and hand the rest to a field-level validator. The
 * read → parse → kind → validate sequence used to be copied in `hooks/stop-bridge.mjs`,
 * `hooks/pre-invocation-budget.mjs` and `mcp/superworker-mcp.mjs`, each with its own fields.
 */
import { readFile } from 'node:fs/promises'

/**
 * Read one JSON record and gate it on `expectedKind`.
 * Returns the validator's value, or `null` when the file is missing or unreadable, is not JSON,
 * is not an object, carries a foreign `kind`, or fails `validate`. All three readers fail open
 * on `null`.
 */
export async function readValidatedJsonRecord(file, expectedKind, validate) {
  let raw
  try {
    raw = await readFile(file, 'utf8')
  } catch {
    return null
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || parsed.kind !== expectedKind) return null
  return validate(parsed)
}
