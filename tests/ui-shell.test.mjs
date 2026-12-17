import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const SHELL_PATH = fileURLToPath(new URL('../sidecars/superworker/shell.js', import.meta.url))

async function flushMicrotasks(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await Promise.resolve()
  }
}

async function mountShellSandbox(t, { getWorkspaceUris, onWorkspaceChange, fetchImpl, toggleConversation, defaultPrefs, prefFields, themeEnv }) {
  const source = await readFile(SHELL_PATH, 'utf8')
  let mountedProps = null
  const timers = new Set()

  const windowObj = {
    SuperworkerUI: {
      DEFAULT_PREFS: {
        pinned: ['overview', 'nodes', 'issue'],
        injectInstructions: true,
        disabledPlugins: [],
        guideSeen: false,
        guideVersions: {},
        inboundDoor: true,
        ...defaultPrefs,
      },
      /* The exported map still names the legacy view fields; DEFAULT_PREFS no longer holds them. */
      PANEL_PREF_FIELDS: {
        lastTab: 'lastTab',
        pinnedTabs: 'pinnedTabs',
        nodeMode: 'nodeMode',
        mapLens: 'mapLens',
        overviewMode: 'overviewMode',
        showArchived: 'showArchived',
        showOtherStates: 'showOtherStates',
        showClosedSparks: 'showClosedSparks',
        injectInstructions: 'injectInstructions',
        disabledPlugins: 'disabledPlugins',
        guideSeen: 'guideSeen',
        guideVersions: 'guideVersions',
        configWidth: 'configWidth',
        inboundDoor: 'inboundDoor',
        ...prefFields,
      },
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
      const handle = globalThis.setTimeout(fn, ms)
      if (handle && typeof handle.unref === 'function') handle.unref()
      timers.add({ kind: 'timeout', handle })
      return handle
    },
    clearTimeout(handle) {
      globalThis.clearTimeout(handle)
    },
    setInterval() {
      const handle = { fakeInterval: true }
      timers.add({ kind: 'interval', handle })
      return handle
    },
    clearInterval() {},
  }
  context.globalThis = context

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
  }
}

function jsonResponse(status, body) {
  return Promise.resolve({
    status,
    text: () => Promise.resolve(JSON.stringify(body)),
  })
}

test('workspaceSource handles async getWorkspaceUris, Windows file:///c%3A/... normalization, deduplication, and onWorkspaceChange', async (t) => {
  let changeListener = null
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    onWorkspaceChange: (fn) => {
      changeListener = fn
    },
    fetchImpl: (path) => {
      if (path === '/api/ui/prefs') {
        return jsonResponse(200, { ok: true, doc: {}, revision: 1 })
      }
      if (path === '/api/ui/workspaces') {
        return jsonResponse(200, {
          ok: true,
          items: [
            { path: 'C:\\Users\\demo\\dsh-superworker', title: 'dsh-superworker', sessionIds: ['s1'] },
          ],
        })
      }
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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

test('port write and open endpoints preserve Outcome code and detail on HTTP 200 refusals and map HTTP errors to tool-refused', async (t) => {
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    fetchImpl: (path, init) => {
      if (path === '/api/ui/prefs') {
        return jsonResponse(200, { ok: true, doc: {}, revision: 1 })
      }
      if (path === '/api/ui/workspaces') {
        return jsonResponse(200, { ok: true, items: [] })
      }
      if (path === '/api/ui/instruction') {
        return jsonResponse(200, { ok: false, code: 'scope-unknown', detail: 'bad scope' })
      }
      if (path === '/api/ui/config') {
        return jsonResponse(500, { ok: false, error: 'boom' })
      }
      if (path === '/api/ui/open') {
        const body = JSON.parse(init.body)
        if (body.kind === 'node') {
          return jsonResponse(200, { ok: false, code: 'dispatch-refused', detail: 'no door' })
        }
        return jsonResponse(200, { ok: true, session: { id: 'sess-1' } })
      }
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
    fetchImpl: (path, init) => {
      if (path === '/api/ui/prefs') {
        if (init && init.method === 'POST') {
          return new Promise((resolve) => {
            confirmWrite = resolve
          })
        }
        return jsonResponse(200, { ok: true, doc: { inboundDoor: true }, revision: 1 })
      }
      if (path === '/api/ui/workspaces') {
        return jsonResponse(200, { ok: true, items: [] })
      }
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
    fetchImpl: (path, init) => {
      if (path === '/api/ui/prefs') {
        if (init && init.method === 'POST') {
          return jsonResponse(500, { ok: false, error: 'boom' })
        }
        return jsonResponse(200, { ok: true, doc: { inboundDoor: true }, revision: 1 })
      }
      if (path === '/api/ui/workspaces') {
        return jsonResponse(200, { ok: true, items: [] })
      }
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
    fetchImpl: (path) => {
      if (path === '/api/ui/prefs') {
        return jsonResponse(200, {
          ok: true,
          doc: {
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
          revision: 3,
        })
      }
      if (path === '/api/ui/workspaces') {
        return jsonResponse(200, { ok: true, items: [] })
      }
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
    fetchImpl: (path, init) => {
      if (path === '/api/ui/prefs') {
        if (init && init.method === 'POST') {
          const payload = JSON.parse(init.body)
          posted.push(payload)
          return jsonResponse(200, {
            ok: true,
            doc: { [payload.field]: payload.value },
            revision: posted.length + 1,
          })
        }
        return jsonResponse(200, {
          ok: true,
          doc: { pinnedTabs: ['overview', 'nodes', 'spark', 42, 'issue'] },
          revision: 1,
        })
      }
      if (path === '/api/ui/workspaces') {
        return jsonResponse(200, { ok: true, items: [] })
      }
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
    fetchImpl: (path) => {
      if (path === '/api/ui/prefs') {
        return jsonResponse(200, { ok: true, doc: { pinnedTabs: 'bad' }, revision: 1 })
      }
      if (path === '/api/ui/workspaces') {
        return jsonResponse(200, { ok: true, items: [] })
      }
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
  })
  assert.ok(badSandbox.mounted)
  assert.deepEqual([...badSandbox.mounted.prefs.getSnapshot().prefs.pinned], ['overview', 'nodes', 'issue'])
})

test('shell wires openSession to window.sidecar.ui.toggleConversation and loads /api/ui/sessions into sessions and knownSessions', async (t) => {
  const toggled = []
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/demo/dsh-superworker']),
    toggleConversation: (id) => toggled.push(id),
    fetchImpl: (path) => {
      if (path === '/api/ui/prefs') return jsonResponse(200, { ok: true, doc: {}, revision: 0 })
      if (path === '/api/ui/workspaces') return jsonResponse(200, { ok: true, items: [] })
      if (path === '/api/ui/sessions') {
        return jsonResponse(200, {
          ok: true,
          sessions: {
            ids: ['conv-123'],
            byId: { 'conv-123': { id: 'conv-123', running: true, displayTitle: 'Test Session' } },
          },
        })
      }
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
    fetchImpl: (path) => {
      if (path === '/api/ui/prefs') return jsonResponse(200, { ok: true, doc: {}, revision: 0 })
      if (path === '/api/ui/workspaces') return jsonResponse(200, { ok: true, items: [] })
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
    fetchImpl: (path, init) => {
      if (path === '/api/ui/prefs') {
        if (init && init.method === 'POST') {
          const payload = JSON.parse(init.body)
          posted.push(payload)
          return jsonResponse(200, { ok: true, doc: { [payload.field]: payload.value }, revision: posted.length + 1 })
        }
        return jsonResponse(200, { ok: true, doc: {}, revision: 1 })
      }
      if (path === '/api/ui/workspaces') return jsonResponse(200, { ok: true, items: [] })
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
    fetchImpl: (path) => {
      if (path === '/api/ui/prefs') return jsonResponse(200, { ok: true, doc: {}, revision: 0 })
      if (path === '/api/ui/workspaces') return jsonResponse(200, { ok: true, items: [] })
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
    fetchImpl: (path) => {
      if (path === '/api/ui/prefs') return jsonResponse(200, { ok: true, doc: {}, revision: 0 })
      if (path === '/api/ui/workspaces') return jsonResponse(200, { ok: true, items: [] })
      if (path === '/api/ui/sessions') {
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
      }
      if (path.startsWith('/api/ui/frame')) {
        return jsonResponse(200, {
          ok: true,
          version: 'v1',
          frame: { workspaceRoot: 'c:/Users/demo/dsh-superworker', at: 1, reading: { state: 'records' }, sessions: { notes: {} } },
        })
      }
      return jsonResponse(404, { ok: false, error: 'not_found' })
    },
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
