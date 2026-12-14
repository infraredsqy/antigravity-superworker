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
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { syncSkillsInto } from './sync-skills.mjs'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const coreDir = resolve(process.env.SW_CORE_DIR ?? join(repoRoot, '..', 'dsh-superworker', 'packages', 'superworker-core'))
const vendorRoot = join(repoRoot, 'sidecars', 'superworker', 'vendor', 'superworker-core')

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

async function buildCore() {
  const cmd = process.env.SW_CORE_BUILD_CMD ?? 'pnpm'
  const args = process.env.SW_CORE_BUILD_ARGS ? process.env.SW_CORE_BUILD_ARGS.split(' ').filter(Boolean) : ['run', 'build']
  console.log(`[sync-engine] building ${coreDir}: ${cmd} ${args.join(' ')}`)
  const run = await new Promise((resolvePromise) => {
    // pnpm ships as a .cmd on Windows, which only a shell can launch; a single command string
    // keeps that launch without the args-array + shell deprecation warning.
    const command = process.platform === 'win32' ? [cmd, ...args].join(' ') : cmd
    const child = spawn(command, process.platform === 'win32' ? [] : args, {
      cwd: coreDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      shell: process.platform === 'win32',
    })
    let out = ''
    let err = ''
    child.stdout.on('data', (chunk) => {
      out += chunk
    })
    child.stderr.on('data', (chunk) => {
      err += chunk
    })
    child.on('error', (error) => resolvePromise({ ok: false, out, err: String(error) }))
    child.on('close', (code) => resolvePromise({ ok: code === 0, out, err }))
  })
  if (!run.ok) {
    console.error(run.err.length > 2000 ? run.err.slice(-2000) : run.err)
    throw new Error(`engine build failed in ${coreDir}`)
  }
}

async function listFiles(dir, prefix = '') {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) files.push(...(await listFiles(join(dir, entry.name), rel)))
    else files.push(rel)
  }
  return files.sort()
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
  for (const rel of await listFiles(join(vendorRoot, 'dist'))) {
    const bytes = await readFile(join(vendorRoot, 'dist', rel))
    manifest.files.push({ path: `dist/${rel}`, bytes: bytes.length, sha256: sha256(bytes) })
  }
  const pkgBytes = await readFile(join(vendorRoot, 'package.json'))
  manifest.files.push({ path: 'package.json', bytes: pkgBytes.length, sha256: sha256(pkgBytes) })
  for (const rel of await listFiles(join(vendorRoot, 'plugins'))) {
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

main().then(
  () => process.exit(0),
  (error) => {
    console.error(`[sync-engine] ${error.message}`)
    process.exit(1)
  },
)
