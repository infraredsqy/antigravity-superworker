import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createMcpHandler } from '../mcp/superworker-mcp.mjs'

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const MCP_ENTRY = join(REPO_ROOT, 'mcp', 'superworker-mcp.mjs')

function startMcpClient(env = {}) {
  const child = spawn(process.execPath, [MCP_ENTRY], {
    env: { ...process.env, ...env },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  })

  const pending = new Map()
  let stderr = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (chunk) => { stderr += chunk })

  const rl = createInterface({ input: child.stdout, crlfDelay: Infinity })
  rl.on('line', (line) => {
    const text = line.trim()
    if (!text) return
    let msg
    try {
      msg = JSON.parse(text)
    } catch {
      /* A non-JSON stdout line is the regression signal itself: keep it in the stderr capture so a
         timeout or failure names it, instead of a bare parse error crashing the whole test run. */
      stderr += `[stdout non-JSON line] ${text}\n`
      return
    }
    const entry = pending.get(msg.id)
    if (entry) {
      pending.delete(msg.id)
      entry.resolve(msg)
    }
  })

  let nextId = 1
  function request(method, params = {}) {
    const id = nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new Error(`Timed out waiting for response to ${method} (id=${id}). stderr: ${stderr}`))
      }, 10000)
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer)
          resolve(msg)
        },
      })
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    })
  }

  function notify(method, params = {}) {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`)
  }

  async function close() {
    rl.close()
    child.stdin.end()
    await new Promise((resolve) => {
      child.once('close', resolve)
      setTimeout(() => {
        child.kill()
        resolve()
      }, 2000)
    })
  }

  return { request, notify, close, getStderr: () => stderr }
}

test('superworker stdio MCP server answers every scenario over one spawned client', async (t) => {
  const home = await mkdtemp(join(tmpdir(), 'ag-sw-mcp-home-'))
  const workspace = await mkdtemp(join(tmpdir(), 'ag-sw-mcp-ws-'))
  const client = startMcpClient({ HOME: home, USERPROFILE: home })

  try {
    // 1. Handshake & tools/list
    await t.test('handshake: initialize, ping, and the one declared tool', async () => {
      const initResp = await client.request('initialize', {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'test-client', version: '1.0.0' },
      })
      assert.equal(initResp.result.protocolVersion, '2025-03-26')
      assert.equal(initResp.result.serverInfo.name, 'antigravity-superworker')
      /* The MCP self-report is same-sourced with the plugin manifest's own version string. */
      const manifest = JSON.parse(await readFile(join(REPO_ROOT, 'plugin.json'), 'utf8'))
      assert.equal(initResp.result.serverInfo.version, manifest.version)

      client.notify('notifications/initialized')

      const pingResp = await client.request('ping')
      assert.deepEqual(pingResp.result, {})

      const listResp = await client.request('tools/list')
      assert.equal(listResp.result.tools.length, 1)
      const tool = listResp.result.tools[0]
      assert.equal(tool.name, 'superworker')
      assert.ok(tool.description.length > 0 && tool.description.length <= 450)
      assert.deepEqual(Object.keys(tool.inputSchema.properties), ['word', 'args', 'help', 'cwd'])
      assert.equal(tool.inputSchema.additionalProperties, false)
    })

    // 2. Help index without cwd
    await t.test('help index answers without cwd', async () => {
      const helpResp = await client.request('tools/call', {
        name: 'superworker',
        arguments: { help: true },
      })
      assert.notEqual(helpResp.result.isError, true)
      assert.match(helpResp.result.content[0].text, /dag/i)
    })

    // 3. Exact command help page (`dag list --help`) without cwd
    await t.test('exact command help page (dag list --help) answers without cwd', async () => {
      const dagHelpResp = await client.request('tools/call', {
        name: 'superworker',
        arguments: { word: 'dag', args: ['list'], help: true },
      })
      assert.notEqual(dagHelpResp.result.isError, true)
      assert.match(dagHelpResp.result.content[0].text, /dag list/i)
    })

    // 4. Workspace-scoped command rejects missing or relative cwd
    await t.test('workspace-scoped command rejects missing or relative cwd', async () => {
      const missingCwdResp = await client.request('tools/call', {
        name: 'superworker',
        arguments: { word: 'dag', args: ['list'] },
      })
      assert.equal(missingCwdResp.result.isError, true)
      assert.match(missingCwdResp.result.content[0].text, /cwd.*absolute/i)

      const relativeCwdResp = await client.request('tools/call', {
        name: 'superworker',
        arguments: { word: 'dag', args: ['list'], cwd: 'relative/path' },
      })
      assert.equal(relativeCwdResp.result.isError, true)
      assert.match(relativeCwdResp.result.content[0].text, /cwd.*absolute/i)
    })

    // 5. Workspace init & dag list with absolute cwd
    await t.test('workspace init lands .superworker and dag list answers with an absolute cwd', async () => {
      const initWsResp = await client.request('tools/call', {
        name: 'superworker',
        arguments: { word: 'init', args: [], cwd: workspace },
      })
      assert.notEqual(initWsResp.result.isError, true, initWsResp.result.content[0].text)
      assert.ok(existsSync(join(workspace, '.superworker')), '.superworker directory should be created')

      const dagListResp = await client.request('tools/call', {
        name: 'superworker',
        arguments: { word: 'dag', args: ['list'], cwd: workspace },
      })
      assert.notEqual(dagListResp.result.isError, true, dagListResp.result.content[0].text)
    })

    // 6. Invalid subcommand returns isError: true with exit code
    await t.test('invalid subcommand returns isError with the exit code', async () => {
      const badCmdResp = await client.request('tools/call', {
        name: 'superworker',
        arguments: { word: 'dag', args: ['nonexistent-verb'], cwd: workspace },
      })
      assert.equal(badCmdResp.result.isError, true)
      assert.match(badCmdResp.result.content[0].text, /\(exit code \d+\)/)
    })

    await t.test('the server stderr stays silent through every scenario', async () => {
      assert.equal(client.getStderr(), '')
    })
  } finally {
    await client.close()
    await rm(home, { recursive: true, force: true })
    await rm(workspace, { recursive: true, force: true })
  }
})

test('MCP hosts runs without cwd, and advance/dispatch delegate to live local sidecar', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ag-sw-mcp-delegate-'))
  const dataDir = join(dir, 'plugin_data', 'antigravity-superworker')
  const project = join(dir, 'proj')
  await mkdir(dataDir, { recursive: true })
  await mkdir(project, { recursive: true })

  const calls = []
  const token = 'mcp-delegate-token-123456'
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const body = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null
      calls.push({ url: req.url, auth: req.headers.authorization, body })
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: true, protocolVersion: '1', action: 'opened', plan: 'dispatch', host: 'antigravity', cycle: 'c1' }))
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port

  const prevDiscovery = process.env.SW_SIDECAR_DISCOVERY_FILE
  const discoveryFile = join(dataDir, 'sidecar-discovery.json')
  try {
    await writeFile(
      discoveryFile,
      JSON.stringify({
        kind: 'superworker-sidecar',
        plugin: 'antigravity-superworker',
        protocolVersion: '1',
        pid: process.pid,
        port,
        host: '127.0.0.1',
        token,
        startedAt: '2026-12-15T00:00:00Z',
      }),
      'utf8',
    )
    process.env.SW_SIDECAR_DISCOVERY_FILE = discoveryFile

    const handle = createMcpHandler({ homeDir: dir })

    const hostsRes = await handle({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'superworker', arguments: { word: 'hosts', args: ['--json'] } },
    })
    assert.notEqual(hostsRes.result.isError, true)
    assert.ok(hostsRes.result.content[0].text.includes('"hosts"'))

    const advRes = await handle({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'superworker', arguments: { word: 'advance', args: ['--cycle', 'c1'], cwd: project } },
    })
    assert.notEqual(advRes.result.isError, true)
    const conductCalls = calls.filter((c) => c.url.startsWith('/conduct/'))
    assert.equal(conductCalls[0].url, '/conduct/advance')
    assert.equal(conductCalls[0].auth, `Bearer ${token}`)
    assert.deepEqual(conductCalls[0].body, { root: project, cycle: 'c1' })

    const dispRes = await handle({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'superworker', arguments: { word: 'dispatch', args: ['c1', 'n1', '--model', 'flash', '--host', 'antigravity'], cwd: project } },
    })
    assert.notEqual(dispRes.result.isError, true)
    const conductCalls2 = calls.filter((c) => c.url.startsWith('/conduct/'))
    assert.equal(conductCalls2[1].url, '/conduct/dispatch')
    assert.deepEqual(conductCalls2[1].body, { root: project, cycle: 'c1', node: 'n1', model: 'flash', host: 'antigravity' })
  } finally {
    if (prevDiscovery === undefined) delete process.env.SW_SIDECAR_DISCOVERY_FILE
    else process.env.SW_SIDECAR_DISCOVERY_FILE = prevDiscovery
    server.close()
    await rm(dir, { recursive: true, force: true })
  }
})

test('MCP conduct with explicit --cycle: the node positional survives, and the explicit cycle wins', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ag-sw-mcp-cycle-'))
  const dataDir = join(dir, 'plugin_data', 'antigravity-superworker')
  const project = join(dir, 'proj')
  await mkdir(dataDir, { recursive: true })
  await mkdir(project, { recursive: true })

  const calls = []
  const token = 'mcp-explicit-cycle-token-01'
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const body = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null
      calls.push({ url: req.url, body })
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: true, action: 'settled', plan: 'dispatch', cycle: 'c1' }))
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port

  const prevDiscovery = process.env.SW_SIDECAR_DISCOVERY_FILE
  const discoveryFile = join(dataDir, 'sidecar-discovery.json')
  try {
    await writeFile(
      discoveryFile,
      JSON.stringify({ kind: 'superworker-sidecar', pid: process.pid, port, host: '127.0.0.1', token }),
      'utf8',
    )
    process.env.SW_SIDECAR_DISCOVERY_FILE = discoveryFile

    const handle = createMcpHandler({ homeDir: dir })

    /* Two positionals plus an explicit --cycle: before the fix the node positional was mis-read
       as positionals[0] — the cycle name — once the flag filled the cycle slot. */
    const dispRes = await handle({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'superworker', arguments: { word: 'dispatch', args: ['c1', 'n1', '--cycle', 'c1', '--model', 'flash'], cwd: project } },
    })
    assert.notEqual(dispRes.result.isError, true)
    const conductCalls = calls.filter((c) => c.url.startsWith('/conduct/'))
    assert.equal(conductCalls[0].url, '/conduct/dispatch')
    assert.deepEqual(conductCalls[0].body, { root: project, cycle: 'c1', node: 'n1', model: 'flash' })

    /* An advance positional cannot displace an explicit --cycle. */
    const advRes = await handle({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'superworker', arguments: { word: 'advance', args: ['c2', '--cycle', 'c1'], cwd: project } },
    })
    assert.notEqual(advRes.result.isError, true)
    const conductCalls2 = calls.filter((c) => c.url.startsWith('/conduct/'))
    assert.equal(conductCalls2[1].url, '/conduct/advance')
    assert.deepEqual(conductCalls2[1].body, { root: project, cycle: 'c1' })
  } finally {
    if (prevDiscovery === undefined) delete process.env.SW_SIDECAR_DISCOVERY_FILE
    else process.env.SW_SIDECAR_DISCOVERY_FILE = prevDiscovery
    server.close()
    await rm(dir, { recursive: true, force: true })
  }
})
