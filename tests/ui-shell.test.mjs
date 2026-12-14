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

async function mountShellSandbox(t, { getWorkspaceUris, onWorkspaceChange, fetchImpl }) {
  const source = await readFile(SHELL_PATH, 'utf8')
  let mountedProps = null
  const timers = new Set()

  const windowObj = {
    SuperworkerUI: {
      DEFAULT_PREFS: { compact: false },
      PANEL_PREF_FIELDS: { compact: 'compact' },
      NO_WINDOWS: { kind: 'none' },
      mountSuperworkerPanel(props) {
        mountedProps = props
      },
    },
    sidecar: {
      fetch: fetchImpl,
      getWorkspaceUris,
      onWorkspaceChange,
    },
  }

  const context = {
    window: windowObj,
    document: {
      readyState: 'complete',
      getElementById(id) {
        return id === 'superworker-root' ? { id } : null
      },
      addEventListener() {},
    },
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
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/inf_NAS/dsh-superworker']),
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
            { path: 'C:\\Users\\inf_NAS\\dsh-superworker', title: 'dsh-superworker', sessionIds: ['s1'] },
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
  assert.equal(items[0].path, 'c:/Users/inf_NAS/dsh-superworker')
  assert.deepEqual([...items[0].sessionIds], ['antigravity', 's1'])
  assert.equal(sandbox.mounted.knownSessions.has('antigravity'), true)

  let notifications = 0
  sandbox.mounted.workspaces.subscribe(() => {
    notifications += 1
  })
  assert.equal(typeof changeListener, 'function')
  changeListener(['file:///c%3A/Users/inf_NAS/other-repo'])
  await flushMicrotasks()

  assert.equal(notifications, 1, 'onWorkspaceChange updates snapshot and notifies subscribers')
  const updated = sandbox.mounted.workspaces.getSnapshot().items
  assert.equal(updated.length, 2)
  assert.equal(updated[0].path, 'c:/Users/inf_NAS/other-repo')
  assert.deepEqual([...updated[0].sessionIds], ['antigravity'])
  assert.equal(updated[1].path, 'C:\\Users\\inf_NAS\\dsh-superworker')
})

test('port write and open endpoints preserve Outcome code and detail on HTTP 200 refusals and map HTTP errors to tool-refused', async (t) => {
  const sandbox = await mountShellSandbox(t, {
    getWorkspaceUris: () => Promise.resolve(['file:///c%3A/Users/inf_NAS/dsh-superworker']),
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

  const sayOutcome = JSON.parse(JSON.stringify(await port.say('antigravity', 'c:/Users/inf_NAS/dsh-superworker', 'hello', 'bad')))
  assert.deepEqual(sayOutcome, { ok: false, code: 'scope-unknown', detail: 'bad scope' })

  const openRefused = JSON.parse(JSON.stringify(await port.openNodeSession('antigravity', 'c:/Users/inf_NAS/dsh-superworker', 'c1', 'n1')))
  assert.deepEqual(openRefused, { ok: false, code: 'dispatch-refused', detail: 'no door' })

  const openOk = JSON.parse(JSON.stringify(await port.consultRoute('antigravity', 'c:/Users/inf_NAS/dsh-superworker')))
  assert.deepEqual(openOk, { ok: true, text: '', session: { id: 'sess-1' } })

  const configErr = JSON.parse(JSON.stringify(await port.setConfig('antigravity', 'c:/Users/inf_NAS/dsh-superworker', 'k', 'v')))
  assert.deepEqual(configErr, { ok: false, code: 'tool-refused', detail: 'boom' })
})
