/**
 * Shared CLI scaffolding for the plugin's entry scripts (hooks + sync scripts + the MCP
 * entry): the stdin read and the entry detection used to be pasted per script, and
 * `sync-skills.mjs`'s copy had already lost the Windows case-insensitive comparison — a
 * differently-cased path made `main` silently never run while the process still exited 0.
 */
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** True when this module is the process's entry script (case-insensitive on Windows). */
export function isMainModule(moduleUrl) {
  if (!process.argv[1]) return false
  return resolve(fileURLToPath(moduleUrl)).toLowerCase() === resolve(process.argv[1]).toLowerCase()
}

/** Read the whole of stdin as UTF-8 text. */
export async function readStdinText() {
  const chunks = []
  for await (const chunk of process.stdin) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * Run `mainFn` only when this module is the entry, then exit: `0` on fulfillment; on rejection
 * log `[label] message` and exit `1` — or, with `failOpen` (the hooks' contract: a broken hook
 * must never block the host), swallow the error and still exit `0`.
 */
export function runIfMain(moduleUrl, mainFn, { label = 'cli', failOpen = false } = {}) {
  if (!isMainModule(moduleUrl)) return false
  mainFn().then(
    () => process.exit(0),
    (error) => {
      if (!failOpen) console.error(`[${label}] ${error instanceof Error ? error.message : String(error)}`)
      process.exit(failOpen ? 0 : 1)
    },
  )
  return true
}
