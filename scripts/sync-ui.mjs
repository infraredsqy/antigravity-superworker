/**
 * Sync the standalone browser UI product built by the dsh-superworker checkout into this plugin's
 * sidecar vendor directory. Repeatable by construction: same source bytes, same vendor bytes — the
 * manifest carries sha256 hashes and file sizes, never timestamps.
 *
 *   node scripts/sync-ui.mjs
 *
 * Env:
 * - `SW_UI_DIST_DIR`     the built product directory
 *                        (default: the sibling checkout `../dsh-superworker/lib/standalone-ui`)
 * - `SW_UI_VENDOR_DIR`   the vendor target directory (default: this repo's
 *                        `sidecars/superworker/vendor/superworker-ui`; test override)
 * - `SW_UI_BUILD_CMD`    the build command to run first (default: `npm run bundle:standalone-ui`
 *                        in the dsh-superworker checkout)
 * - `SW_UI_NO_BUILD`     `1` skips the build step and syncs the bytes already on disk
 * - `SW_UI_REPO_DIR`     the dsh-superworker checkout the build runs in
 *                        (default: the sibling checkout)
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const uiRepoDir = resolve(process.env.SW_UI_REPO_DIR ?? join(repoRoot, '..', 'dsh-superworker'))
const distDir = resolve(process.env.SW_UI_DIST_DIR ?? join(uiRepoDir, 'lib', 'standalone-ui'))
const vendorRoot = resolve(process.env.SW_UI_VENDOR_DIR ?? join(repoRoot, 'sidecars', 'superworker', 'vendor', 'superworker-ui'))

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

async function buildUi() {
  const cmd = process.env.SW_UI_BUILD_CMD ?? 'npm run bundle:standalone-ui --silent'
  console.log(`[sync-ui] building ${uiRepoDir}: ${cmd}`)
  const run = await new Promise((resolvePromise) => {
    const child = spawn(cmd, {
      cwd: uiRepoDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      shell: true,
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
    throw new Error(`standalone UI build failed in ${uiRepoDir}`)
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
  if (process.env.SW_UI_NO_BUILD !== '1') await buildUi()

  await rm(vendorRoot, { recursive: true, force: true })
  await mkdir(vendorRoot, { recursive: true })
  const names = await listFiles(distDir)
  if (names.length === 0) throw new Error(`standalone UI product is empty: ${distDir}`)

  const manifest = { name: 'superworker-ui', source: 'dsh-superworker/lib/standalone-ui', files: [] }
  for (const rel of names) {
    const bytes = await readFile(join(distDir, rel))
    await writeFile(join(vendorRoot, rel), bytes)
    manifest.files.push({ path: rel, bytes: bytes.length, sha256: sha256(bytes) })
  }
  await writeFile(join(vendorRoot, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

  console.log(`[sync-ui] inlined standalone UI: ${manifest.files.length} files -> ${vendorRoot}`)
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(`[sync-ui] ${error.message}`)
    process.exit(1)
  },
)
