import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SidecarRegistry } from '../sidecars/superworker/registry.mjs'
import { createConductor } from '../sidecars/superworker/conductor.mjs'
import { startFakeCodexDoor } from './helpers/fake-codex-door.mjs'
import { createWordsFace } from '../sidecars/superworker/ui-words.mjs'
import { aliveIdsOfLsConversations, createUiGateway, readRequireExplicitModelPrefSync, serveUi } from '../sidecars/superworker/ui-gateway.mjs'
import { THEME_STYLESHEET } from '../sidecars/superworker/ui-theme.mjs'
import { announceFixtureSkip, loadFixtureValidator } from './helpers/cross-harness-fixtures.mjs'
import { fakeExecutor as sharedFakeExecutor, fakeExecutorSource } from './helpers/fake-executor.mjs'
import { MAIN_SCRIPT, startSidecar } from './helpers/sidecar-harness.mjs'
import { workspaceOf } from './helpers/workspace.mjs'

/**
 * The native Web UI's one protocol face: the two entry pages and the static half (the vendored
 * standalone panel, the theme bridge, the browser shell), the JSON API (frame, version, workspaces,
 * preferences, and the fixed record-write doors), and both startup roads — the zero-dependency
 * loopback server and the `sidecar_sdk` fallback a plain Node environment takes.
 */

const VENDOR_ROOT = fileURLToPath(new URL('../sidecars/superworker/vendor/superworker-core', import.meta.url))
const UI_VENDOR = fileURLToPath(new URL('../sidecars/superworker/vendor/superworker-ui', import.meta.url))

const fixtures = await loadFixtureValidator()
const validate = fixtures?.validate ?? null
const schemaOf = fixtures?.schemaOf ?? null
// The schema contracts ride the fixture bundle; with the directory absent they say so out loud.
announceFixtureSkip()

/** A scripted executor standing in for `agentapi`, handed straight to the doors: stop refused. */
const fakeExecutor = () => sharedFakeExecutor({ stopSupported: false })

async function gatewayWithConductor(t, { root, executor, registry }) {
  const options = { vendorRoot: VENDOR_ROOT, dataDir: join(root, 'data'), homeDir: join(root, 'home'), registry, executor }
  const conduct = await createConductor({ ...options, env: {} })
  t.after(() => conduct.dispose())
  return createUiGateway({ ...options, conduct })
}

/** One gateway.handle call with the answer parsed — the `{ status, body }` shape every API case reads. */
const callGateway = (gateway, method, path, bodyText = '', search = new URLSearchParams()) =>
  gateway.handle(method, path, search, bodyText, undefined).then((answer) => ({ status: answer.status, body: JSON.parse(answer.body) }))

function httpGet(port, path, headers = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    http.get({ host: '127.0.0.1', port, path, agent: false, headers }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => resolvePromise({ status: res.statusCode, headers: res.headers, body }))
    }).on('error', rejectPromise)
  })
}

test('the entry pages, the static half, and the theme bridge cover every token the panel consumes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-page-'))
  const executor = fakeExecutor()
  const gateway = createUiGateway({ vendorRoot: VENDOR_ROOT, dataDir: join(root, 'data'), registry: null, executor })
  try {
    for (const path of ['/', '/full']) {
      const page = await gateway.handle('GET', path, new URLSearchParams(), '', undefined)
      assert.equal(page.status, 200)
      assert.match(page.contentType, /text\/html/)
      assert.match(page.body, /<script src="\/preload\.js"><\/script>/, `${path} loads the host preload`)
      assert.match(page.body, /<link rel="stylesheet" href="\/theme\.css">/, `${path} loads the theme bridge`)
      assert.match(page.body, /<link rel="stylesheet" href="\/app\.css">/, `${path} loads the panel stylesheet`)
      assert.match(page.body, /id="superworker-root"/, `${path} holds the mount point`)
      // The canvas color lives only in the theme bridge (`/theme.css`): the page carries no inline
      // style of its own, so the fallback colors cannot fork between document and stylesheet.
      assert.doesNotMatch(page.body, /<style>/, `${path} carries no inline style block`)
      assert.doesNotMatch(page.body, / style=/, `${path} carries no inline style attribute`)
      assert.match(page.body, /<script src="\/theme-polarity\.js"><\/script>/, `${path} loads the theme polarity half before the shell`)
    }

    const theme = await gateway.handle('GET', '/theme.css', new URLSearchParams(), '', undefined)
    assert.equal(theme.status, 200)
    assert.match(theme.contentType, /text\/css/)
    assert.equal(theme.body, THEME_STYLESHEET, 'the theme bridge is the module one spelling of the bridge')
    assert.match(theme.body, /--dsw-alias-bg-base:\s*var\(--background,/, 'the canvas maps the host background')
    assert.match(theme.body, /--dsw-alias-label-primary:\s*var\(--foreground,/, 'the reading ink maps the host foreground')

    const themePolarity = await gateway.handle('GET', '/theme-polarity.js', new URLSearchParams(), '', undefined)
    assert.equal(themePolarity.status, 200)
    assert.match(themePolarity.contentType, /javascript/)
    assert.match(themePolarity.body.toString('utf8'), /data-ds-dark-theme/, 'the polarity half is the module one spelling of the bridge')

    // Every `--dsw-*`/`--ds-*` token the vendored panel consumes is defined by the bridge — the
    // invariant that keeps the page from coming up unstyled while the host hands its palette over.
    const panelCss = await readFile(join(UI_VENDOR, 'superworker-ui.css'), 'utf8')
    const consumed = new Set([...panelCss.matchAll(/var\((--[a-zA-Z0-9-]+)/g)].map((match) => match[1]).filter((token) => token.startsWith('--ds')))
    assert.ok(consumed.size > 20, `the panel consumes a real token ladder (${consumed.size} tokens read)`)
    const defined = new Set([...THEME_STYLESHEET.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((match) => match[1]))
    const missing = [...consumed].filter((token) => !defined.has(token))
    assert.deepEqual(missing, [], 'the theme bridge defines every consumed token')

    const shell = await gateway.handle('GET', '/shell.js', new URLSearchParams(), '', undefined)
    assert.equal(shell.status, 200)
    const shellText = shell.body.toString('utf8')
    assert.match(shellText, /mountSuperworkerPanel/, 'the shell mounts the panel from the artifact')
    assert.match(shellText, /sessionWindowsSource/, 'the shell wires the on-demand transcript windows face')
    assert.match(shellText, /\/api\/ui\/events/, 'the shell polls the transcript events endpoint')

    const preload = await gateway.handle('GET', '/preload.js', new URLSearchParams(), '', undefined)
    assert.equal(preload.status, 200)
    assert.match(preload.contentType, /javascript/)

    // The vendored panel travels whole, ETagged; a matching If-None-Match is a 304, not a re-download.
    const appJs = await gateway.handle('GET', '/app.js', new URLSearchParams(), '', undefined)
    assert.equal(appJs.status, 200)
    const artifact = await readFile(join(UI_VENDOR, 'superworker-ui.js'))
    assert.equal(Buffer.byteLength(appJs.body), artifact.length, 'the artifact travels byte for byte')
    assert.ok(appJs.headers.ETag, 'the artifact carries an ETag')
    const notModified = await gateway.handle('GET', '/app.js', new URLSearchParams(), '', { 'if-none-match': appJs.headers.ETag })
    assert.equal(notModified.status, 304)

    const unknown = await gateway.handle('GET', '/api/ui/nope', new URLSearchParams(), '', undefined)
    assert.equal(unknown.status, 404)
    const wrongMethod = await gateway.handle('POST', '/', new URLSearchParams(), '{}', undefined)
    assert.equal(wrongMethod.status, 405)
    const noRoot = await gateway.handle('GET', '/api/ui/frame', new URLSearchParams(), '', undefined)
    assert.equal(noRoot.status, 400)
    // A seat with no root at all reads the uninitialized empty frame — never a refusal, never a read off
    // the server's own working directory.
    const emptyRoot = await gateway.handle('GET', '/api/ui/frame', new URLSearchParams({ root: '' }), '', undefined)
    assert.equal(JSON.parse(emptyRoot.body).ok, true)
    assert.equal(JSON.parse(emptyRoot.body).version, 'empty')
    assert.equal(JSON.parse(emptyRoot.body).frame.reading.state, 'uninitialized')
    // The five sources judged by name, never by the record reader's key insertion order.
    assert.deepEqual(JSON.parse(emptyRoot.body).frame.reading.sources, {
      nodes: 'missing',
      cycles: 'missing',
      instructions: 'missing',
      issues: 'missing',
      sparks: 'missing',
    })
    assert.deepEqual(JSON.parse(emptyRoot.body).frame.sessions.relayFaults, {})
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the API face reads frames and workspaces, keeps preferences, and writes records through the doors', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-api-'))
  const executor = fakeExecutor()
  const dataDir = join(root, 'data')
  const registry = new SidecarRegistry(dataDir)
  await registry.load()
  const gateway = await gatewayWithConductor(t, { root, executor, registry })
  const call = callGateway.bind(null, gateway)
  try {
    const { project, engine } = await workspaceOf(root, 'live')
    const node = await engine.ledger.dag.add({ title: 'panel probe' })
    await engine.ledger.cycles.start({ id: 'demo', title: 'Demo', nodes: [node.id] })

    // The frame: five records plus the session side, with the fingerprint riding along.
    const frame = await call('GET', '/api/ui/frame', '', new URLSearchParams({ root: project }))
    assert.equal(frame.status, 200)
    assert.equal(frame.body.ok, true)
    assert.equal(frame.body.frame.reading.state, 'records')
    assert.equal(frame.body.frame.reading.sources.nodes, 'read')
    assert.equal(frame.body.frame.reading.nodes[node.id].title, 'panel probe')
    assert.ok(typeof frame.body.version === 'string' && frame.body.version.length > 0)
    const version = await call('GET', '/api/ui/version', '', new URLSearchParams({ root: project }))
    assert.equal(version.body.version, frame.body.version, 'the fingerprint is the same number on both doors')
    if (validate) {
      assert.deepEqual(validate(await schemaOf('node-record'), frame.body.frame.reading.nodes[node.id]), [])
    }

    // Preferences: machine-local, revisioned, persisted past this gateway instance.
    const prefsWrite = await call('POST', '/api/ui/prefs', JSON.stringify({ field: 'inboundDoor', value: false }))
    assert.equal(prefsWrite.body.ok, true)
    assert.equal(prefsWrite.body.doc.inboundDoor, false)
    assert.equal(prefsWrite.body.revision, 1)
    const prefsRead = await call('GET', '/api/ui/prefs')
    assert.equal(prefsRead.body.doc.inboundDoor, false)
    const again = createUiGateway({ vendorRoot: VENDOR_ROOT, dataDir, registry, executor })
    const persisted = await again.handle('GET', '/api/ui/prefs', new URLSearchParams(), '', undefined).then((answer) => JSON.parse(answer.body))
    assert.equal(persisted.doc.inboundDoor, false, 'the document lives in the data directory')

    // The write doors: instruction, spark, config — each reflected in the next frame.
    const instruction = await call('POST', '/api/ui/instruction', JSON.stringify({ root: project, action: 'add', text: 'hold the line', scope: 'global' }))
    assert.equal(instruction.body.ok, true)
    const badScope = await call('POST', '/api/ui/instruction', JSON.stringify({ root: project, action: 'add', text: 'x', scope: 'nope' }))
    assert.equal(badScope.body.ok, false)
    assert.equal(badScope.body.code, 'scope-unknown')
    const spark = await call('POST', '/api/ui/spark', JSON.stringify({ root: project, action: 'add', title: 'a parked idea' }))
    assert.equal(spark.body.ok, true)
    const config = await call('POST', '/api/ui/config', JSON.stringify({ root: project, layer: 'project', action: 'set', key: 'max_agents', value: '4' }))
    assert.equal(config.body.ok, true)
    const configRead = await call('GET', '/api/ui/config', '', new URLSearchParams({ root: project, layer: 'project' }))
    assert.equal(configRead.body.config.entries.max_agents.value, '4')
    const globalRead = await call('GET', '/api/ui/config', '', new URLSearchParams({ root: project, layer: 'global' }))
    assert.equal(globalRead.body.config.ok, true)

    const after = await call('GET', '/api/ui/frame', '', new URLSearchParams({ root: project }))
    assert.equal(after.body.frame.reading.instructions.length, 1)
    assert.equal(Object.keys(after.body.frame.reading.sparks).length, 1)
    assert.notEqual(after.body.version, frame.body.version, 'the writes moved the fingerprint')

    const sparkId = Object.keys(after.body.frame.reading.sparks)[0]
    const sparkDone = await call('POST', '/api/ui/spark', JSON.stringify({ root: project, action: 'done', id: sparkId }))
    assert.equal(sparkDone.body.ok, true)
    const afterDone = await call('GET', '/api/ui/frame', '', new URLSearchParams({ root: project }))
    assert.equal(afterDone.body.frame.reading.sparks[sparkId].status, 'done')

    // The consult doors: first words verbatim, session tracked in the registry.
    const route = await call('POST', '/api/ui/open', JSON.stringify({ root: project, kind: 'route' }))
    assert.equal(route.body.ok, true)
    assert.equal(route.body.session, 'fake-1')
    const conduct = await call('POST', '/api/ui/open', JSON.stringify({ root: project, kind: 'conduct' }))
    assert.equal(conduct.body.session, 'fake-2')
    assert.equal(executor.created[0].prompt, '/sw-route')
    assert.equal(executor.created[1].prompt, '/sw-conduct')
    assert.deepEqual(executor.created.map((entry) => entry.project), [project, project])
    const badKind = await call('POST', '/api/ui/open', JSON.stringify({ root: project, kind: 'teleport' }))
    assert.equal(badKind.body.ok, false)
    assert.equal(badKind.body.code, 'arg-not-allowed')

    // The node door: the engine lands the claim and the note, the session joins the registry.
    const opened = await call('POST', '/api/ui/open', JSON.stringify({ root: project, kind: 'node', cycle: 'demo', node: node.id }))
    assert.equal(opened.body.ok, true, `the node session opens: ${opened.body.detail ?? ''}`)
    const dispatched = await call('GET', '/api/ui/frame', '', new URLSearchParams({ root: project }))
    assert.equal(dispatched.body.frame.sessions.claims[node.id], 'demo', 'the dispatch claim is on disk')
    assert.match(dispatched.body.frame.sessions.notes[`${node.id}.json`], /fake-3/, 'the run note names the session')
    assert.match(dispatched.body.frame.sessions.notes[`${node.id}.json`], /"host":\s*"antigravity"/, 'the run note records the antigravity host')
    assert.equal(executor.created[2].model, undefined, 'no model route is invented')

    // The workspaces list: registered projects with their sessions, merged-list shape.
    const workspaces = await call('GET', '/api/ui/workspaces')
    assert.equal(workspaces.body.ok, true)
    const item = workspaces.body.items.find((entry) => entry.path === project)
    assert.ok(item, 'the workspace with a record tree is listed')
    assert.deepEqual([...item.sessionIds].sort(), ['fake-1', 'fake-2', 'fake-3'])
    assert.ok(item.title.length > 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the zero-dependency loopback server answers the page over a real socket, and both startup roads boot', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-sock-'))
  const executor = fakeExecutor()
  const gateway = createUiGateway({ vendorRoot: VENDOR_ROOT, dataDir: join(root, 'data'), registry: null, executor })
  const ui = await serveUi(gateway, { host: '127.0.0.1', port: 0 })
  try {
    const page = await httpGet(ui.port, '/')
    assert.equal(page.status, 200)
    assert.match(page.body, /superworker-root/)
    const health = await httpGet(ui.port, '/api/ui/health')
    assert.equal(JSON.parse(health.body).ok, true)
  } finally {
    await ui.close()
    await rm(root, { recursive: true, force: true })
  }
})

/** A scripted executor for the child process, handed in through `SW_SIDECAR_EXECUTOR_SCRIPT`. */
const FAKE_EXECUTOR_SCRIPT = fakeExecutorSource({ fixedSessionId: 'fake-child', stopSupported: false })

test('a plain Node child boots the control plane and the UI on the loopback road, and the SDK-less sidecar env falls back', { timeout: 20000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-child-'))
  const executorScript = join(root, 'executor-fake.mjs')
  await writeFile(executorScript, FAKE_EXECUTOR_SCRIPT, 'utf8')
  const sidecar = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: join(root, 'runtime', 'sidecar-discovery.json'),
    SW_SIDECAR_DATA_DIR: join(root, 'data'),
    SW_SIDECAR_EXECUTOR_SCRIPT: executorScript,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DOORS_DIR: join(root, 'doors'),
  })
  try {
    const ready = await sidecar.waitFor('ready', 5000)
    const uiReady = await sidecar.waitFor('ui-ready', 5000)
    assert.ok(ready, 'the control plane ready line is intact')
    assert.ok(uiReady, 'the UI announces its own road')
    assert.ok(Number.isInteger(uiReady.port) && uiReady.port > 0)

    // The UI page is served without a token (the webview loads it bare); the control plane keeps
    // its bearer gate — the two roads stay two.
    const page = await httpGet(uiReady.port, '/full')
    assert.equal(page.status, 200)
    assert.match(page.body, /superworker-root/)
    const frame = await httpGet(uiReady.port, `/api/ui/frame?root=${encodeURIComponent(join(root, 'nowhere'))}`)
    assert.equal(JSON.parse(frame.body).ok, true)
    const denied = await httpGet(ready.port, '/health')
    assert.equal(denied.status, 401)

    sidecar.child.stdin.end()
    const code = await sidecar.exitedPromise
    assert.equal(code, 0, 'the child exits cleanly with stdin closed')
    assert.equal(existsSync(join(root, 'runtime', 'sidecar-discovery.json')), false)
  } finally {
    if (!sidecar.exited()) sidecar.child.kill()
    await rm(root, { recursive: true, force: true })
  }

  // The sidecar env without `sidecar_sdk` on the module path: the zero-dependency fallback starts,
  // states the fallback on its own stream, and serves the same page.
  const fallbackRoot = await mkdtemp(join(tmpdir(), 'ag-sw-ui-fallback-'))
  const fallbackExecutor = join(fallbackRoot, 'executor-fake.mjs')
  await writeFile(fallbackExecutor, FAKE_EXECUTOR_SCRIPT, 'utf8')
  const fallback = startSidecar({
    SW_SIDECAR_DISCOVERY_FILE: join(fallbackRoot, 'runtime', 'sidecar-discovery.json'),
    SW_SIDECAR_DATA_DIR: join(fallbackRoot, 'data'),
    SW_SIDECAR_EXECUTOR_SCRIPT: fallbackExecutor,
    SW_SIDECAR_STDIN_SHUTDOWN: '1',
    SW_DOORS_DIR: join(fallbackRoot, 'doors'),
    ANTIGRAVITY_SIDECAR_WEB_PORT: '0',
  })
  try {
    const seen = await fallback.waitFor('ui-ready', 5000)
    assert.ok(seen, 'the fallback road announces itself')
    assert.match(fallback.stderr(), /sidecar_sdk unavailable/, 'the fallback is stated, not silent')
    const page = await httpGet(seen.port, '/')
    assert.equal(page.status, 200)
    fallback.child.stdin.end()
    const code = await fallback.exitedPromise
    assert.equal(code, 0)
  } finally {
    if (!fallback.exited()) fallback.child.kill()
    await rm(fallbackRoot, { recursive: true, force: true })
  }
})

test('global config/preset endpoints accept empty root and workspaces discovers all AG projects', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-ag-projects-'))
  const homeDir = join(root, 'home')
  const dataDir = join(root, 'data')
  const projectsDir = join(homeDir, '.gemini', 'config', 'projects')
  await mkdir(projectsDir, { recursive: true })

  const regProjectPath = join(root, 'ws-alpha')
  const gitProjectPath = join(root, 'ws-beta')
  const plainProjectPath = join(root, 'ws-gamma')
  await Promise.all([
    mkdir(regProjectPath, { recursive: true }),
    mkdir(gitProjectPath, { recursive: true }),
    mkdir(plainProjectPath, { recursive: true }),
  ])

  const registry = new SidecarRegistry(dataDir)
  await registry.load()
  registry.registerProject(regProjectPath)
  registry.putSession({
    id: 'ag-sess-1',
    host: 'antigravity',
    project: regProjectPath,
    state: 'running',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  })

  // Sidecar pseudo-project should be skipped; gitFolder + folderUri projects should be discovered and merged.
  await writeFile(join(projectsDir, 'sidecar.json'), JSON.stringify({
    id: 'sidecar-1',
    name: 'antigravity-superworker/superworker',
    projectResources: {},
    sidecar: { sidecarId: 'antigravity-superworker/superworker' },
  }), 'utf8')
  await writeFile(join(projectsDir, 'alpha.json'), JSON.stringify({
    id: 'alpha',
    name: 'Alpha Workspace',
    projectResources: {
      resources: [{ gitFolder: { folderUri: pathToFileURL(regProjectPath).href, defaultBranch: 'main' } }],
    },
  }), 'utf8')
  await writeFile(join(projectsDir, 'beta.json'), JSON.stringify({
    id: 'beta',
    name: 'Beta Repo',
    projectResources: {
      resources: [{ gitFolder: { folderUri: pathToFileURL(gitProjectPath).href, defaultBranch: 'main' } }],
    },
  }), 'utf8')
  await writeFile(join(projectsDir, 'gamma.json'), JSON.stringify({
    id: 'gamma',
    name: 'Gamma Folder',
    projectResources: {
      resources: [{ folderUri: pathToFileURL(plainProjectPath).href }],
    },
  }), 'utf8')
  await writeFile(join(projectsDir, 'broken.json'), '{not json', 'utf8')

  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir,
    registry,
    executor: fakeExecutor(),
    homeDir,
  })
  const call = callGateway.bind(null, gateway)

  try {
    const ws = await call('GET', '/api/ui/workspaces')
    assert.equal(ws.status, 200)
    assert.equal(ws.body.ok, true)
    assert.equal(ws.body.items.length, 3, 'sidecar pseudo-project is skipped and duplicate is merged')
    const alpha = ws.body.items.find((item) => item.title === 'Alpha Workspace')
    assert.ok(alpha, 'registered project adopts AG display name')
    assert.deepEqual(alpha.sessionIds, ['ag-sess-1'], 'existing sessionIds are preserved on merge')
    assert.ok(ws.body.items.some((item) => item.title === 'Beta Repo' && item.path === gitProjectPath))
    assert.ok(ws.body.items.some((item) => item.title === 'Gamma Folder' && item.path === plainProjectPath))

    const globalRead = await call('GET', '/api/ui/config', '', new URLSearchParams({ root: '', layer: 'global' }))
    assert.equal(globalRead.status, 200)
    assert.equal(globalRead.body.ok, true)
    assert.equal(globalRead.body.config.ok, true)

    const applyCode = await call('POST', '/api/ui/preset', JSON.stringify({ root: '', layer: 'global', action: 'apply', preset: 'code' }))
    assert.equal(applyCode.status, 200)
    assert.equal(applyCode.body.ok, true)

    const setGlobal = await call('POST', '/api/ui/config', JSON.stringify({ root: '', layer: 'global', action: 'set', key: 'max_agents', value: '5' }))
    assert.equal(setGlobal.status, 200)
    assert.equal(setGlobal.body.ok, true)

    const reread = await call('GET', '/api/ui/config', '', new URLSearchParams({ root: '', layer: 'global' }))
    assert.equal(reread.body.config.presetMode, 'code')
    assert.equal(reread.body.config.entries.max_agents.value, '5')

    // Project-layer writes still reject empty root.
    const badProjectPreset = await call('POST', '/api/ui/preset', JSON.stringify({ root: '', layer: 'project', action: 'backfill', preset: 'code' }))
    assert.equal(badProjectPreset.status, 400)
    const badProjectConfig = await call('POST', '/api/ui/config', JSON.stringify({ root: '', layer: 'project', action: 'set', key: 'max_agents', value: '5' }))
    assert.equal(badProjectConfig.status, 400)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('readRequireExplicitModelPrefSync defaults to true, reflects /api/ui/prefs writes, and falls back to true on bad values', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-req-model-'))
  const dataDir = join(root, 'data')
  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir,
    registry: null,
    executor: fakeExecutor(),
  })
  const call = callGateway.bind(null, gateway)

  try {
    assert.equal(readRequireExplicitModelPrefSync(dataDir), true)

    const off = await call('POST', '/api/ui/prefs', JSON.stringify({ field: 'requireExplicitModel', value: false }))
    assert.equal(off.status, 200)
    assert.equal(off.body.ok, true)
    assert.equal(off.body.doc.requireExplicitModel, false)
    assert.equal(readRequireExplicitModelPrefSync(dataDir), false)

    const on = await call('POST', '/api/ui/prefs', JSON.stringify({ field: 'requireExplicitModel', value: true }))
    assert.equal(on.status, 200)
    assert.equal(on.body.doc.requireExplicitModel, true)
    assert.equal(readRequireExplicitModelPrefSync(dataDir), true)

    for (const bad of ['true', 1, null]) {
      await writeFile(join(dataDir, 'ui-prefs.json'), JSON.stringify({ revision: 9, fields: { requireExplicitModel: bad } }), 'utf8')
      assert.equal(readRequireExplicitModelPrefSync(dataDir), true, `non-boolean ${JSON.stringify(bad)} falls back to true`)
    }
    await writeFile(join(dataDir, 'ui-prefs.json'), '{not json', 'utf8')
    assert.equal(readRequireExplicitModelPrefSync(dataDir), true, 'corrupt ui-prefs.json falls back to true')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('GET /api/ui/sessions merges LS conversations and registry sessions into OverviewSnapshot shape', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-sessions-'))
  const dataDir = join(root, 'data')
  const registry = new SidecarRegistry(dataDir)
  registry.putSession({
    id: 'conv-ls-and-reg',
    project: root,
    state: 'running',
    createdAt: '2026-12-15T10:00:00Z',
    updatedAt: '2026-12-15T10:05:00Z',
    lastPrompt: '/sw-conduct node-1 [pipeline]\nsecond line',
  })
  registry.putSession({
    id: 'conv-reg-only',
    project: root,
    state: 'idle',
    createdAt: '2026-12-15T09:00:00Z',
    updatedAt: '2026-12-15T09:30:00Z',
    lastPrompt: 'fix bug',
  })

  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir,
    registry,
    executor: fakeExecutor(),
    listConversations: async () => [
      {
        id: 'conv-ls-and-reg',
        title: 'LS Title',
        state: { runState: 'RUN_STATE_IDLE' },
        updatedAt: '2026-12-15T10:06:00Z',
      },
      {
        id: 'conv-ls-only',
        title: 'Live LS Task',
        state: { runState: 'RUN_STATE_RUNNING' },
        updatedAt: '2026-12-15T10:07:00Z',
      },
      {
        id: 'conv-ls-native',
        annotations: { title: 'Native LS Title' },
        metadata: { createTime: '2026-12-15T10:00:00Z' },
        state: { runState: 'RUN_STATE_RUNNING', updateTime: '2026-12-15T10:08:00Z' },
      },
      {
        id: 'conv-ls-created-only',
        annotations: { title: 'Created Only Title' },
        metadata: { createTime: '2026-12-15T10:09:00Z' },
        state: { runState: 'RUN_STATE_IDLE' },
      },
    ],
  })

  try {
    const res = await gateway.handle('GET', '/api/ui/sessions', new URLSearchParams(), '', undefined)
    assert.equal(res.status, 200)
    const body = JSON.parse(res.body)
    assert.equal(body.ok, true)
    assert.deepEqual(body.sessions.ids, ['conv-ls-and-reg', 'conv-ls-only', 'conv-ls-native', 'conv-ls-created-only', 'conv-reg-only'])
    assert.deepEqual(body.sessions.byId['conv-ls-and-reg'], {
      id: 'conv-ls-and-reg',
      running: false,
      displayTitle: 'LS Title',
      updatedAt: '2026-12-15T10:06:00Z',
    })
    assert.deepEqual(body.sessions.byId['conv-ls-only'], {
      id: 'conv-ls-only',
      running: true,
      displayTitle: 'Live LS Task',
      updatedAt: '2026-12-15T10:07:00Z',
    })
    assert.deepEqual(body.sessions.byId['conv-ls-native'], {
      id: 'conv-ls-native',
      running: true,
      displayTitle: 'Native LS Title',
      updatedAt: '2026-12-15T10:08:00Z',
    })
    assert.deepEqual(body.sessions.byId['conv-ls-created-only'], {
      id: 'conv-ls-created-only',
      running: false,
      displayTitle: 'Created Only Title',
      updatedAt: '2026-12-15T10:09:00Z',
    })
    assert.deepEqual(body.sessions.byId['conv-reg-only'], {
      id: 'conv-reg-only',
      running: false,
      displayTitle: 'fix bug',
      updatedAt: '2026-12-15T09:30:00Z',
    })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('GET /api/ui/events serves transcript events and rejects missing session id', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-events-'))
  const seen = []
  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir: join(root, 'data'),
    registry: null,
    executor: fakeExecutor(),
    readEvents: async (id) => {
      seen.push(id)
      return [{ type: 'user/message', time: 1000, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'hi' }] } }]
    },
  })
  try {
    const missing = await gateway.handle('GET', '/api/ui/events', new URLSearchParams(), '', undefined)
    assert.equal(missing.status, 400)
    assert.equal(JSON.parse(missing.body).error, 'invalid_session')

    const okRes = await gateway.handle('GET', '/api/ui/events', new URLSearchParams({ id: 'conv-1' }), '', undefined)
    assert.equal(okRes.status, 200)
    const body = JSON.parse(okRes.body)
    assert.equal(body.ok, true)
    assert.equal(body.id, 'conv-1')
    assert.equal(body.events.length, 1)
    assert.deepEqual(seen, ['conv-1'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('GET /api/ui/sessions exposes transcript subagents in byId with parentId and label without listing them in ids', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-subagents-'))
  const now = Date.now()
  const parentRunningId = '11111111-1111-4111-8111-111111111111'
  const parentYieldedId = '22222222-2222-4222-8222-222222222222'
  const childLiveId = '33333333-3333-4333-8333-333333333333'
  const childDoneId = '44444444-4444-4444-8444-444444444444'
  const childYieldedLiveId = '55555555-5555-4555-8555-555555555555'
  const childStaleId = '66666666-6666-4666-8666-666666666666'

  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir: join(root, 'data'),
    registry: null,
    executor: fakeExecutor(),
    listConversations: async () => [
      {
        id: parentRunningId,
        annotations: { title: 'Main Running' },
        state: { runState: 'RUN_STATE_RUNNING', updateTime: new Date(now).toISOString() },
      },
      {
        id: parentYieldedId,
        annotations: { title: 'Main Yielded' },
        state: { runState: 'RUN_STATE_IDLE', updateTime: new Date(now - 30_000).toISOString() },
      },
    ],
    readSubagents: async (parentId) => {
      if (parentId === parentRunningId) {
        return [
          { id: childLiveId, label: 'Doc-sync', startedAt: new Date(now - 5_000).toISOString(), waitingReply: true },
          { id: childDoneId, label: 'Reviewer', startedAt: new Date(now - 20_000).toISOString(), updatedAt: new Date(now - 10_000).toISOString(), waitingReply: false },
        ]
      }
      if (parentId === parentYieldedId) {
        return [
          { id: childYieldedLiveId, label: 'Bg-active', startedAt: new Date(now - 10_000).toISOString(), waitingReply: true },
          { id: childStaleId, label: 'Bg-stale', startedAt: new Date(now - 300_000).toISOString(), waitingReply: true },
        ]
      }
      return []
    },
    readTranscriptMtime: async (id) => {
      if (id === childYieldedLiveId) return now - 5_000
      if (id === childStaleId) return now - 300_000
      return undefined
    },
  })

  try {
    const res = await gateway.handle('GET', '/api/ui/sessions', new URLSearchParams(), '', undefined)
    assert.equal(res.status, 200)
    const body = JSON.parse(res.body)
    assert.deepEqual(body.sessions.ids, [parentRunningId, parentYieldedId])
    assert.deepEqual(body.sessions.byId[childLiveId], {
      id: childLiveId,
      parentId: parentRunningId,
      running: true,
      displayTitle: 'Doc-sync',
      projectionValues: { subagent: { label: 'Doc-sync' } },
      updatedAt: body.sessions.byId[childLiveId].updatedAt,
    })
    assert.equal(body.sessions.byId[childDoneId].parentId, parentRunningId)
    assert.equal(body.sessions.byId[childDoneId].running, false)
    assert.equal(body.sessions.byId[childYieldedLiveId].running, true, 'fresh child transcript keeps yielded parent subagent live')
    assert.equal(body.sessions.byId[childStaleId].running, false, 'stale child transcript under idle parent settles to not running')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the alive set rides the session side: the listing judge, and the frame answer', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-alive-'))
  try {
    /* The judge: only conversations the run state names at work, ids deduped; null stays null. */
    assert.equal(aliveIdsOfLsConversations(null), null, 'a strict listing that could not be read is cannot-say')
    assert.deepEqual(aliveIdsOfLsConversations([
      null,
      { id: 'run-1', state: { runState: 'RUN_STATE_RUNNING' } },
      { id: 'idle-1', state: { runState: 'RUN_STATE_IDLE' } },
      { conversationId: 'run-2', runState: 'RUN_STATE_RUNNING' },
      { conversation: { id: 'run-3', state: { runState: 'run_state_cancelling' } } },
      { id: 'run-1', state: { runState: 'RUN_STATE_RUNNING' } },
      { state: { runState: 'RUN_STATE_RUNNING' } },
    ]), ['run-1', 'run-2', 'run-3'])

    /* The frame: the injected supplier's answer is what the session side carries. */
    const { project } = await workspaceOf(root, 'framed')
    const gateway = createUiGateway({
      vendorRoot: VENDOR_ROOT,
      dataDir: join(root, 'data'),
      registry: null,
      executor: fakeExecutor(),
      aliveOf: async () => ['run-1'],
    })
    const frame = await callGateway(gateway, 'GET', '/api/ui/frame', '', new URLSearchParams({ root: project }))
    assert.deepEqual(frame.body.frame.sessions.alive, ['run-1'])

    /* No supplier, no claim: the frame says the host cannot say. */
    const mute = createUiGateway({ vendorRoot: VENDOR_ROOT, dataDir: join(root, 'data'), registry: null, executor: fakeExecutor() })
    const plain = await callGateway(mute, 'GET', '/api/ui/frame', '', new URLSearchParams({ root: project }))
    assert.equal(plain.body.frame.sessions.alive, null)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('GET /api/ui/config attaches ModelRoute[] from modelsCatalogOf across project, cycle, and global layers', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-routes-'))
  const { project, engine } = await workspaceOf(root, 'routes')
  const node = await engine.ledger.dag.add({ title: 'route probe' })
  await engine.ledger.cycles.start({ id: 'demo', title: 'Demo', nodes: [node.id] })

  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir: join(root, 'data'),
    homeDir: join(root, 'home'),
    registry: { all: () => [], get: () => null },
    executor: {},
    modelsCatalogOf: async () => ({
      defaultModel: null,
      models: [
        { id: 'claude-opus-5-5-medium', label: 'Claude Opus 5.5 (Medium)', group: 'Anthropic' },
        { id: 'gemini-4-hydrogen-medium', label: 'Gemini 4 Hydrogen (Medium)', group: 'Google' },
        { id: 'flash', label: 'Flash (alias)', group: 'Alias' },
      ],
      complete: true,
    }),
  })

  try {
    const expectedRoutes = [
      { provider: 'anthropic', model: 'claude-opus-5-5-medium', name: 'Claude Opus 5.5 (Medium)', providerName: 'Anthropic' },
      { provider: 'google', model: 'gemini-4-hydrogen-medium', name: 'Gemini 4 Hydrogen (Medium)', providerName: 'Google' },
      { provider: 'antigravity', model: 'flash', name: 'Flash (alias)', providerName: 'Antigravity' },
    ]
    for (const search of [
      new URLSearchParams({ root: project, layer: 'project' }),
      new URLSearchParams({ root: project, layer: 'cycle', cycle: 'demo' }),
      new URLSearchParams({ root: '', layer: 'global' }),
    ]) {
      const res = await gateway.handle('GET', '/api/ui/config', search, '', undefined)
      assert.equal(res.status, 200)
      const body = JSON.parse(res.body)
      assert.equal(body.ok, true)
      assert.equal(body.config.ok, true)
      assert.deepEqual(body.config.routes, expectedRoutes)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('concurrent POST /api/ui/prefs writes serialize cleanly without losing fields or revisions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-prefs-race-'))
  const dataDir = join(root, 'data')
  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir,
    registry: null,
    executor: fakeExecutor(),
  })
  const postPref = (field, value) =>
    gateway.handle('POST', '/api/ui/prefs', new URLSearchParams(), JSON.stringify({ field, value }), undefined)
      .then((res) => JSON.parse(res.body))

  try {
    const writes = await Promise.all([
      postPref('disabledPlugins', ['review', 'file-split', 'test-audit']),
      postPref('mapStyle', 'plain'),
      postPref('inboundDoor', false),
      postPref('requireExplicitModel', false),
    ])
    assert.equal(writes.every((body) => body.ok === true), true)
    // The serialization contract is four distinct consecutive revisions — the dispatch order
    // Promise.all happens to take is not part of it.
    assert.deepEqual(writes.map((body) => body.revision).sort((a, b) => a - b), [1, 2, 3, 4])

    const persisted = JSON.parse(await readFile(join(dataDir, 'ui-prefs.json'), 'utf8'))
    assert.equal(persisted.revision, 4)
    assert.deepEqual(persisted.fields, {
      disabledPlugins: ['review', 'file-split', 'test-audit'],
      mapStyle: 'plain',
      inboundDoor: false,
      requireExplicitModel: false,
    })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('GET /api/ui/prefs follows an externally edited document instead of serving a stale snapshot', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-prefs-fresh-'))
  const dataDir = join(root, 'data')
  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir,
    registry: null,
    executor: fakeExecutor(),
  })
  const call = callGateway.bind(null, gateway)

  try {
    // The document exists before the first read, so the face's document cache is primed by it.
    await mkdir(dataDir, { recursive: true })
    await writeFile(join(dataDir, 'ui-prefs.json'), JSON.stringify({ revision: 1, fields: {} }), 'utf8')
    const first = await call('GET', '/api/ui/prefs')
    assert.equal(first.body.revision, 1)
    assert.deepEqual(first.body.doc, {})

    // Another writer edits the document behind the gateway's back — the machine-layer readers and
    // this face read the same file, so the face must follow the file, not a snapshot it once took.
    await writeFile(join(dataDir, 'ui-prefs.json'), JSON.stringify({ revision: 7, fields: { mapStyle: 'plain', inboundDoor: false } }), 'utf8')

    const second = await call('GET', '/api/ui/prefs')
    assert.equal(second.body.revision, 7, 'the external revision shows up on the next read')
    assert.equal(second.body.doc.mapStyle, 'plain')
    assert.equal(second.body.doc.inboundDoor, false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the panel opens a Codex node on its configured host and records no local AG session', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-codex-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const door = await startFakeCodexDoor(t, join(root, 'home'))
  const executor = fakeExecutor()
  const registry = new SidecarRegistry(join(root, 'data'))
  await registry.load()
  const gateway = await gatewayWithConductor(t, { root, executor, registry })
  const { project, engine } = await workspaceOf(root, 'codex-node')
  const node = await engine.ledger.dag.add({ title: 'panel handoff' })
  await engine.ledger.cycles.start({ id: 'demo', title: 'Demo', nodes: [node.id] })
  await engine.config.set('host', 'codex', { node: node.id })
  await engine.config.set('model', { codex: { model: 'test-model', effort: 'high' } }, { node: node.id })
  const result = await callGateway(gateway, 'POST', '/api/ui/open', JSON.stringify({
    root: project, kind: 'node', cycle: 'demo', node: node.id,
  }))
  assert.equal(result.body.ok, true, JSON.stringify(result.body))
  assert.equal(result.body.host, 'codex')
  assert.equal(result.body.session, 'codex-thread-1')
  assert.equal(door.opens.length, 1)
  assert.deepEqual(executor.created, [])
  assert.equal(registry.getSession(result.body.session), undefined)
})

test('the node door opens with the sidecar driving host, so an antigravity-keyed model route rides the dispatch', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-driving-'))
  const executor = fakeExecutor()
  const registry = new SidecarRegistry(join(root, 'data'))
  await registry.load()
  const gateway = await gatewayWithConductor(t, { root, executor, registry })
  const call = callGateway.bind(null, gateway)

  try {
    const { project, engine } = await workspaceOf(root, 'hosted')
    const node = await engine.ledger.dag.add({ title: 'host route probe' })
    await engine.ledger.cycles.start({ id: 'demo', title: 'Demo', nodes: [node.id] })

    // The route the panel states for the antigravity host, set through the words layer itself.
    const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'hosted-home') })
    const said = await words.run(project, ['config', 'set', 'model', 'provider/x', '--host', 'antigravity'])
    assert.equal(said.ok, true, `the host route lands: ${said.detail ?? ''}`)

    const opened = await call('POST', '/api/ui/open', JSON.stringify({ root: project, kind: 'node', cycle: 'demo', node: node.id }))
    assert.equal(opened.body.ok, true, `the node session opens: ${opened.body.detail ?? ''}`)
    assert.equal(executor.created[0].model, 'provider/x', 'the dispatch carries the route keyed to the driving host')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('GET/POST /api/ui/roster and /api/ui/roster/models round-trip with anti-bloat validation and targeted model fetch', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-roster-'))
  const home = join(root, 'home')
  const fetched = []
  const fakeProbe = {
    async discover() {
      return [{ capability: { host: 'host-a' } }, { capability: { host: 'host-b' } }]
    },
    async fetchModels(target) {
      fetched.push(target.capability.host)
      return {
        supported: true,
        models: [{ id: 'm-1', label: 'Model One' }],
      }
    },
  }
  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir: join(root, 'data'),
    homeDir: home,
    hostsProbe: fakeProbe,
  })
  const call = callGateway.bind(null, gateway)

  try {
    const initial = await call('GET', '/api/ui/roster')
    assert.equal(initial.status, 200)
    assert.deepEqual(initial.body.entries, [])
    assert.equal(initial.body.policy, '')
    assert.deepEqual(initial.body.hosts, ['host-a', 'host-b'])
    assert.deepEqual(fetched, [], 'GET /api/ui/roster must never fan out /models')

    const models = await call('GET', '/api/ui/roster/models', '', new URLSearchParams({ host: 'host-a' }))
    assert.equal(models.status, 200)
    assert.equal(models.body.supported, true)
    assert.deepEqual(models.body.models, [{ id: 'm-1', label: 'Model One' }])
    assert.deepEqual(fetched, ['host-a'])

    const setRes = await call('POST', '/api/ui/roster', JSON.stringify({ action: 'set', host: 'host-a', model: 'm-1', note: 'short note' }))
    assert.equal(setRes.body.ok, true)

    const polRes = await call('POST', '/api/ui/roster', JSON.stringify({ action: 'policy', policy: 'prefer low-cost' }))
    assert.equal(polRes.body.ok, true)

    const missingPol = await call('POST', '/api/ui/roster', JSON.stringify({ action: 'policy' }))
    assert.equal(missingPol.body.ok, false)
    assert.equal(missingPol.body.code, 'tool-refused')

    const badPol = await call('POST', '/api/ui/roster', JSON.stringify({ action: 'policy', policy: 123 }))
    assert.equal(badPol.body.ok, false)
    assert.equal(badPol.body.code, 'tool-refused')

    const tooWide = await call('POST', '/api/ui/roster', JSON.stringify({ action: 'set', host: 'host-a', model: 'm-1', note: '中'.repeat(101) }))
    assert.equal(tooWide.body.ok, false)
    assert.equal(tooWide.body.code, 'tool-refused')

    const after = await call('GET', '/api/ui/roster')
    assert.equal(after.body.policy, 'prefer low-cost')
    assert.deepEqual(after.body.entries, [{ host: 'host-a', model: 'm-1', note: 'short note' }])

    const rmRes = await call('POST', '/api/ui/roster', JSON.stringify({ action: 'remove', host: 'host-a', model: 'm-1' }))
    assert.equal(rmRes.body.ok, true)
    const cleared = await call('GET', '/api/ui/roster')
    assert.deepEqual(cleared.body.entries, [])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('POST /api/ui/open accepts kind init and POST /api/ui/conduct routes action retry with rework and effort', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-init-retry-'))
  const executor = fakeExecutor()
  const conductCalls = []
  const conduct = {
    plan: async (arg) => ({ ok: true, word: 'plan', ...arg }),
    advance: async (arg) => {
      conductCalls.push({ verb: 'advance', arg })
      return { ok: true, word: 'advance', sessions: ['s1'], plan: 'dispatch' }
    },
    dispatchCell: async (arg) => {
      conductCalls.push({ verb: 'dispatchCell', arg })
      return { ok: true, word: 'dispatch', session: 's2' }
    },
    pause: async (arg) => ({ ok: true, word: 'pause', ...arg }),
    resume: async (arg) => ({ ok: true, word: 'resume', ...arg }),
  }
  const registry = new SidecarRegistry(join(root, 'data'))
  await registry.load()
  const gateway = createUiGateway({
    vendorRoot: VENDOR_ROOT,
    dataDir: join(root, 'data'),
    registry,
    executor,
    conduct,
  })
  const call = callGateway.bind(null, gateway)

  try {
    const initRes = await call('POST', '/api/ui/open', JSON.stringify({ root, kind: 'init' }))
    assert.equal(initRes.status, 200)
    assert.equal(initRes.body.ok, true)
    assert.equal(executor.created.length, 1)
    assert.equal(executor.created[0].prompt, '/sw-route')

    const retryRes = await call('POST', '/api/ui/conduct', JSON.stringify({
      root,
      action: 'retry',
      cycle: 'c1',
      node: 'n1',
      model: 'p/m1',
      effort: ' high ',
    }))
    assert.equal(retryRes.status, 200)
    assert.equal(retryRes.body.ok, true)
    assert.equal(retryRes.body.session, 's2')
    assert.deepEqual(conductCalls, [
      { verb: 'dispatchCell', arg: { root, cycle: 'c1', node: 'n1', model: 'p/m1', effort: 'high', rework: true } },
    ])

    const orphanRes = await call('POST', '/api/ui/conduct', JSON.stringify({
      root,
      action: 'advance',
      cycle: 'c1',
      effort: 'high',
    }))
    assert.equal(orphanRes.body.ok, true)
    assert.equal(Object.hasOwn(conductCalls[1].arg, 'effort'), false, 'orphan effort without model is dropped')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
