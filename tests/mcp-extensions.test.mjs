import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createToolHandler } from '../mcp/shared/server.mjs'
import { createRecordReader } from '../mcp/shared/ledger-reading.mjs'
import { workspaceOf } from './helpers/workspace.mjs'

/**
 * The optional extension surface of the shared stdio server: extra app-facing tool declarations
 * and calls, resource list and read, and the capabilities that follow them. Locked invariants —
 * the default server keeps the exact original single-tool face; a declared tool's app-visible
 * metadata travels verbatim; a call origin (`_meta.threadId`) reaches the host only through the
 * request envelope, never through tool arguments; empty-object calls work; the normal tool keeps
 * working on the same connection; resource reads stay short requests with no wait-for-change
 * method; and a host panel extension can read a real ledger through the portable module.
 */

const VENDOR_ROOT = fileURLToPath(new URL('../sidecars/superworker/vendor/superworker-core', import.meta.url))

const call = (handle, id, method, params = {}) => handle({ jsonrpc: '2.0', id, method, params })

function stubCallTool(text = 'normal-tool-ok') {
  const calls = []
  const fn = async (input) => {
    calls.push(input)
    return { content: [{ type: 'text', text }] }
  }
  fn.calls = calls
  return fn
}

const PANEL_TOOL = {
  name: 'panel_snapshot',
  title: 'SuperWorker Lab',
  description: 'Read the bundled panel sample.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  _meta: { ui: { visibility: ['app'] } },
}

const PANEL_RESOURCE_URI = 'ui://sw-panel-lab/exp3'

test('without extensions the shared stdio server keeps the original single-tool face', async () => {
  const callTool = stubCallTool()
  const handle = createToolHandler({ serverInfo: { name: 't', version: '0' }, vendorRoot: VENDOR_ROOT, callTool })

  const init = await call(handle, 1, 'initialize', { protocolVersion: '2025-03-26', capabilities: {} })
  assert.deepEqual(init.result.capabilities, { tools: {} }, 'no resources capability is advertised by default')

  const list = await call(handle, 2, 'tools/list', {})
  assert.equal(list.result.tools.length, 1)
  assert.equal(list.result.tools[0].name, 'superworker')
  assert.deepEqual(Object.keys(list.result.tools[0].inputSchema.properties), ['word', 'args', 'help', 'cwd'])

  /* The resource methods stay unknown methods with the original message, not an empty answer. */
  for (const [method, params] of [['resources/list', {}], ['resources/read', { uri: 'ui://x' }], ['resources/templates/list', {}]]) {
    const res = await call(handle, 'r', method, params)
    assert.equal(res.error?.code, -32601)
    assert.equal(res.error.message, `Method not found: ${method}`)
  }

  /* Notifications (no id) answer nothing; request ids travel back untouched in their own type. */
  assert.equal(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null)
  const byString = await call(handle, 'str-id-1', 'ping')
  assert.equal(byString.id, 'str-id-1')
  assert.deepEqual(byString.result, {})

  /* The base tool still flows through the host handler (a cwd-free word, no cwd required). */
  const tool = await call(handle, 3, 'tools/call', { name: 'superworker', arguments: { word: 'version' } })
  assert.equal(tool.result.content[0].text, 'normal-tool-ok')
  assert.deepEqual(callTool.calls[0].argv, ['version'])
})

test('with extensions the server carries app tool metadata, empty calls, and the raw request metadata', async () => {
  const appCalls = []
  const handle = createToolHandler({
    serverInfo: { name: 't', version: '0' },
    vendorRoot: VENDOR_ROOT,
    callTool: stubCallTool(),
    extensions: {
      tools: [PANEL_TOOL],
      callTool: async (input) => {
        appCalls.push(input)
        return { content: [{ type: 'text', text: 'app-ok' }], structuredContent: { threadId: input.meta?.threadId ?? null } }
      },
      resources: {
        list: async () => [{ uri: PANEL_RESOURCE_URI, name: 'SuperWorker Lab', mimeType: 'text/html;profile=mcp-app' }],
        read: async ({ uri }) => uri === PANEL_RESOURCE_URI
          ? { contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: '<p>panel</p>' }] }
          : null,
      },
    },
  })

  const init = await call(handle, 1, 'initialize', {})
  assert.deepEqual(init.result.capabilities, { tools: {}, resources: {} })

  const list = await call(handle, 2, 'tools/list', {})
  assert.equal(list.result.tools.length, 2)
  assert.equal(list.result.tools[0].name, 'superworker')
  assert.deepEqual(list.result.tools[1], PANEL_TOOL, 'the declaration, app-visible _meta included, travels verbatim')

  /* An app tool takes an empty-object call, and the origin arrives only from the envelope. */
  const snap = await call(handle, 3, 'tools/call', { name: 'panel_snapshot', arguments: {}, _meta: { threadId: 'thread-9' } })
  assert.deepEqual(appCalls[0], { name: 'panel_snapshot', arguments: {}, meta: { threadId: 'thread-9' } })
  assert.deepEqual(snap.result.structuredContent, { threadId: 'thread-9' })

  /* Tool arguments are payload data, never the origin: a fake `_meta` inside arguments stays
   * arguments, and an absent envelope `_meta` reads as no metadata at all. */
  const spoof = await call(handle, 4, 'tools/call', { name: 'panel_snapshot', arguments: { _meta: { threadId: 'fake' } } })
  assert.deepEqual(appCalls[1].arguments, { _meta: { threadId: 'fake' } })
  assert.equal(appCalls[1].meta, undefined)
  assert.deepEqual(spoof.result.structuredContent, { threadId: null })
  const both = await call(handle, 5, 'tools/call', {
    name: 'panel_snapshot',
    arguments: { _meta: { threadId: 'fake' } },
    _meta: { threadId: 'real' },
  })
  assert.deepEqual(both.result.structuredContent, { threadId: 'real' }, 'the envelope origin wins over any argument-borne lookalike')

  /* An undeclared tool is still the original unknown-tool error, not an app call. */
  const unknown = await call(handle, 6, 'tools/call', { name: 'not-a-tool', arguments: {} })
  assert.equal(unknown.result.isError, true)
  assert.equal(unknown.result.content[0].text, 'Unknown tool: not-a-tool')
  assert.equal(appCalls.length, 3)

  /* The normal tool still works on the same connection after the app calls. */
  const normal = await call(handle, 7, 'tools/call', { name: 'superworker', arguments: { word: 'version' } })
  assert.equal(normal.result.content[0].text, 'normal-tool-ok')

  /* The resource methods answer from the host's lists, and unknown URIs refuse by name. */
  const listed = await call(handle, 8, 'resources/list', {})
  assert.deepEqual(listed.result.resources, [{ uri: PANEL_RESOURCE_URI, name: 'SuperWorker Lab', mimeType: 'text/html;profile=mcp-app' }])
  const templates = await call(handle, 9, 'resources/templates/list', {})
  assert.deepEqual(templates.result, { resourceTemplates: [] })
  const page = await call(handle, 10, 'resources/read', { uri: PANEL_RESOURCE_URI })
  assert.deepEqual(page.result.contents, [{ uri: PANEL_RESOURCE_URI, mimeType: 'text/html;profile=mcp-app', text: '<p>panel</p>' }])
  const missing = await call(handle, 11, 'resources/read', { uri: 'ui://sw-panel-lab/other' })
  assert.equal(missing.error?.code, -32602)
  assert.equal(missing.error.message, 'Unknown resource')

  /* Short-request semantics: no wait-for-change road exists, extension or not. */
  const subscribe = await call(handle, 12, 'resources/subscribe', { uri: PANEL_RESOURCE_URI })
  assert.equal(subscribe.error?.code, -32601)
  assert.equal(subscribe.error.message, 'Method not found: resources/subscribe')
})

test('capabilities follow exactly what the entrypoint declares', async () => {
  const toolsOnly = createToolHandler({
    serverInfo: { name: 't', version: '0' },
    vendorRoot: VENDOR_ROOT,
    callTool: stubCallTool(),
    extensions: { tools: [PANEL_TOOL], callTool: async () => ({ content: [] }) },
  })
  assert.deepEqual((await call(toolsOnly, 1, 'initialize', {})).result.capabilities, { tools: {} })
  assert.equal((await call(toolsOnly, 2, 'tools/list', {})).result.tools.length, 2)
  assert.equal((await call(toolsOnly, 3, 'resources/list', {})).error?.code, -32601)

  const resourcesOnly = createToolHandler({
    serverInfo: { name: 't', version: '0' },
    vendorRoot: VENDOR_ROOT,
    callTool: stubCallTool(),
    extensions: { resources: { list: async () => [], read: async () => null } },
  })
  assert.deepEqual((await call(resourcesOnly, 1, 'initialize', {})).result.capabilities, { tools: {}, resources: {} })
  assert.deepEqual((await call(resourcesOnly, 2, 'resources/list', {})).result, { resources: [] })
  assert.equal((await call(resourcesOnly, 3, 'resources/read', { uri: 'ui://none' })).error?.code, -32602)
})

test('a host panel extension reads a real ledger through the portable module', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-mcp-ext-'))
  try {
    const { project, engine } = await workspaceOf(root, 'panel')
    const node = await engine.ledger.dag.add({ title: 'panel probe' })
    await engine.ledger.cycles.start({ id: 'c1', title: 'C1', nodes: [node.id] })
    const reader = createRecordReader({ vendorRoot: VENDOR_ROOT })
    const handle = createToolHandler({
      serverInfo: { name: 't', version: '0' },
      vendorRoot: VENDOR_ROOT,
      callTool: stubCallTool(),
      extensions: {
        tools: [{
          name: 'panel_snapshot',
          description: 'Read-only ledger snapshot.',
          inputSchema: { type: 'object', properties: {}, additionalProperties: false },
          _meta: { ui: { visibility: ['app'] } },
        }],
        callTool: async ({ meta }) => {
          const reading = await reader.reading(project)
          return { structuredContent: { nodes: Object.keys(reading.nodes).length, cycles: reading.cycles.map((c) => c.id), threadId: meta?.threadId ?? null } }
        },
        resources: {
          list: async () => [{ uri: 'ui://sw/panel', name: 'SuperWorker Panel', mimeType: 'text/html;profile=mcp-app' }],
          read: async ({ uri }) => uri === 'ui://sw/panel'
            ? { contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: '<!doctype html>' }] }
            : null,
        },
      },
    })

    const snap = await call(handle, 1, 'tools/call', { name: 'panel_snapshot', arguments: {}, _meta: { threadId: 't-1' } })
    assert.deepEqual(snap.result.structuredContent, { nodes: 1, cycles: ['c1'], threadId: 't-1' })

    const page = await call(handle, 2, 'resources/read', { uri: 'ui://sw/panel', _meta: { threadId: 't-1' } })
    assert.deepEqual(page.result.contents, [{ uri: 'ui://sw/panel', mimeType: 'text/html;profile=mcp-app', text: '<!doctype html>' }])

    /* A re-read of an unchanged resource answers at once: the read is one short request, it does
     * not park waiting for a change (the browser-side pacing stays the host page's own business). */
    const startedAt = Date.now()
    const again = await call(handle, 3, 'resources/read', { uri: 'ui://sw/panel' })
    assert.equal(again.result.contents[0].text, '<!doctype html>')
    assert.ok(Date.now() - startedAt < 5000, 'the second read returned without waiting for any change')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
