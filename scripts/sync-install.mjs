/**
 * Mirror this repository into the installed Antigravity plugin directory. Repeatable and
 * conservative: the target must already be an install of this plugin (its `plugin.json` must
 * carry the same name), the runtime `data/` directory is preserved untouched, and everything
 * else in the target ends up an exact copy of this source tree — files the source no longer
 * has are removed.
 *
 *   node scripts/sync-install.mjs
 *
 * Env:
 * - `AG_PLUGIN_INSTALL_DIR`  target directory
 *                            (default: `~/.gemini/config/plugins/antigravity-superworker`)
 */
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const target = resolve(process.env.AG_PLUGIN_INSTALL_DIR
  ?? join(homedir(), '.gemini', 'config', 'plugins', 'antigravity-superworker'))

/** Never copied from the source tree, never deleted from the target. */
const EXCLUDED = new Set(['.git', 'node_modules', '.tmp'])
/** Runtime state on the installed side: preserved through every sync. */
const PRESERVED = new Set(['data'])

async function walk(dir, prefix = '') {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    if (EXCLUDED.has(entry.name)) continue
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) files.push(...(await walk(join(dir, entry.name), rel)))
    else files.push(rel)
  }
  return files.sort()
}

function hasKeptDescendant(rel, keep) {
  for (const candidate of keep) {
    if (candidate.startsWith(`${rel}/`)) return true
  }
  return false
}

async function removeStale(dir, prefix, keep) {
  const entries = await readdir(dir, { withFileTypes: true })
  let removed = 0
  for (const entry of entries) {
    if (prefix === '' && (PRESERVED.has(entry.name) || EXCLUDED.has(entry.name))) continue
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (keep.has(rel) || hasKeptDescendant(rel, keep)) removed += await removeStale(fullPath, rel, keep)
      else {
        await rm(fullPath, { recursive: true, force: true })
        removed += 1
      }
    } else if (!keep.has(rel)) {
      await rm(fullPath, { force: true })
      removed += 1
    }
  }
  return removed
}

async function main() {
  const sourcePlugin = JSON.parse(await readFile(join(repoRoot, 'plugin.json'), 'utf8'))
  const targetPluginPath = join(target, 'plugin.json')
  if (!existsSync(targetPluginPath)) {
    throw new Error(`target is not an install of this plugin (no plugin.json): ${target}`)
  }
  const targetPlugin = JSON.parse(await readFile(targetPluginPath, 'utf8'))
  if (targetPlugin.name !== sourcePlugin.name) {
    throw new Error(`target plugin name mismatch: ${targetPlugin.name} != ${sourcePlugin.name}`)
  }

  const files = await walk(repoRoot)
  const keep = new Set(files)
  const removed = existsSync(target) ? await removeStale(target, '', keep) : 0

  let copied = 0
  for (const rel of files) {
    const parts = rel.split('/')
    const dest = join(target, ...parts)
    await mkdir(dirname(dest), { recursive: true })
    await cp(join(repoRoot, ...parts), dest)
    copied += 1
  }
  console.log(`[sync-install] mirrored ${copied} files into ${target} (removed ${removed} stale entries, preserved: ${[...PRESERVED].join(', ')})`)
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(`[sync-install] ${error.message}`)
    process.exit(1)
  },
)
