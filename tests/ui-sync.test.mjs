import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

/**
 * The vendor pipeline the sidecar's Web UI rides on: `sync-ui` inlines the standalone panel product
 * with its sha256 manifest (idempotent by construction), `sync-engine` carries the engine dist
 * **and** the shipped plugins folder the words layer answers from, and `sync-install` mirrors the
 * whole source tree into an installed plugin — new modules and vendor bytes in, runtime `data/`
 * preserved, stale entries gone.
 */

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const UI_VENDOR = join(REPO_ROOT, 'sidecars', 'superworker', 'vendor', 'superworker-ui')
const CORE_VENDOR = join(REPO_ROOT, 'sidecars', 'superworker', 'vendor', 'superworker-core')

function runScript(script, env, args = []) {
  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, [join(REPO_ROOT, 'scripts', script), ...args], {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('error', (error) => resolvePromise({ code: -1, stdout, stderr: String(error) }))
    child.on('close', (code) => resolvePromise({ code, stdout, stderr }))
  })
}

test('sync-ui lands the standalone product with a sha256 manifest, twice the same bytes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-sync-ui-'))
  const vendor = join(root, 'vendor', 'superworker-ui')
  try {
    const fixture = join(root, 'dist')
    await mkdir(fixture, { recursive: true })
    await writeFile(join(fixture, 'superworker-ui.js'), 'const SuperworkerUI = { mount() {} }\n', 'utf8')
    await writeFile(join(fixture, 'superworker-ui.css'), '.superworker-page { color: red }\n', 'utf8')

    const first = await runScript('sync-ui.mjs', { SW_UI_DIST_DIR: fixture, SW_UI_NO_BUILD: '1', SW_UI_VENDOR_DIR: vendor })
    assert.equal(first.code, 0, first.stderr)

    const manifest = JSON.parse(await readFile(join(vendor, 'manifest.json'), 'utf8'))
    assert.equal(manifest.name, 'superworker-ui')
    assert.deepEqual(manifest.files.map((file) => file.path), ['superworker-ui.css', 'superworker-ui.js'])
    const { createHash } = await import('node:crypto')
    for (const file of manifest.files) {
      const bytes = await readFile(join(vendor, file.path))
      assert.equal(file.bytes, bytes.length)
      assert.equal(file.sha256, createHash('sha256').update(bytes).digest('hex'))
      assert.equal(Object.keys(file).includes('timestamp'), false, 'no timestamp rides the manifest')
    }

    const second = await runScript('sync-ui.mjs', { SW_UI_DIST_DIR: fixture, SW_UI_NO_BUILD: '1', SW_UI_VENDOR_DIR: vendor })
    assert.equal(second.code, 0)
    const reread = await readFile(join(vendor, 'manifest.json'), 'utf8')
    const manifestAgain = JSON.parse(reread)
    assert.deepEqual(manifestAgain, manifest, 'same source bytes, same manifest')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, { timeout: 20000 })

test('the checked-in UI vendor matches the sibling checkout product, byte for byte', async (t) => {
  const sibling = resolve('c:/Users/inf_NAS/dsh-superworker/lib/standalone-ui')
  if (!existsSync(join(sibling, 'superworker-ui.js')) || !existsSync(join(UI_VENDOR, 'manifest.json'))) {
    t.skip(`the sibling product or the vendor manifest is not present`)
    return
  }
  const manifest = JSON.parse(await readFile(join(UI_VENDOR, 'manifest.json'), 'utf8'))
  const { createHash } = await import('node:crypto')
  for (const file of manifest.files) {
    const source = await readFile(join(sibling, file.path))
    const vendored = await readFile(join(UI_VENDOR, file.path))
    assert.deepEqual(vendored, source, `${file.path} is the product's own bytes`)
    assert.equal(file.sha256, createHash('sha256').update(source).digest('hex'), `${file.path} manifest hash matches`)
  }
})

test('the engine vendor carries the plugins folder the words layer answers from, with a matching manifest', async () => {
  const { createHash } = await import('node:crypto')
  const manifest = JSON.parse(await readFile(join(CORE_VENDOR, 'manifest.json'), 'utf8'))
  const paths = manifest.files.map((file) => file.path)
  assert.ok(paths.includes('dist/index.mjs'), 'the engine dist is vendored')
  assert.ok(paths.some((path) => path === 'plugins/instruction/impl.mjs'), 'the instruction plugin is vendored')
  assert.ok(paths.some((path) => path === 'plugins/spark/impl.mjs'), 'the spark plugin is vendored')
  assert.ok(paths.some((path) => path === 'plugins/issue/tools/storage.mjs'), 'the issue pool storage is vendored')
  for (const file of manifest.files) {
    const bytes = await readFile(join(CORE_VENDOR, file.path))
    assert.equal(file.bytes, bytes.length, `${file.path} size matches`)
    assert.equal(file.sha256, createHash('sha256').update(bytes).digest('hex'), `${file.path} hash matches`)
  }
})

test('sync-install mirrors the new UI modules and vendor into an install, preserving data and dropping stale entries', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-sync-install-'))
  const target = join(root, 'install')
  try {
    await mkdir(join(target, 'sidecars', 'superworker'), { recursive: true })
    await writeFile(join(target, 'plugin.json'), JSON.stringify({ name: 'antigravity-superworker', version: '0.0.1' }), 'utf8')
    await writeFile(join(target, 'sidecars', 'superworker', 'stale-remote.mjs'), '// an entry the source no longer has\n', 'utf8')
    await mkdir(join(target, 'data'), { recursive: true })
    await writeFile(join(target, 'data', 'projects.json'), '{"protocolVersion":"1","projects":[]}', 'utf8')

    const run = await runScript('sync-install.mjs', { AG_PLUGIN_INSTALL_DIR: target })
    assert.equal(run.code, 0, run.stderr)

    const sidecar = JSON.parse(await readFile(join(target, 'sidecars', 'superworker', 'sidecar.json'), 'utf8'))
    assert.equal(sidecar.has_web_ui, true, 'the native web UI is declared')
    assert.deepEqual(sidecar.ui_config.views.map((view) => view.path), ['/', '/full'])

    for (const rel of ['sidecars/superworker/ui-gateway.mjs', 'sidecars/superworker/shell.js', 'sidecars/superworker/vendor/superworker-ui/superworker-ui.js', 'sidecars/superworker/vendor/superworker-core/plugins/spark/impl.mjs', 'scripts/sync-ui.mjs']) {
      assert.equal(existsSync(join(target, ...rel.split('/'))), true, `${rel} mirrored`)
    }
    const mirroredJs = await readFile(join(target, 'sidecars', 'superworker', 'vendor', 'superworker-ui', 'superworker-ui.js'))
    const sourceJs = await readFile(join(REPO_ROOT, 'sidecars', 'superworker', 'vendor', 'superworker-ui', 'superworker-ui.js'))
    assert.deepEqual(mirroredJs, sourceJs, 'the vendored artifact mirrors byte for byte')
    assert.equal(JSON.parse(await readFile(join(target, 'plugin.json'), 'utf8')).name, 'antigravity-superworker')
    assert.equal(existsSync(join(target, 'sidecars', 'superworker', 'stale-remote.mjs')), false, 'a stale entry is removed')
    assert.equal(await readFile(join(target, 'data', 'projects.json'), 'utf8'), '{"protocolVersion":"1","projects":[]}', 'the runtime data directory is preserved')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, { timeout: 20000 })

test('resolveSkillLang and detectSystemLang follow CLI > SW_SKILL_LANG > system locale and reject unsupported languages', async () => {
  const { detectSystemLang, resolveSkillLang } = await import('../scripts/sync-skills.mjs')

  assert.equal(detectSystemLang({}, 'zh-CN'), 'zh')
  assert.equal(detectSystemLang({ LC_ALL: 'zh_TW.UTF-8' }, 'en-US'), 'zh')
  assert.equal(detectSystemLang({ LANG: 'en_US.UTF-8' }, 'zh-CN'), 'en')
  assert.equal(detectSystemLang({ LANG: 'C' }, 'zh-CN'), 'zh')
  assert.equal(detectSystemLang({}, 'en-US'), 'en')

  assert.equal(resolveSkillLang({ argv: ['--lang', 'zh'], env: { SW_SKILL_LANG: 'en' }, fallbackLocale: 'en-US' }), 'zh')
  assert.equal(resolveSkillLang({ argv: ['--lang=en'], env: { SW_SKILL_LANG: 'zh' }, fallbackLocale: 'zh-CN' }), 'en')
  assert.equal(resolveSkillLang({ argv: [], env: { SW_SKILL_LANG: 'zh' }, fallbackLocale: 'en-US' }), 'zh')
  assert.equal(resolveSkillLang({ argv: [], env: {}, fallbackLocale: 'zh-CN' }), 'zh')

  assert.throws(() => resolveSkillLang({ argv: ['--lang', 'fr'], env: {} }), /unsupported skill language/)
  assert.throws(() => resolveSkillLang({ argv: [], env: { SW_SKILL_LANG: 'jp' } }), /unsupported skill language/)
})

test('checked-in skills/ carries English vendored core skills alongside the three bridge skills', async () => {
  const skillsDir = join(REPO_ROOT, 'skills')
  const entries = (await readdir(skillsDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  assert.deepEqual(entries, [
    'sw-conduct',
    'sw-conduct-autonomous',
    'sw-conduct-dispatch-dsh',
    'sw-conduct-executor',
    'sw-instruct',
    'sw-issue-discuss',
    'sw-issue-repair',
    'sw-issue-scan',
    'sw-review',
    'sw-route',
    'sw-split',
    'sw-test-audit',
  ])

  const enRoute = await readFile(join(CORE_VENDOR, 'plugins', 'pipeline', 'skills', 'en', 'sw-route', 'SKILL.md'), 'utf8')
  assert.equal(await readFile(join(skillsDir, 'sw-route', 'SKILL.md'), 'utf8'), enRoute)
  assert.equal(existsSync(join(skillsDir, 'sw-conduct', 'docs', 'startup.md')), true, 'nested docs are synced')
  assert.equal(existsSync(join(skillsDir, 'sw-split', 'tools', 'slice.mjs')), true, 'nested tools are synced')
})

test('sync-install installs zh or en core skills via --lang / SW_SKILL_LANG and preserves bridge skills', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-sync-lang-'))
  const target = join(root, 'install')
  try {
    await mkdir(target, { recursive: true })
    await writeFile(join(target, 'plugin.json'), JSON.stringify({ name: 'antigravity-superworker', version: '0.0.1' }), 'utf8')

    const zhRun = await runScript('sync-install.mjs', { AG_PLUGIN_INSTALL_DIR: target }, ['--lang', 'zh'])
    assert.equal(zhRun.code, 0, zhRun.stderr)
    const zhRoute = await readFile(join(CORE_VENDOR, 'plugins', 'pipeline', 'skills', 'zh', 'sw-route', 'SKILL.md'), 'utf8')
    assert.equal(await readFile(join(target, 'skills', 'sw-route', 'SKILL.md'), 'utf8'), zhRoute)
    assert.equal(
      await readFile(join(target, 'skills', 'sw-conduct-autonomous', 'SKILL.md'), 'utf8'),
      await readFile(join(REPO_ROOT, 'skills', 'sw-conduct-autonomous', 'SKILL.md'), 'utf8'),
    )

    const envZhRun = await runScript('sync-install.mjs', { AG_PLUGIN_INSTALL_DIR: target, SW_SKILL_LANG: 'zh' })
    assert.equal(envZhRun.code, 0, envZhRun.stderr)
    assert.equal(await readFile(join(target, 'skills', 'sw-route', 'SKILL.md'), 'utf8'), zhRoute)

    const enRun = await runScript('sync-install.mjs', { AG_PLUGIN_INSTALL_DIR: target }, ['--lang', 'en'])
    assert.equal(enRun.code, 0, enRun.stderr)
    const enRoute = await readFile(join(CORE_VENDOR, 'plugins', 'pipeline', 'skills', 'en', 'sw-route', 'SKILL.md'), 'utf8')
    assert.equal(await readFile(join(target, 'skills', 'sw-route', 'SKILL.md'), 'utf8'), enRoute)

    const badRun = await runScript('sync-install.mjs', { AG_PLUGIN_INSTALL_DIR: target }, ['--lang', 'fr'])
    assert.notEqual(badRun.code, 0)
    assert.match(badRun.stderr, /unsupported skill language/)
    assert.equal(await readFile(join(target, 'skills', 'sw-route', 'SKILL.md'), 'utf8'), enRoute, 'failed run does not mutate target')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, { timeout: 20000 })
