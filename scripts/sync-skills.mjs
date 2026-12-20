/**
 * Sync the vendored `superworker-core` plugin skills into a plugin `skills/` directory in a
 * single chosen language (`en` or `zh`), while leaving hand-written bridge skills untouched.
 *
 *   node scripts/sync-skills.mjs [--lang en|zh] [--target <dir>]
 *
 * Resolution order for language:
 *   1. CLI `--lang <en|zh>` (or `--lang=<en|zh>`)
 *   2. Env `SW_SKILL_LANG`
 *   3. System locale (`LC_ALL`, `LC_MESSAGES`, `LANG`, or `Intl.DateTimeFormat().resolvedOptions().locale`)
 *      — any `zh*` locale resolves to `zh`, otherwise `en`.
 */
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runIfMain } from '../shared/cli.mjs'

export const SUPPORTED_LANGS = ['en', 'zh']

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function normalizeLocale(raw) {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : ''
}

export function detectSystemLang(
  env = process.env,
  fallbackLocale = Intl.DateTimeFormat().resolvedOptions().locale,
) {
  const candidates = [env?.LC_ALL, env?.LC_MESSAGES, env?.LANG, fallbackLocale]
  for (const candidate of candidates) {
    const normalized = normalizeLocale(candidate)
    if (!normalized || normalized === 'c' || normalized === 'posix') continue
    if (normalized.startsWith('zh')) return 'zh'
    return 'en'
  }
  return 'en'
}

export function parseLangArg(argv = []) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--lang') return argv[i + 1] ?? ''
    if (typeof arg === 'string' && arg.startsWith('--lang=')) return arg.slice('--lang='.length)
  }
  return undefined
}

function parseTargetArg(argv = []) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--target') return argv[i + 1] ?? ''
    if (typeof arg === 'string' && arg.startsWith('--target=')) return arg.slice('--target='.length)
  }
  return undefined
}

export function resolveSkillLang({ argv = [], env = process.env, fallbackLocale } = {}) {
  const cliLang = parseLangArg(argv)
  const envLang = env?.SW_SKILL_LANG
  const explicit = cliLang !== undefined ? cliLang : envLang

  if (explicit !== undefined && normalizeLocale(explicit) !== '') {
    const normalized = normalizeLocale(explicit)
    if (!SUPPORTED_LANGS.includes(normalized)) {
      throw new Error(`unsupported skill language: ${explicit} (expected ${SUPPORTED_LANGS.join(' or ')})`)
    }
    return normalized
  }

  return detectSystemLang(env, fallbackLocale)
}

function isSkillMethodDir(entry) {
  return entry.isDirectory() && !entry.name.startsWith('.') && !entry.name.startsWith('__')
}

export async function collectVendoredSkills(vendorPluginsDir, lang = 'en') {
  if (!existsSync(vendorPluginsDir)) {
    throw new Error(`vendored plugins directory not found: ${vendorPluginsDir}`)
  }
  const pluginEntries = await readdir(vendorPluginsDir, { withFileTypes: true })
  const byMethod = new Map()

  for (const pluginEntry of pluginEntries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!isSkillMethodDir(pluginEntry)) continue
    const skillsRoot = join(vendorPluginsDir, pluginEntry.name, 'skills')
    if (!existsSync(skillsRoot)) continue

    const langEntries = await readdir(skillsRoot, { withFileTypes: true })
    for (const langEntry of langEntries) {
      if (!isSkillMethodDir(langEntry)) continue
      const langDir = join(skillsRoot, langEntry.name)
      const methodEntries = await readdir(langDir, { withFileTypes: true })
      for (const methodEntry of methodEntries) {
        if (!isSkillMethodDir(methodEntry)) continue
        const methodDir = join(langDir, methodEntry.name)
        if (!existsSync(join(methodDir, 'SKILL.md'))) continue

        let list = byMethod.get(methodEntry.name)
        if (list === undefined) {
          list = []
          byMethod.set(methodEntry.name, list)
        }
        const conflict = list.find((item) => item.plugin !== pluginEntry.name)
        if (conflict !== undefined) {
          throw new Error(
            `skill ${methodEntry.name} is declared by multiple plugins: ${conflict.plugin} and ${pluginEntry.name}`,
          )
        }
        list.push({
          method: methodEntry.name,
          lang: langEntry.name,
          sourceDir: methodDir,
          plugin: pluginEntry.name,
        })
      }
    }
  }

  const chosen = []
  for (const method of [...byMethod.keys()].sort()) {
    const candidates = byMethod.get(method)
    const picked =
      candidates.find((c) => c.lang === lang) ??
      candidates.find((c) => c.lang === 'en') ??
      candidates[0]
    if (picked !== undefined) chosen.push(picked)
  }
  return chosen
}

const MARKDOWN_LINK_RE = /\[([^\]]+)\]\(([^)\s]+)\)/g

function toPosixPath(p) {
  return p.split(sep).join('/')
}

function isInsideDir(target, dir) {
  const rel = relative(dir, target)
  return rel === '' || (!rel.startsWith('..') && !rel.startsWith('/') && !/^[a-zA-Z]:/.test(rel))
}

async function listMarkdownFiles(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await listMarkdownFiles(full)))
    else if (entry.isFile() && entry.name.endsWith('.md')) out.push(full)
  }
  return out
}

function findOwningSkill(absTarget, entries) {
  for (const candidate of entries) {
    const sourceRoot = resolve(candidate.sourceDir)
    if (isInsideDir(absTarget, sourceRoot)) return candidate
  }
  return undefined
}

function sharedDestinationRel(vendorPluginsDir, absTarget) {
  const relFromPlugins = toPosixPath(relative(vendorPluginsDir, absTarget))
  const stripped = relFromPlugins.replace(/^[^/]+\/shared\/(?:en|zh)\//, '')
  if (stripped !== relFromPlugins) return `shared/${stripped}`
  const strippedPlain = relFromPlugins.replace(/^[^/]+\/shared\//, '')
  if (strippedPlain !== relFromPlugins) return `shared/${strippedPlain}`
  return `shared/${relFromPlugins}`
}

async function rewriteFlattenedSkillLinks({ vendorPluginsDir, entry, destDir, entries, skillsDir }) {
  const pluginsRoot = resolve(vendorPluginsDir)
  const sourceRoot = resolve(entry.sourceDir)
  const destRoot = resolve(destDir)
  const skillsRoot = resolve(skillsDir)
  const mdFiles = await listMarkdownFiles(destRoot)
  const copiedShared = new Set()

  for (const destMd of mdFiles) {
    const relMd = relative(destRoot, destMd)
    const sourceMd = join(sourceRoot, relMd)
    const text = await readFile(destMd, 'utf8')
    let changed = false
    const pendingCopies = []

    const rewritten = text.replace(MARKDOWN_LINK_RE, (fullMatch, label, rawHref) => {
      if (/^(?:https?:|mailto:|data:|#|\/)/i.test(rawHref)) return fullMatch
      const hashIdx = rawHref.indexOf('#')
      const rawPath = hashIdx === -1 ? rawHref : rawHref.slice(0, hashIdx)
      const anchor = hashIdx === -1 ? '' : rawHref.slice(hashIdx)
      if (!rawPath) return fullMatch

      const absSource = resolve(dirname(sourceMd), rawPath)
      if (isInsideDir(absSource, sourceRoot)) return fullMatch
      if (!isInsideDir(absSource, pluginsRoot) || !existsSync(absSource)) return fullMatch

      const owner = findOwningSkill(absSource, entries)
      let destTarget
      if (owner !== undefined) {
        const relInsideOwner = relative(resolve(owner.sourceDir), absSource)
        destTarget = join(skillsRoot, owner.method, relInsideOwner)
      } else {
        const sharedRel = sharedDestinationRel(pluginsRoot, absSource)
        destTarget = join(destRoot, ...sharedRel.split('/'))
        if (!copiedShared.has(destTarget)) {
          copiedShared.add(destTarget)
          pendingCopies.push({ from: absSource, to: destTarget })
        }
      }

      const newPath = toPosixPath(relative(dirname(destMd), destTarget))
      const newHref = `${newPath}${anchor}`
      if (newHref === rawHref) return fullMatch

      changed = true
      let newLabel = label
      if (label === rawHref) newLabel = newHref
      else if (label === `\`${rawHref}\``) newLabel = `\`${newHref}\``
      return `[${newLabel}](${newHref})`
    })

    for (const copy of pendingCopies) {
      await mkdir(dirname(copy.to), { recursive: true })
      await cp(copy.from, copy.to)
    }
    if (changed) await writeFile(destMd, rewritten, 'utf8')
  }
}

export async function syncSkillsInto({ vendorPluginsDir, skillsDir, lang = 'en' }) {
  const entries = await collectVendoredSkills(vendorPluginsDir, lang)
  await mkdir(skillsDir, { recursive: true })
  for (const entry of entries) {
    const destDir = join(skillsDir, entry.method)
    await rm(destDir, { recursive: true, force: true })
    await cp(entry.sourceDir, destDir, { recursive: true })
    await rewriteFlattenedSkillLinks({ vendorPluginsDir, entry, destDir, entries, skillsDir })
  }
  return {
    lang,
    synced: entries.map((entry) => ({ method: entry.method, lang: entry.lang })),
  }
}

async function main() {
  const argv = process.argv.slice(2)
  const lang = resolveSkillLang({ argv, env: process.env })
  const targetArg = parseTargetArg(argv)
  const skillsDir = targetArg ? resolve(targetArg) : join(repoRoot, 'skills')
  const vendorPluginsDir = join(repoRoot, 'sidecars', 'superworker', 'vendor', 'superworker-core', 'plugins')

  const result = await syncSkillsInto({ vendorPluginsDir, skillsDir, lang })
  console.log(`[sync-skills] synced ${result.synced.length} core skills (lang: ${result.lang}) -> ${skillsDir}`)
}

runIfMain(import.meta.url, main, { label: 'sync-skills' })
