import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createMcpHandler } from '../mcp/superworker-mcp.mjs'
import { createAgentApiExecutor } from '../sidecars/superworker/executor-agentapi.mjs'

test('createAgentApiExecutor uses defaultModelOf when explicit model is omitted, and prefers explicit model', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ag-sw-default-model-'))
  const logFile = join(dir, 'args.log')
  const fakeBin = join(dir, 'fake-agentapi.mjs')
  const wrapper = process.platform === 'win32' ? join(dir, 'fake-agentapi.cmd') : join(dir, 'fake-agentapi.sh')
  try {
    await writeFile(
      fakeBin,
      `import { appendFileSync } from 'node:fs'\nappendFileSync(${JSON.stringify(logFile)}, JSON.stringify(process.argv.slice(2)) + '\\n')\nconsole.log(JSON.stringify({ conversationId: '11111111-1111-4111-8111-111111111111' }))\n`,
      'utf8',
    )
    if (process.platform === 'win32') {
      await writeFile(wrapper, `@echo off\r\n"${process.execPath}" ${fakeBin} %*\r\n`, 'utf8')
    } else {
      await writeFile(wrapper, `#!/bin/sh\nexec "${process.execPath}" "${fakeBin}" "$@"\n`, { mode: 0o755 })
    }

    let currentDefault = 'gemini-4-hydrogen-tiered-high'
    const executor = createAgentApiExecutor({
      agentApiPath: wrapper,
      defaultModelOf: () => currentDefault,
    })

    const r1 = await executor.create({ project: dir, prompt: 'hello' })
    assert.equal(r1.ok, true)

    const r2 = await executor.create({ project: dir, prompt: 'hello2', model: 'flash_lite' })
    assert.equal(r2.ok, true)

    currentDefault = null
    const r3 = await executor.create({ project: dir, prompt: 'hello3' })
    assert.equal(r3.ok, true)

    const { readFile } = await import('node:fs/promises')
    const lines = (await readFile(logFile, 'utf8')).trim().split('\n').map((l) => JSON.parse(l))
    assert.deepEqual(lines[0], ['new-conversation', '--model=gemini-4-hydrogen-tiered-high', 'hello'])
    assert.deepEqual(lines[1], ['new-conversation', '--model=flash_lite', 'hello2'])
    assert.deepEqual(lines[2], ['new-conversation', 'hello3'])
  } finally {
    await rm(dir, { recursive: true, force: true })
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
