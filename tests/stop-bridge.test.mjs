import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { conductDiscoveryCandidates, handleStopPayload, readDiscovery } from '../hooks/stop-bridge.mjs'

const HOOK_SCRIPT = fileURLToPath(new URL('../hooks/stop-bridge.mjs', import.meta.url))

async function writeStopDiscovery(root, discovery) {
  const metaDir = join(root, '.superworker', 'meta')
  await mkdir(metaDir, { recursive: true })
  await writeFile(join(metaDir, 'stop-callback.json'), JSON.stringify(discovery), 'utf8')
}

async function startStubBridge(handler) {
  const requests = []
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8')
      const entry = {
        method: req.method,
        url: req.url,
        cookie: req.headers.cookie,
        body: text.length > 0 ? JSON.parse(text) : null,
      }
      requests.push(entry)
      handler(entry, res)
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  return {
    port: address.port,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

function runHookCli(stdinObj) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [HOOK_SCRIPT], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (d) => {
      stdout += d
    })
    child.stderr.on('data', (d) => {
      stderr += d
    })
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, stdout, stderr }))
    child.stdin.end(typeof stdinObj === 'string' ? stdinObj : JSON.stringify(stdinObj))
  })
}

test('readDiscovery validates kind, port, path, cookie, token', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-discovery-'))
  try {
    assert.equal(await readDiscovery(root), null)
    await writeStopDiscovery(root, {
      kind: 'wrong-kind',
      port: 1234,
      path: '/superworker/stop',
      cookie: 'sw_stop',
      token: 'abc',
    })
    assert.equal(await readDiscovery(root), null)

    const valid = {
      kind: 'superworker-stop-callback',
      port: 4321,
      path: '/superworker/stop',
      cookie: 'sw_stop',
      token: 'secret-token',
    }
    await writeStopDiscovery(root, valid)
    assert.deepEqual(await readDiscovery(root), valid)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('fullyIdle !== true never knocks the DSH stop bridge', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-idle-guard-'))
  const bridge = await startStubBridge((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, action: 'settled' }))
  })
  try {
    await writeStopDiscovery(root, {
      kind: 'superworker-stop-callback',
      port: bridge.port,
      path: '/superworker/stop',
      cookie: 'sw_stop',
      token: 'tok-1',
    })
    const results = await handleStopPayload({
      conversationId: 'conv-1',
      fullyIdle: false,
      terminationReason: 'NO_TOOL_CALL',
      workspacePaths: [root],
    })
    assert.deepEqual(results, [])
    assert.equal(bridge.requests.length, 0)
  } finally {
    await bridge.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('fullyIdle === true discovers stop-callback.json, sends Cookie + payload, gets 200', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-knock-'))
  const bridge = await startStubBridge((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, action: 'settled' }))
  })
  try {
    await writeStopDiscovery(root, {
      kind: 'superworker-stop-callback',
      port: bridge.port,
      path: '/superworker/stop',
      cookie: 'sw_stop',
      token: 'tok-xyz',
    })
    const results = await handleStopPayload({
      conversationId: 'conv-42',
      fullyIdle: true,
      terminationReason: 'NO_TOOL_CALL',
      workspacePaths: [root, root],
      cwd: root,
    })
    assert.equal(results.length, 1)
    assert.equal(results[0].status, 200)
    assert.deepEqual(results[0].body, { ok: true, action: 'settled' })
    assert.equal(bridge.requests.length, 1)
    assert.equal(bridge.requests[0].method, 'POST')
    assert.equal(bridge.requests[0].url, '/superworker/stop')
    assert.equal(bridge.requests[0].cookie, 'sw_stop=tok-xyz')
    assert.deepEqual(bridge.requests[0].body, {
      sessionId: 'conv-42',
      fullyIdle: true,
      terminationReason: 'NO_TOOL_CALL',
    })
  } finally {
    await bridge.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('missing discovery file and refused port fail open silently', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-failopen-'))
  try {
    const missing = await runHookCli({
      conversationId: 'conv-missing',
      fullyIdle: true,
      workspacePaths: [root],
    })
    assert.equal(missing.code, 0)
    assert.equal(missing.stdout.trim(), '{}')

    // Bind and immediately close to get an unused port that refuses connections
    const probe = await startStubBridge((_req, res) => res.end())
    const closedPort = probe.port
    await probe.close()

    await writeStopDiscovery(root, {
      kind: 'superworker-stop-callback',
      port: closedPort,
      path: '/superworker/stop',
      cookie: 'sw_stop',
      token: 'tok-closed',
    })
    const refused = await handleStopPayload(
      {
        conversationId: 'conv-refused',
        fullyIdle: true,
        workspacePaths: [root],
      },
      { timeoutMs: 500 },
    )
    assert.equal(refused.length, 1)
    assert.equal(refused[0].ok, false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('CLI child process knocks bridge on stdin Stop event and outputs {}', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-cli-'))
  const bridge = await startStubBridge((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, action: 'settled' }))
  })
  try {
    await writeStopDiscovery(root, {
      kind: 'superworker-stop-callback',
      port: bridge.port,
      path: '/superworker/stop',
      cookie: 'sw_stop',
      token: 'tok-cli',
    })
    const res = await runHookCli({
      conversationId: 'conv-cli-1',
      fullyIdle: true,
      terminationReason: 'NO_TOOL_CALL',
      cwd: root,
    })
    assert.equal(res.code, 0)
    assert.equal(res.stdout.trim(), '{}')
    assert.equal(bridge.requests.length, 1)
    assert.equal(bridge.requests[0].cookie, 'sw_stop=tok-cli')
    assert.equal(bridge.requests[0].body.sessionId, 'conv-cli-1')
  } finally {
    await bridge.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('empty terminationReason is omitted from the stop-bridge POST body', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-empty-reason-'))
  const bridge = await startStubBridge((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, action: 'settled' }))
  })
  try {
    await writeStopDiscovery(root, {
      kind: 'superworker-stop-callback',
      port: bridge.port,
      path: '/superworker/stop',
      cookie: 'sw_stop',
      token: 'tok-empty-reason',
    })
    const results = await handleStopPayload({
      conversationId: 'conv-empty-reason',
      fullyIdle: true,
      terminationReason: '',
      error: '',
      workspacePaths: [root],
    })
    assert.equal(results.length, 1)
    assert.equal(results[0].ok, true)
    assert.equal(bridge.requests.length, 1)
    assert.equal('terminationReason' in bridge.requests[0].body, false)
    assert.equal('error' in bridge.requests[0].body, false)
  } finally {
    await bridge.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('conductDiscoveryCandidates checks hosted plugin_data before local plugin data when env overrides are absent', () => {
  const candidates = conductDiscoveryCandidates({ HOME: '/tmp/ag-home' })
  assert.equal(candidates.length, 2)
  assert.equal(
    candidates[0],
    join('/tmp/ag-home', '.gemini', 'antigravity', 'plugin_data', 'antigravity-superworker', 'conduct-stop.json'),
  )
  assert.match(candidates[1], /data[\\/]conduct-stop\.json$/)
})
