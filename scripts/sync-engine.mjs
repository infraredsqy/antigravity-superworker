/**
 * Rebuild the engine package (`superworker-core`) in the dsh-superworker checkout and inline its
 * `dist` plus its shipped `plugins` folder into this plugin's sidecar vendor directory. Repeatable
 * by construction: same source tree, same vendor bytes — the manifest carries sha256 hashes and
 * file sizes, never timestamps.
 *
 * The plugins folder rides with the dist because the engine's words layer answers the shipped
 * plugins' verbs (`instruction`, `spark`, …) only when it can scan their folder — the panel's
 * record writes go through those verbs, so a vendor without them refuses every write.
 *
 *   node scripts/sync-engine.mjs
 *
 * Env:
 * - `SW_CORE_DIR`        the engine package directory
 *                        (default: the sibling checkout `../dsh-superworker/packages/superworker-core`)
 * - `SW_CORE_BUILD_CMD`  the build command (default: `pnpm`, run with `run build`)
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runBuild } from '../shared/build.mjs'
import { runIfMain } from '../shared/cli.mjs'
import { listFilesRecursive, sha256 } from '../shared/fsutil.mjs'
import { syncSkillsInto } from './sync-skills.mjs'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const coreDir = resolve(process.env.SW_CORE_DIR ?? join(repoRoot, '..', 'dsh-superworker', 'packages', 'superworker-core'))
const vendorRoot = join(repoRoot, 'sidecars', 'superworker', 'vendor', 'superworker-core')

async function buildCore() {
  const cmd = process.env.SW_CORE_BUILD_CMD ?? 'pnpm'
  const args = process.env.SW_CORE_BUILD_ARGS ? process.env.SW_CORE_BUILD_ARGS.split(' ').filter(Boolean) : ['run', 'build']
  // pnpm ships as a .cmd on Windows, which only a shell can launch; the shared wrapper joins
  // command + args into one line there (quoting fragments with spaces, so an override command
  // path with spaces no longer shreds).
  const run = await runBuild({ label: 'sync-engine', cwd: coreDir, command: cmd, args, shell: process.platform === 'win32' })
  if (!run.ok) throw new Error(`engine build failed in ${coreDir}`)
}

async function main() {
  const pkg = JSON.parse(await readFile(join(coreDir, 'package.json'), 'utf8'))
  await buildCore()

  await rm(vendorRoot, { recursive: true, force: true })
  await mkdir(join(vendorRoot, 'dist'), { recursive: true })
  await cp(join(coreDir, 'dist'), join(vendorRoot, 'dist'), { recursive: true })
  await cp(join(coreDir, 'package.json'), join(vendorRoot, 'package.json'))
  await cp(join(coreDir, 'plugins'), join(vendorRoot, 'plugins'), { recursive: true })

  const manifest = { name: pkg.name, version: pkg.version, files: [] }
  for (const rel of await listFilesRecursive(join(vendorRoot, 'dist'))) {
    const bytes = await readFile(join(vendorRoot, 'dist', rel))
    manifest.files.push({ path: `dist/${rel}`, bytes: bytes.length, sha256: sha256(bytes) })
  }
  const pkgBytes = await readFile(join(vendorRoot, 'package.json'))
  manifest.files.push({ path: 'package.json', bytes: pkgBytes.length, sha256: sha256(pkgBytes) })
  for (const rel of await listFilesRecursive(join(vendorRoot, 'plugins'))) {
    const bytes = await readFile(join(vendorRoot, 'plugins', rel))
    manifest.files.push({ path: `plugins/${rel}`, bytes: bytes.length, sha256: sha256(bytes) })
  }
  await writeFile(join(vendorRoot, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

  const skills = await syncSkillsInto({
    vendorPluginsDir: join(vendorRoot, 'plugins'),
    skillsDir: join(repoRoot, 'skills'),
    lang: 'en',
  })

  console.log(`[sync-engine] inlined superworker-core ${pkg.version}: ${manifest.files.length} files -> ${vendorRoot} (synced ${skills.synced.length} en skills)`)
}

runIfMain(import.meta.url, main, { label: 'sync-engine' })
