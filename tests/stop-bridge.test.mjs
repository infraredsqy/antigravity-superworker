import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { conductDiscoveryCandidates, handleStopPayload, readConductDiscovery } from '../hooks/stop-bridge.mjs'

const HOOK_SCRIPT = fileURLToPath(new URL('../hooks/stop-bridge.mjs', import.meta.url))

async function startStubConduct(handler) {
  const requests = []
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8')
      const entry = {
        method: req.method,
        url: req.url,
        authorization: req.headers.authorization,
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

test('conductDiscoveryCandidates resolves env overrides and default paths', () => {
  const candidates = conductDiscoveryCandidates({ SW_CONDUCT_DISCOVERY_FILE: 'C:/tmp/custom.json' })
  assert.deepEqual(candidates, ['C:/tmp/custom.json'])
})

test('handleStopPayload knocks local conduct-stop.json only when fullyIdle === true and session is owned', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ag-sw-conduct-stop-'))
  const conductFile = join(dir, 'conduct-stop.json')
  const stub = await startStubConduct((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, action: 'settled' }))
  })
  try {
    await writeFile(
      conductFile,
      JSON.stringify({
        kind: 'superworker-conduct-callback',
        host: '127.0.0.1',
        port: stub.port,
        path: '/conduct/stop',
        auth: 'bearer',
        token: 'tok-local',
        pid: process.pid,
        sessions: ['ag-1'],
      }),
      'utf8',
    )
    assert.ok((await readConductDiscovery(conductFile)) !== null)

    const notIdle = await handleStopPayload({ conversationId: 'ag-1', fullyIdle: false }, { conductFile })
    assert.deepEqual(notIdle, [])
    assert.equal(stub.requests.length, 0)

    const unowned = await handleStopPayload({ conversationId: 'other-1', fullyIdle: true }, { conductFile })
    assert.deepEqual(unowned, [])
    assert.equal(stub.requests.length, 0)

    const owned = await handleStopPayload(
      { conversationId: 'ag-1', fullyIdle: true, terminationReason: 'NO_TOOL_CALL' },
      { conductFile },
    )
    assert.equal(owned.length, 1)
    assert.equal(owned[0].road, 'conduct')
    assert.equal(owned[0].status, 200)
    assert.equal(stub.requests[0].authorization, 'Bearer tok-local')
  } finally {
    await stub.close()
    await rm(dir, { recursive: true, force: true })
  }
})

test('CLI fails open with {} on malformed stdin', async () => {
  const res = await runHookCli('{not json')
  assert.equal(res.code, 0)
  assert.equal(res.stdout.trim(), '{}')
})
