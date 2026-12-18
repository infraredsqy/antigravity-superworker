/**
 * Shared filesystem helpers for the sync scripts: one recursive directory listing and the
 * manifest hash. The listing used to exist twice byte-for-byte (`sync-engine.mjs` and
 * `sync-ui.mjs`) plus a third filtered variant (`sync-install.mjs`'s `walk`); the hash lived
 * twice.
 */
import { createHash } from 'node:crypto'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'

/** Hex sha256 of one buffer — the manifest integrity digest. */
export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

/**
 * Recursively list one directory's files as sorted slash-separated relative paths.
 * - `exclude`   — entry names dropped at every depth (install-time noise such as `.git`).
 * - `excludeAtRoot` — entry names dropped at the walk root only, so runtime-only top-level
 *   directories (the installed side's `data/`) are never picked up as installable source.
 */
export async function listFilesRecursive(dir, { exclude = [], excludeAtRoot = [] } = {}) {
  const excludeEverywhere = new Set(exclude)
  const excludeRoot = new Set(excludeAtRoot)
  const walk = async (current, prefix) => {
    const dropped = prefix === '' ? new Set([...excludeEverywhere, ...excludeRoot]) : excludeEverywhere
    const entries = await readdir(current, { withFileTypes: true })
    const files = []
    for (const entry of entries) {
      if (dropped.has(entry.name)) continue
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) files.push(...(await walk(join(current, entry.name), rel)))
      else files.push(rel)
    }
    return files.sort()
  }
  return walk(dir, '')
}
