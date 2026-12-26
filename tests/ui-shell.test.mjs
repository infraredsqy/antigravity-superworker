import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const SHELL_PATH = fileURLToPath(new URL('../sidecars/superworker/shell.js', import.meta.url))
const THEME_POLARITY_PATH = fileURLToPath(new URL('../sidecars/superworker/ui-theme-polarity.js', import.meta.url))
const PANEL_ARTIFACT = fileURLToPath(new URL('../sidecars/superworker/vendor/superworker-ui/superworker-ui.js', import.meta.url))

/**
 * The fake host globals the sandbox mounts, hand-carried in one place: `DEFAULT_PREFS` and the
 * `PANEL_PREF_FIELDS` map are the two tables the panel reads off `window.SuperworkerUI`. The real
 * declaration lives in the vendored panel artifact (shell.js only reads it from there), and the
 * smoke test at the bottom of this file keeps the field table honest against that declaration.
 */
const HOST_GLOBALS_FIXTURE = {
  DEFAULT_PREFS: {
    pinned: ['overview', 'nodes', 'issue'],
    injectInstructions: true,
    disabledPlugins: [],
    guideSeen: false,
    guideVersions: {},
    inboundDoor: true,
  },
  /* The exported map still names the legacy view fields; DEFAULT_PREFS no longer holds them. */
  PANEL_PREF_FIELDS: {
    lastTab: 'lastTab',
    pinnedTabs: 'pinnedTabs',
    nodeMode: 'nodeMode',
    mapLens: 'mapLens',
    mapStyle: 'mapStyle',
    overviewMode: 'overviewMode',
    showArchived: 'showArchived',
    showOtherStates: 'showOtherStates',
    showClosedSparks: 'showClosedSparks',
    injectInstructions: 'injectInstructions',
    disabledPlugins: 'disabledPlugins',
    guideSeen: 'guideSeen',
    guideVersions: 'guideVersions',
    configWidth: 'configWidth',
    dispatchHost: 'dispatchHost',
    inboundDoor: 'inboundDoor',
    requireExplicitModel: 'requireExplicitModel',
    antigravityLaunchCommand: 'antigravityLaunchCommand',
    antigravityApprovalHandling: 'antigravityApprovalHandling',
    checkUpdates: 'checkUpdates',
    updateChannel: 'updateChannel',
    updateDismissedVersion: 'updateDismissedVersion',
  },
}

/**
 * Let the pending promise chains settle through a few macrotask turns: each `setImmediate` hands
 * the loop one full turn, so promises scheduled during earlier turns resolve before the next one
 * runs. Still not a settlement guarantee — a deeper async hop added later can race past these
 * turns — but it no longer bets on a fixed promise-chain depth the way a bare round of
 * `Promise.resolve` awaits did.
 */
async function flushMicrotasks(turns = 8) {
  for (let i = 0; i < turns; i += 1) {
    await new Promise((resolve) => setImmediate(resolve))
  }
}

async function mountShellSandbox(t, { getWorkspaceUris, onWorkspaceChange, fetchImpl, toggleConversation, defaultPrefs, prefFields, themeEnv, fastTimers }) {
  const source = await readFile(SHELL_PATH, 'utf8')
  const themePolaritySource = await readFile(THEME_POLARITY_PATH, 'utf8')
  let mountedProps = null
  const timers = new Set()
  const intervalCallbacks = []

  const windowObj = {
    SuperworkerUI: {
      DEFAULT_PREFS: { ...HOST_GLOBALS_FIXTURE.DEFAULT_PREFS, ...defaultPrefs },
      PANEL_PREF_FIELDS: { ...HOST_GLOBALS_FIXTURE.PANEL_PREF_FIELDS, ...prefFields },
      NO_WINDOWS: { kind: 'none' },
      mountSuperworkerPanel(props) {
        mountedProps = props
      },
    },
    sidecar: {
      fetch: fetchImpl,
      getWorkspaceUris,
      onWorkspaceChange,
      ...(typeof toggleConversation === 'function' ? { ui: { toggleConversation } } : {}),
    },
    ...(themeEnv?.windowProps ?? {}),
  }

  const context = {
    window: windowObj,
    document: {
      readyState: 'complete',
      ...(themeEnv?.documentProps ?? {}),
      getElementById(id) {
        return id === 'superworker-root' ? { id } : null
      },
      addEventListener() {},
    },
    ...(themeEnv?.MutationObserver ? { MutationObserver: themeEnv.MutationObserver } : {}),
    fetch: fetchImpl,
    encodeURIComponent,
    JSON,
    Object,
    Array,
    Set,
    Error,
    Promise,
    Date,
    Number,
    String,
    setTimeout(fn, ms) {
      const delay = fastTimers && ms >= 1000 ? 1 : ms
      const handle = globalThis.setTimeout(fn, delay)
      if (handle && typeof handle.unref === 'function') handle.unref()
      timers.add({ kind: 'timeout', handle })
      return handle
    },
    clearTimeout(handle) {
      globalThis.clearTimeout(handle)
    },
    setInterval(fn) {
      const handle = { fakeInterval: true }
      intervalCallbacks.push(fn)
      timers.add({ kind: 'interval', handle })
      return handle
    },
    clearInterval() {},
  }
  context.globalThis = context

  /* The page loads the theme bridge's polarity half as its own script before the shell; the sandbox
   * runs the same two files in the same order, so the shell reads the module off `window` exactly
   * as it does in the served page. */
  const sandboxContext = vm.createContext(context)
  vm.runInContext(themePolaritySource, sandboxContext, { filename: 'ui-theme-polarity.js' })
  vm.runInContext(source, sandboxContext, { filename: 'shell.js' })

  t.after(() => {
    for (const entry of timers) {
      if (entry.kind === 'timeout') globalThis.clearTimeout(entry.handle)
    }
    timers.clear()
  })

  vm.runInNewContext(source, context, { filename: 'shell.js' })
  await flushMicrotasks()
  return {
    get mounted() {
      return mountedProps
    },
    get intervals() {
      return intervalCallbacks
    },
  }
}

function jsonResponse(status, body) {
  return Promise.resolve({
    status,
    text: () => Promise.resolve(JSON.stringify(body)),
  })
}

/**
 * The default fetch stub the shell cases share: the fixed prefs document on GET, the workspaces
 * listing (empty unless handed items), and 404 for everything else. `onPrefsPost` takes over the
 * prefs POST road when a case needs its own answer, and `routes` names only the extra doors one
 * case differs on — matched by exact path or path-with-query prefix. Each case declares its
 * difference instead of re-handwriting the ladder.
 */
function defaultShellFetch({ prefsDoc = {}, prefsRevision = 1, workspacesItems = [], onPrefsPost, routes = {} } = {}) {
  return (path, init) => {
    if (path === '/api/ui/prefs') {
      if (init && init.method === 'POST') {
        return onPrefsPost ? onPrefsPost(init) : jsonResponse(200, { ok: true, doc: {}, revision: prefsRevision })
      }
      return jsonResponse(200, { ok: true, doc: prefsDoc, revision: prefsRevision })
    }
    if (path === '/api/ui/workspaces') {
      return jsonResponse(200, { ok: true, items: workspacesItems })
    }
    const key = Object.keys(routes).find((route) => path === route || path.startsWith(`${route}?`))
    if (key !== undefined) {
      const answer = routes[key]
      return typeof answer === 'function' ? answer(path, init) : Promise.resolve(answer)
    }
    if (path === '/api/ui/changes' || path.startsWith('/api/ui/changes?')) {
      return new Promise(() => {})
    }
    return jsonResponse(404, { ok: false, error: 'not_found' })
  }
}
test('workspaceSource handles async getWorkspaceUris, Windows file:///c%3A/... normalization, deduplication, and onWorkspaceChange', async (t) => {
  let changeListener = null
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    onWorkspaceChange: (fn) => {
      changeListener = fn
    },
    fetchImpl: defaultShellFetch({
      workspacesItems: [
        { path: 'C:\\Users\\demo\\dsh-superworker', title: 'dsh-superworker', sessionIds: ['s1'] },
      ],
    }),
  })

  assert.ok(sandbox.mounted, 'panel mounted once workspaces arrived')
  assert.equal(sandbox.mounted.host, 'antigravity')
  const items = sandbox.mounted.workspaces.getSnapshot().items
  assert.equal(items.length, 1, 'host Windows URI and registered backslash path deduplicate to one item')
  assert.equal(items[0].path, 'c:/Users/demo/dsh-superworker')
  assert.deepEqual([...items[0].sessionIds], ['antigravity', 's1'])
  assert.equal(sandbox.mounted.knownSessions.has('antigravity'), true)

  let notifications = 0
  sandbox.mounted.workspaces.subscribe(() => {
    notifications += 1
  })
  assert.equal(typeof changeListener, 'function')
  changeListener(['file:///c%3A/Users/demo/other-repo'])
  await flushMicrotasks()

  assert.equal(notifications, 1, 'onWorkspaceChange updates snapshot and notifies subscribers')
  const updated = sandbox.mounted.workspaces.getSnapshot().items
  assert.equal(updated.length, 2)
  assert.equal(updated[0].path, 'c:/Users/demo/other-repo')
  assert.deepEqual([...updated[0].sessionIds], ['antigravity'])
  assert.equal(updated[1].path, 'C:\\Users\\demo\\dsh-superworker')
})

test('the two-port workspace key agrees with the registry: the same workspace never draws as two rows', async (t) => {
  const { projectKeyOf } = await import('../sidecars/superworker/registry.mjs')
  /* The same workspace as the server spells it (the registered path, any spelling Windows hands
   * over) and as the host hands it to the shell (a file URI): every pair must fold to one key on
   * both ends — the registry's `projectKeyOf` and the shell's own merge key. */
  const cases = [
    { server: 'C:\\Users\\demo\\Superworker', host: 'file:///c%3A/Users/demo/Superworker' },
    { server: 'C:\\Users\\demo\\Superworker\\', host: 'file:///c:/users/demo/superworker' },
    { server: 'C:/Users/demo/Superworker', host: 'file:///C:/Users/DEMO/Superworker/' },
  ]
  for (const { server, host } of cases) {
    assert.equal(projectKeyOf(server), projectKeyOf(fileURLToPath(host)), `the registry folds the pair: ${host}`)
    const sandbox = await mountShellSandbox(t, {
      getWorkspaceUris: () => Promise.resolve([host]),
      fetchImpl: defaultShellFetch({
        workspacesItems: [{ path: server, title: 'Superworker', sessionIds: ['s1'] }],
      }),
    })
    const items = sandbox.mounted.workspaces.getSnapshot().items
    assert.equal(items.length, 1, `the shell draws one workspace row for the pair: ${host}`)
    assert.equal(projectKeyOf(items[0].path), projectKeyOf(server), 'the drawn row is the registered workspace')
  }
})

test('port write and open endpoints preserve Outcome code and detail on HTTP 200 refusals and map HTTP errors to tool-refused', async (t) => {
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      routes: {
        '/api/ui/instruction': jsonResponse(200, { ok: false, code: 'scope-unknown', detail: 'bad scope' }),
        '/api/ui/config': jsonResponse(500, { ok: false, error: 'boom' }),
        '/api/ui/open': (_path, init) => {
          const body = JSON.parse(init.body)
          if (body.kind === 'node') {
            return jsonResponse(200, { ok: false, code: 'dispatch-refused', detail: 'no door' })
          }
          return jsonResponse(200, { ok: true, session: { id: 'sess-1' } })
        },
      },
    }),
  })

  assert.ok(sandbox.mounted)
  const { port } = sandbox.mounted

  const sayOutcome = JSON.parse(JSON.stringify(await port.say('antigravity', 'c:/Users/demo/dsh-superworker', 'hello', 'bad')))
  assert.deepEqual(sayOutcome, { ok: false, code: 'scope-unknown', detail: 'bad scope' })

  const openRefused = JSON.parse(JSON.stringify(await port.openNodeSession('antigravity', 'c:/Users/demo/dsh-superworker', 'c1', 'n1')))
  assert.deepEqual(openRefused, { ok: false, code: 'dispatch-refused', detail: 'no door' })

  const openOk = JSON.parse(JSON.stringify(await port.consultRoute('antigravity', 'c:/Users/demo/dsh-superworker')))
  assert.deepEqual(openOk, { ok: true, text: '', session: { id: 'sess-1' } })

  const configErr = JSON.parse(JSON.stringify(await port.setConfig('antigravity', 'c:/Users/demo/dsh-superworker', 'k', 'v')))
  assert.deepEqual(configErr, { ok: false, code: 'tool-refused', detail: 'boom' })
})

test('prefsSource keeps the last confirmed prefs while a write is unconfirmed and adopts the returned document only after success', async (t) => {
  let confirmWrite = null
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      prefsDoc: { inboundDoor: true },
      onPrefsPost: () => new Promise((resolve) => {
        confirmWrite = resolve
      }),
    }),
  })

  assert.ok(sandbox.mounted)
  const prefs = sandbox.mounted.prefs
  assert.equal(prefs.getSnapshot().prefs.inboundDoor, true, 'the confirmed document seeds the snapshot')
  assert.equal(prefs.getSnapshot().revision, 1)

  let notifications = 0
  prefs.subscribe(() => {
    notifications += 1
  })

  const accepted = prefs.write('inboundDoor', false)
  await flushMicrotasks()
  assert.equal(typeof confirmWrite, 'function', 'the write request reached the server')
  assert.equal(prefs.getSnapshot().prefs.inboundDoor, true, 'the pending write does not fabricate a local value')
  assert.equal(prefs.getSnapshot().refused, false)
  assert.equal(notifications, 0, 'nothing is published before the server confirms')

  confirmWrite({
    status: 200,
    text: () => Promise.resolve(JSON.stringify({ ok: true, doc: { inboundDoor: false }, revision: 2 })),
  })
  assert.equal(await accepted, true)
  await flushMicrotasks()
  assert.equal(prefs.getSnapshot().prefs.inboundDoor, false, 'the confirmed document updates the snapshot')
  assert.equal(prefs.getSnapshot().revision, 2)
  assert.equal(prefs.getSnapshot().refused, false)
  assert.equal(notifications, 1, 'the confirmation publishes once')
})

test('a refused prefs write only sets refused and keeps the last confirmed prefs', async (t) => {
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      prefsDoc: { inboundDoor: true },
      onPrefsPost: () => jsonResponse(500, { ok: false, error: 'boom' }),
    }),
  })

  assert.ok(sandbox.mounted)
  const prefs = sandbox.mounted.prefs
  const accepted = await prefs.write('inboundDoor', false)
  assert.equal(accepted, false)
  const snapshot = prefs.getSnapshot()
  assert.equal(snapshot.prefs.inboundDoor, true, 'no rollback path: the confirmed value stands')
  assert.equal(snapshot.refused, true)
  assert.equal(snapshot.revision, 1)
  assert.equal(snapshot.status, 'ready')
})

test('prefsSource ignores legacy view fields in the document and keeps the new UI defaults', async (t) => {
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      prefsDoc: {
        lastTab: 'nodes',
        nodeMode: 'map',
        overviewMode: 'detail',
        mapLens: 'focus',
        showArchived: true,
        showOtherStates: true,
        showClosedSparks: true,
        configWidth: 1000,
        inboundDoor: false,
        disabledPlugins: ['issue'],
      },
      prefsRevision: 3,
    }),
  })

  assert.ok(sandbox.mounted)
  const prefs = sandbox.mounted.prefs.getSnapshot().prefs
  assert.deepEqual(Object.keys(prefs).sort(), ['disabledPlugins', 'guideSeen', 'guideVersions', 'inboundDoor', 'injectInstructions', 'pinned'])
  assert.equal(prefs.inboundDoor, false, 'a current settings field still reads')
  assert.deepEqual([...prefs.disabledPlugins], ['issue'])
  assert.equal(prefs.injectInstructions, true, 'a missing field keeps its default')
})

test('prefsSource maps document pinnedTabs to prefs.pinned on read and write, and falls back for non-array values', async (t) => {
  const posted = []
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      prefsDoc: { pinnedTabs: ['overview', 'nodes', 'spark', 42, 'issue'] },
      onPrefsPost: (init) => {
        const payload = JSON.parse(init.body)
        posted.push(payload)
        return jsonResponse(200, { ok: true, doc: { [payload.field]: payload.value }, revision: posted.length + 1 })
      },
    }),
  })

  assert.ok(sandbox.mounted)
  const prefsStore = sandbox.mounted.prefs
  const initial = prefsStore.getSnapshot().prefs
  assert.deepEqual([...initial.pinned], ['overview', 'nodes', 'spark', 'issue'])
  assert.equal(Object.prototype.hasOwnProperty.call(initial, 'pinnedTabs'), false)

  const accepted = await prefsStore.write('pinnedTabs', ['overview', 'nodes', 'issue', 'notes'])
  assert.equal(accepted, true)
  assert.deepEqual(posted, [{ field: 'pinnedTabs', value: ['overview', 'nodes', 'issue', 'notes'] }])
  assert.deepEqual([...prefsStore.getSnapshot().prefs.pinned], ['overview', 'nodes', 'issue', 'notes'])
  assert.equal(Object.prototype.hasOwnProperty.call(prefsStore.getSnapshot().prefs, 'pinnedTabs'), false)

  const badSandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({ prefsDoc: { pinnedTabs: 'bad' } }),
  })
  assert.ok(badSandbox.mounted)
  assert.deepEqual([...badSandbox.mounted.prefs.getSnapshot().prefs.pinned], ['overview', 'nodes', 'issue'])
})

test('shell wires openSession to window.sidecar.ui.toggleConversation and loads /api/ui/sessions into sessions and knownSessions', async (t) => {
  const toggled = []
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    toggleConversation: (id) => toggled.push(id),
    fetchImpl: defaultShellFetch({
      prefsRevision: 0,
      routes: {
        '/api/ui/sessions': jsonResponse(200, {
          ok: true,
          sessions: {
            ids: ['conv-123'],
            byId: { 'conv-123': { id: 'conv-123', running: true, displayTitle: 'Test Session' } },
          },
        }),
      },
    }),
  })

  assert.ok(sandbox.mounted)
  assert.equal(typeof sandbox.mounted.openSession, 'function')
  assert.equal(sandbox.mounted.knownSessions.has('conv-123'), true)
  assert.deepEqual([...sandbox.mounted.sessions.ids], ['conv-123'])
  assert.equal(sandbox.mounted.sessions.byId['conv-123'].displayTitle, 'Test Session')
  sandbox.mounted.openSession('conv-123')
  assert.deepEqual(toggled, ['conv-123'])

  const noUiSandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({ prefsRevision: 0 }),
  })
  assert.ok(noUiSandbox.mounted)
  assert.equal(noUiSandbox.mounted.openSession, undefined)
})

test('prefsSource preserves mapStyle default and round-trips glow/plain writes', async (t) => {
  const posted = []
  const sandbox = await mountShellSandbox(t, {
    defaultPrefs: { mapStyle: 'glow' },
    prefFields: { mapStyle: 'mapStyle' },
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      onPrefsPost: (init) => {
        const payload = JSON.parse(init.body)
        posted.push(payload)
        return jsonResponse(200, { ok: true, doc: { [payload.field]: payload.value }, revision: posted.length + 1 })
      },
    }),
  })

  assert.ok(sandbox.mounted)
  const prefs = sandbox.mounted.prefs
  assert.equal(prefs.getSnapshot().prefs.mapStyle, 'glow')
  assert.equal(await prefs.write('mapStyle', 'plain'), true)
  assert.deepEqual(posted, [{ field: 'mapStyle', value: 'plain' }])
  assert.equal(prefs.getSnapshot().prefs.mapStyle, 'plain')
})

test('shell syncs data-ds-dark-theme on body from computed host background polarity and updates on theme change', async (t) => {
  let bg = 'rgb(21, 21, 23)'
  let prefersDark = false
  let mediaListener = null
  const observerCallbacks = []
  const attrs = new Map()
  const bodyEl = {
    hasAttribute: (name) => attrs.has(name),
    setAttribute: (name, value) => attrs.set(name, value),
    removeAttribute: (name) => attrs.delete(name),
  }
  const htmlEl = { kind: 'html' }
  const headEl = { kind: 'head' }

  await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({ prefsRevision: 0 }),
    themeEnv: {
      documentProps: { body: bodyEl, documentElement: htmlEl, head: headEl },
      windowProps: {
        getComputedStyle: (el) => ({ backgroundColor: el === bodyEl ? bg : 'rgba(0, 0, 0, 0)' }),
        matchMedia: () => ({
          get matches() { return prefersDark },
          addEventListener: (_event, fn) => { mediaListener = fn },
        }),
      },
      MutationObserver: class {
        constructor(cb) { observerCallbacks.push(cb) }
        observe() {}
      },
    },
  })

  assert.equal(bodyEl.hasAttribute('data-ds-dark-theme'), true, 'dark computed background enables data-ds-dark-theme')

  bg = 'rgb(246, 248, 252)'
  for (const cb of observerCallbacks) cb()
  assert.equal(bodyEl.hasAttribute('data-ds-dark-theme'), false, 'light computed background removes data-ds-dark-theme')

  bg = 'rgba(0, 0, 0, 0)'
  prefersDark = true
  mediaListener?.()
  assert.equal(bodyEl.hasAttribute('data-ds-dark-theme'), true, 'transparent background falls back to prefers-color-scheme')
})

test('port.watch awaits /api/ui/sessions before delivering frame so knownSessions is fresh', async (t) => {
  let sessionsCalls = 0
  let releaseDelayedSessions = null
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      prefsRevision: 0,
      routes: {
        '/api/ui/frame': () => jsonResponse(200, {
          ok: true,
          version: 'v1',
          frame: { workspaceRoot: 'c:/Users/demo/dsh-superworker', at: 1, reading: { state: 'records' }, sessions: { notes: {} } },
        }),
        '/api/ui/sessions': () => {
          sessionsCalls += 1
          if (sessionsCalls === 1) {
            return jsonResponse(200, { ok: true, sessions: { ids: [], byId: {} } })
          }
          return new Promise((resolve) => {
            releaseDelayedSessions = () => resolve({
              status: 200,
              text: () => Promise.resolve(JSON.stringify({
                ok: true,
                sessions: {
                  ids: ['conv-fresh'],
                  byId: { 'conv-fresh': { id: 'conv-fresh', running: true } },
                },
              })),
            })
          })
        },
      },
    }),
  })

  assert.ok(sandbox.mounted)
  let deliveredFrame = null
  const stopWatch = sandbox.mounted.port.watch('antigravity', 'c:/Users/demo/dsh-superworker', (frame) => {
    deliveredFrame = frame
  })
  t.after(stopWatch)
  await flushMicrotasks()

  assert.equal(deliveredFrame, null, 'frame waits until refreshSessions resolves')
  assert.equal(typeof releaseDelayedSessions, 'function')
  releaseDelayedSessions()
  await flushMicrotasks()

  assert.ok(deliveredFrame, 'frame delivered once refreshSessions settled')
  assert.equal(sandbox.mounted.knownSessions.has('conv-fresh'), true)
  assert.deepEqual([...sandbox.mounted.sessions.ids], ['conv-fresh'])
})

test('boot keeps one sessions channel: firing the poll intervals never re-fetches /api/ui/sessions', async (t) => {
  let sessionsCalls = 0
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      prefsRevision: 0,
      routes: {
        '/api/ui/sessions': () => {
          sessionsCalls += 1
          return jsonResponse(200, { ok: true, sessions: { ids: [], byId: {} } })
        },
      },
    }),
  })

  assert.ok(sandbox.mounted)
  const afterMount = sessionsCalls
  assert.ok(afterMount >= 1, 'the pre-mount prefetch ran once')
  for (const callback of [...sandbox.intervals]) await callback()
  await flushMicrotasks()
  assert.equal(sessionsCalls, afterMount, 'no poll interval re-fetches the sessions endpoint beside the watch channel')
})

test('port.watch wakes via /api/ui/changes when session state flips and re-emits frame', async (t) => {
  let fakeNow = 1_000_000
  const origNow = Date.now
  Date.now = () => fakeNow
  t.after(() => { Date.now = origNow })

  let sessionsCalls = 0
  let running = true
  let pendingChange = null
  const delivered = []
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      prefsRevision: 0,
      routes: {
        '/api/ui/changes': (path) => {
          if (path.includes('root=') && !path.includes('frame=')) {
            return jsonResponse(200, {
              ok: true,
              timeout: false,
              cursor: { frame: 1, sessions: 1, workspaces: 1, events: {} },
              changed: { frame: false, sessions: false, workspaces: false, events: [] },
            })
          }
          return new Promise((resolve) => {
            pendingChange = (payload) => resolve({
              status: 200,
              text: () => Promise.resolve(JSON.stringify(payload)),
            })
          })
        },
        '/api/ui/frame': () => jsonResponse(200, {
          ok: true,
          version: 'v1',
          frame: { workspaceRoot: 'c:/Users/demo/dsh-superworker', at: fakeNow, reading: { state: 'records' }, sessions: { notes: {} } },
        }),
        '/api/ui/sessions': () => {
          sessionsCalls += 1
          return jsonResponse(200, {
            ok: true,
            sessions: {
              ids: ['conv-1'],
              byId: { 'conv-1': { id: 'conv-1', running } },
            },
          })
        },
      },
    }),
  })

  assert.ok(sandbox.mounted)
  const stopWatch = sandbox.mounted.port.watch('antigravity', 'c:/Users/demo/dsh-superworker', (frame) => {
    delivered.push(frame)
  })
  t.after(stopWatch)
  await flushMicrotasks(16)
  assert.equal(delivered.length, 1, 'initial frame delivered once')
  assert.equal(typeof pendingChange, 'function', 'single long-poll channel is waiting')
  const callsAfterInitial = sessionsCalls

  // Unchanged heartbeat: no extra sessions fetch, no extra frame emitted.
  fakeNow += 5000
  const heartbeat = pendingChange
  pendingChange = null
  heartbeat({
    ok: true,
    timeout: true,
    cursor: { frame: 1, sessions: 1, workspaces: 1, events: {} },
    changed: { frame: false, sessions: false, workspaces: false, events: [] },
  })
  await flushMicrotasks(16)
  assert.equal(sessionsCalls, callsAfterInitial, 'unchanged heartbeat does not re-fetch /api/ui/sessions')
  assert.equal(delivered.length, 1, 'unchanged heartbeat does not re-emit frame')

  // Flip running state and wake via changed.sessions: refreshes sessions and re-emits frame with fresh `at`.
  running = false
  fakeNow += 5000
  const wake = pendingChange
  pendingChange = null
  wake({
    ok: true,
    timeout: false,
    cursor: { frame: 1, sessions: 2, workspaces: 1, events: {} },
    changed: { frame: false, sessions: true, workspaces: false, events: [] },
  })
  await flushMicrotasks(16)
  assert.equal(sessionsCalls, callsAfterInitial + 1)
  assert.equal(delivered.length, 2, 'changed sessions re-emit frame')
  assert.equal(sandbox.mounted.sessions.byId['conv-1'].running, false)
  assert.ok(delivered[1].at > delivered[0].at, 'refreshed frame advances `at` so React recomputes overview')
})

test('sessionWindowsSource fetches /api/ui/events on watch, refreshes on /api/ui/changes wake, and clears on unwatch', async (t) => {
  let step = 0
  let eventCalls = 0
  let notifications = 0
  let pendingChange = null
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      prefsRevision: 0,
      routes: {
        '/api/ui/changes': (path) => {
          if (path.includes('watched=conv-1') && !path.includes('events=')) {
            return jsonResponse(200, {
              ok: true,
              timeout: false,
              cursor: { frame: 0, sessions: 1, workspaces: 1, events: { 'conv-1': 1 } },
              changed: { frame: false, sessions: false, workspaces: false, events: [] },
            })
          }
          return new Promise((resolve) => {
            pendingChange = (payload) => resolve({
              status: 200,
              text: () => Promise.resolve(JSON.stringify(payload)),
            })
          })
        },
        '/api/ui/events': (path) => {
          eventCalls += 1
          assert.match(path, /id=conv-1/)
          const events = step === 0
            ? [{ type: 'user/message', time: 1000, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'start' }] } }]
            : [
                { type: 'user/message', time: 1000, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'start' }] } },
                { type: 'assistant/message', time: 2000, data: { message: { content: [{ type: 'text', text: 'done' }] } } },
              ]
          return jsonResponse(200, { ok: true, id: 'conv-1', events })
        },
      },
    }),
  })

  assert.ok(sandbox.mounted)
  const { windows } = sandbox.mounted
  const off = windows.subscribe(() => { notifications += 1 })
  t.after(off)
  t.after(() => windows.watch([]))

  assert.equal(eventCalls, 0, 'no events fetched before watch')
  windows.watch(['conv-1'])
  await flushMicrotasks(16)
  assert.equal(eventCalls, 1)
  assert.equal(windows.getSnapshot()['conv-1'].length, 1)
  const firstRef = windows.getSnapshot()
  assert.ok(notifications >= 1)
  assert.equal(typeof pendingChange, 'function')

  step = 1
  const wake = pendingChange
  pendingChange = null
  wake({
    ok: true,
    timeout: false,
    cursor: { frame: 0, sessions: 1, workspaces: 1, events: { 'conv-1': 2 } },
    changed: { frame: false, sessions: false, workspaces: false, events: ['conv-1'] },
  })
  await flushMicrotasks(16)
  assert.equal(eventCalls, 2)
  assert.equal(windows.getSnapshot()['conv-1'].length, 2)
  assert.notStrictEqual(windows.getSnapshot(), firstRef, 'changed events publish a fresh snapshot reference')

  windows.watch([])
  await flushMicrotasks(8)
  assert.equal(windows.getSnapshot()['conv-1'], undefined, 'unwatched session drops from snapshot')
  const callsAfterUnwatch = eventCalls
  if (pendingChange) {
    pendingChange({
      ok: true,
      timeout: false,
      cursor: { frame: 0, sessions: 1, workspaces: 1, events: {} },
      changed: { frame: false, sessions: false, workspaces: false, events: ['conv-1'] },
    })
  }
  await flushMicrotasks(8)
  assert.equal(eventCalls, callsAfterUnwatch, 'stale wake after watch([]) never fetches events')
})

test('the sandbox host globals mirror the panel artifact: every PANEL_PREF_FIELDS key is carried', async () => {
  const artifact = await readFile(PANEL_ARTIFACT, 'utf8')
  const declared = artifact.match(/PANEL_PREF_FIELDS\s*=\s*\{([^}]*)\}/)
  assert.ok(declared, 'the panel artifact declares its pref field table')
  const keys = [...new Set([...declared[1].matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((match) => match[1]))]
  assert.ok(keys.length > 0, 'the declared table carries named fields')
  assert.deepEqual(
    Object.keys(HOST_GLOBALS_FIXTURE.PANEL_PREF_FIELDS).sort(),
    keys.sort(),
    'the hand-carried fixture names exactly the fields the real panel declares — the artifact moving means one edit here',
  )
})

test('port wires advanceCycle, retryNode, consultInit, and host-scoped unsetGlobalConfig', async (t) => {
  const seen = []
  let advanceReply = { ok: true, word: 'advance', sessions: ['s-adv'], plan: 'dispatch' }
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: defaultShellFetch({
      routes: {
        '/api/ui/conduct': (_path, init) => {
          const body = JSON.parse(init.body)
          seen.push({ route: '/api/ui/conduct', body })
          if (body.action === 'advance') return jsonResponse(200, advanceReply)
          return jsonResponse(200, { ok: true, word: 'dispatch', session: 's-retry' })
        },
        '/api/ui/open': (_path, init) => {
          const body = JSON.parse(init.body)
          seen.push({ route: '/api/ui/open', body })
          return jsonResponse(200, { ok: true, session: 's-init' })
        },
        '/api/ui/config': (_path, init) => {
          const body = JSON.parse(init.body)
          seen.push({ route: '/api/ui/config', body })
          return jsonResponse(200, { ok: true, text: '' })
        },
      },
    }),
  })

  assert.ok(sandbox.mounted)
  const { port } = sandbox.mounted

  const advOk = JSON.parse(JSON.stringify(await port.advanceCycle('antigravity', 'c:/repo', 'c1')))
  assert.deepEqual(advOk, { ok: true, text: '', session: 's-adv' })

  advanceReply = { ok: true, word: 'advance', sessions: [], plan: 'stop_pipeline' }
  const advParked = JSON.parse(JSON.stringify(await port.advanceCycle('antigravity', 'c:/repo', 'c1')))
  assert.deepEqual(advParked, { ok: true, text: '' })

  advanceReply = { ok: true, word: 'advance', sessions: [], failures: [{ node_id: 'n1', error: 'boom' }], plan: 'dispatch' }
  const advFail = JSON.parse(JSON.stringify(await port.advanceCycle('antigravity', 'c:/repo', 'c1')))
  assert.deepEqual(advFail, { ok: false, code: 'dispatch-refused', detail: 'boom' })

  const retried = JSON.parse(JSON.stringify(await port.retryNode('antigravity', 'c:/repo', 'c1', 'n1')))
  assert.deepEqual(retried, { ok: true, text: '', session: 's-retry' })

  const inited = JSON.parse(JSON.stringify(await port.consultInit('antigravity', 'c:/repo')))
  assert.deepEqual(inited, { ok: true, text: '', session: 's-init' })

  await port.unsetGlobalConfig('antigravity', '', 'model', 'antigravity')
  await port.unsetGlobalConfig('antigravity', '', 'max_agents')

  assert.deepEqual(seen.slice(3), [
    { route: '/api/ui/conduct', body: { root: 'c:/repo', action: 'retry', node: 'n1', cycle: 'c1' } },
    { route: '/api/ui/open', body: { root: 'c:/repo', kind: 'init' } },
    { route: '/api/ui/config', body: { root: '', layer: 'global', action: 'unset', key: 'model', host: 'antigravity' } },
    { route: '/api/ui/config', body: { root: '', layer: 'global', action: 'unset', key: 'max_agents' } },
  ])
  advanceReply = { ok: true, sessions: ['codex-chat'], pendingVisible: [{ node: 'n2', sessionId: 'codex-chat' }] }
  const pending = await port.advanceCycle('antigravity', 'c:/repo', 'c1')
  assert.match(pending.text, /Confirm the chat in Codex/)
  assert.equal(pending.pendingVisible[0].node, 'n2')
})
