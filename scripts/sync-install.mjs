/**
 * Mirror this repository into the installed Antigravity plugin directory. Repeatable and
 * conservative: the target must already be an install of this plugin (its `plugin.json` must
 * carry the same name), the runtime `data/` directory is preserved untouched — never deleted
 * from the target and never taken from the source tree either, so a stray source `data/` can
 * never overwrite runtime state — and everything else in the target ends up an exact copy of
 * this source tree; files the source no longer has are removed.
 *
 * The core method skills under `skills/` are written exactly once: the mirror loop skips the
 * directories `collectVendoredSkills` names (hand-written bridge skills still ride the mirror),
 * and `syncSkillsInto` below is their single writer, in the language the install was asked for.
 *
 *   node scripts/sync-install.mjs [--lang en|zh]
 *
 * Env:
 * - `AG_PLUGIN_INSTALL_DIR`  target directory
 *                            (default: `~/.gemini/config/plugins/antigravity-superworker`)
 * - `SW_SKILL_LANG`          override skill language (`en` or `zh`; default: auto-detect from
 *                            system locale — `zh*` -> `zh`, otherwise `en`)
 */
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runIfMain } from '../shared/cli.mjs'
import { listFilesRecursive } from '../shared/fsutil.mjs'
import { collectVendoredSkills, resolveSkillLang, syncSkillsInto } from './sync-skills.mjs'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const target = resolve(process.env.AG_PLUGIN_INSTALL_DIR
  ?? join(homedir(), '.gemini', 'config', 'plugins', 'antigravity-superworker'))
const vendorPluginsDir = join(repoRoot, 'sidecars', 'superworker', 'vendor', 'superworker-core', 'plugins')

/** Never copied from the source tree, never deleted from the target. */
const EXCLUDED = new Set(['.git', 'node_modules', '.tmp'])
/**
 * Runtime state on the installed side: preserved through every sync. Root-level names here are
 * skipped by the source walk too, so the write side carries the same guard as `removeStale`'s
 * delete side — the source tree cannot smuggle a `data/` into the install.
 */
const PRESERVED = new Set(['data'])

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
  const skillLang = resolveSkillLang({ argv: process.argv.slice(2), env: process.env })
  const sourcePlugin = JSON.parse(await readFile(join(repoRoot, 'plugin.json'), 'utf8'))
  const targetPluginPath = join(target, 'plugin.json')
  if (!existsSync(targetPluginPath)) {
    throw new Error(`target is not an install of this plugin (no plugin.json): ${target}`)
  }
  const targetPlugin = JSON.parse(await readFile(targetPluginPath, 'utf8'))
  if (targetPlugin.name !== sourcePlugin.name) {
    throw new Error(`target plugin name mismatch: ${targetPlugin.name} != ${sourcePlugin.name}`)
  }

  const files = await listFilesRecursive(repoRoot, { exclude: EXCLUDED, excludeAtRoot: PRESERVED })
  const keep = new Set(files)
  const removed = existsSync(target) ? await removeStale(target, '', keep) : 0

  /* The vendor's own core method directories: written once, by syncSkillsInto below. */
  const coreSkillDirs = new Set(
    (await collectVendoredSkills(vendorPluginsDir, skillLang)).map((entry) => `skills/${entry.method}`),
  )

  let copied = 0
  for (const rel of files) {
    const parts = rel.split('/')
    if (parts[0] === 'skills' && coreSkillDirs.has(`${parts[0]}/${parts[1]}`)) continue
    const dest = join(target, ...parts)
    await mkdir(dirname(dest), { recursive: true })
    await cp(join(repoRoot, ...parts), dest)
    copied += 1
  }
  const skills = await syncSkillsInto({
    vendorPluginsDir,
    skillsDir: join(target, 'skills'),
    lang: skillLang,
  })
  console.log(`[sync-install] mirrored ${copied} files into ${target} (removed ${removed} stale entries, preserved: ${[...PRESERVED].join(', ')}, skills lang: ${skills.lang})`)
}

runIfMain(import.meta.url, main, { label: 'sync-install' })
