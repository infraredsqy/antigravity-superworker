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
import { argvOf, createMcpHandler } from '../mcp/superworker-mcp.mjs'
import { open } from '../sidecars/superworker/vendor/superworker-core/dist/index.mjs'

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

test('compound names preserve argument boundaries and help without parsing a command line', () => {
  const args = ['--text', 'hello  world', '"quoted"', '']
  assert.deepEqual(argvOf({ word: 'instruction add', args }), ['instruction', 'add', ...args])
  assert.deepEqual(argvOf({ word: 'config describe', args: ['-h'], help: true }), ['config', 'describe', '-h'])
  assert.deepEqual(argvOf({ word: 'dispatch c1' }, { dispatch: {} }), ['dispatch c1'])
  assert.deepEqual(argvOf({ word: 'advance --cycle c1' }), ['advance --cycle c1'])
})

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

    await t.test('compound words use the same plugin keys and plugin commands as split argv', async () => {
      const call = async (word, args) => {
        const response = await client.request('tools/call', {
          name: 'superworker', arguments: { cwd: workspace, word, args },
        })
        assert.notEqual(response.result.isError, true, response.result.content[0].text)
        return response.result.content[0].text
      }
      const keys = ['code', 'test_tier', 'doc_sync']
      const config = await call('config', ['describe', ...keys])
      for (const key of keys) assert.ok(config.includes(key))
      assert.equal(await call('config describe', keys), config)
      const text = 'preserve  --flags and spaces'
      await call('instruction add', ['--text', text])
      const listing = await call('instruction', ['list'])
      assert.ok(listing.includes(text), listing)
      assert.equal(await call('instruction list', []), listing)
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
      if (body?.host === 'codex') {
        res.end(JSON.stringify({ ok: true, host: 'codex', action: 'opened', session: 'test-thread' }))
        return
      }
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
    const codex = await handle({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'superworker', arguments: {
        word: 'dispatch', args: ['c1', 'n2', '--model', 'test-model', '--host', 'codex', '--effort', 'high'], cwd: project,
      } },
    })
    assert.equal(codex.result.content[0].text, 'dispatch: opened (host=codex)')
    assert.deepEqual(calls.at(-1).body, {
      root: project, cycle: 'c1', node: 'n2', model: 'test-model', host: 'codex', effort: 'high',
    })
  } finally {
    if (prevDiscovery === undefined) delete process.env.SW_SIDECAR_DISCOVERY_FILE
    else process.env.SW_SIDECAR_DISCOVERY_FILE = prevDiscovery
    server.close()
    await rm(dir, { recursive: true, force: true })
  }
})

test('MCP cycle preflight probes the target host through the hosts probe', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-mcp-preflight-'))
  const project = join(root, 'proj')
  const home = join(root, 'home')
  await mkdir(project, { recursive: true })
  await mkdir(home, { recursive: true })

  /* The record side: one line holding one node routed to dsh. */
  const setup = open(project, { homeDir: home })
  await setup.ledger.init()
  const node = await setup.ledger.dag.add({ title: 'dsh work' })
  await setup.config.set('host', 'dsh', { node: node.id })
  await setup.ledger.cycles.start({ id: 'c1', title: 'C1', nodes: [node.id] })

  /* The live dsh door: /health answers for this pid; /models serves the catalog (counted). */
  const modelsCalls = []
  const doorServer = http.createServer((req, res) => {
    if (req.url === '/models') {
      modelsCalls.push(req.url)
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({
        ok: true,
        host: 'dsh',
        defaultModel: { id: 'm1', label: 'M1' },
        models: [{ id: 'm1', label: 'M1' }, { id: 'm2', label: 'M2' }],
        complete: true,
      }))
      return
    }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ ok: true, pid: process.pid, host: 'dsh', requireExplicitModel: true }))
  })
  await new Promise((resolve) => doorServer.listen(0, '127.0.0.1', resolve))
  const port = doorServer.address().port
  const doorFile = join(root, 'dsh-door.json')
  await writeFile(doorFile, JSON.stringify({
    kind: 'superworker-dsh-door',
    protocolVersion: '1',
    pid: process.pid,
    address: '127.0.0.1',
    port,
    token: 'preflight-door-token-0123456789',
    startedAt: '2026-01-01T00:00:00Z',
  }), 'utf8')

  const savedEnv = {
    SW_DOORS_DIR: process.env.SW_DOORS_DIR,
    SW_DSH_DOOR_FILE: process.env.SW_DSH_DOOR_FILE,
    SW_DSH_DOORS_DIR: process.env.SW_DSH_DOORS_DIR,
    SW_SIDECAR_DISCOVERY_FILE: process.env.SW_SIDECAR_DISCOVERY_FILE,
  }
  const handle = createMcpHandler({ homeDir: home })
  const call = () =>
    handle({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'superworker', arguments: { word: 'cycle', args: ['preflight', 'c1', '--json'], cwd: project } },
    })
  const parseReport = (text) => JSON.parse(text.replace(/\(exit code \d+\)\n?$/, '').trim())

  try {
    /* Only the explicit door file exists: discovery is pinned, whatever this machine runs. */
    process.env.SW_DSH_DOOR_FILE = doorFile
    process.env.SW_DSH_DOORS_DIR = join(root, 'no-dsh-doors')
    delete process.env.SW_DOORS_DIR
    delete process.env.SW_SIDECAR_DISCOVERY_FILE

    /* Core checks the catalog even for an empty group of routes and merges
       the host and catalog findings into one block for the affected node. */
    const online = await call()
    assert.equal(online.result.isError, true, online.result.content[0].text)
    const report = parseReport(online.result.content[0].text)
    assert.equal(report.hosts.length, 1)
    assert.equal(report.hosts[0].host, 'dsh')
    assert.equal(report.status, 'block')
    const checks = report.hosts[0].checks
    assert.ok(checks.some((c) => c.check === 'host-reachable' && c.severity === 'ok'))
    assert.equal(checks.some((c) => c.check === 'host-probe-unavailable'), false)
    const missing = checks.filter(c => c.check === 'model-unselected')
    assert.equal(missing.length, 1)
    assert.ok(missing[0].summary.includes(node.id))
    assert.ok(missing[0].remediation)
    assert.deepEqual(modelsCalls.splice(0), ['/models'])

    /* Online with a stated route: the catalog judges it, once. */
    await setup.config.set('model', { dsh: 'provider/m1' }, { project: true })
    const routed = await call()
    const routedReport = parseReport(routed.result.content[0].text)
    const catalog = routedReport.hosts[0].checks.find((c) => c.check === 'model-catalog')
    assert.equal(catalog.severity, 'ok', 'provider/m1 names the served m1')
    assert.equal(modelsCalls.length, 1, 'the catalog was queried once, for the target host only')

    /* Door gone: the launch is blocked and the repair is named. */
    await rm(doorFile, { force: true })
    const offline = await call()
    assert.equal(offline.result.isError, true, 'a blocked preflight refuses the launch')
    const offlineReport = parseReport(offline.result.content[0].text)
    assert.equal(offlineReport.ok, false)
    assert.equal(offlineReport.status, 'block')
    const offlineCheck = offlineReport.hosts[0].checks.find((c) => c.check === 'host-offline')
    assert.equal(offlineCheck.severity, 'block')
    assert.ok(offlineCheck.remediation, 'the block names the repair')
  } finally {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    doorServer.close()
    doorServer.closeAllConnections()
    await rm(root, { recursive: true, force: true })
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

test('MCP roster commands work without a workspace cwd', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ag-sw-mcp-roster-'))
  try {
    const handle = createMcpHandler({ homeDir: dir })

    const setRes = await handle({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'superworker', arguments: { word: 'roster', args: ['set', '--host', 'host-a', '--model', 'm-1', '--note', 'fast daily'] } },
    })
    assert.notEqual(setRes.result.isError, true)

    const listRes = await handle({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'superworker', arguments: { word: 'roster', args: ['list', '--json'] } },
    })
    assert.notEqual(listRes.result.isError, true)
    assert.deepEqual(JSON.parse(listRes.result.content[0].text).entries, [
      { host: 'host-a', model: 'm-1', note: 'fast daily' },
    ])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
