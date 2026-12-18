import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runHookCli } from './helpers/hook-cli.mjs'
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

test('conductDiscoveryCandidates resolves env overrides and default paths', () => {
  const candidates = conductDiscoveryCandidates({ SW_CONDUCT_DISCOVERY_FILE: 'C:/tmp/custom.json' })
  assert.deepEqual(candidates, ['C:/tmp/custom.json'])
})

test('handleStopPayload knocks local conduct-stop.json only when fullyIdle === true and session is owned', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ag-sw-conduct-stop-'))
  const conductFile = join(dir, 'conduct-stop.json')
  /* The bearer floor every sidecar record reader demands is 16 chars (shared/sidecar.mjs). */
  const token = 'tok-local-0123456789abcdef'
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
        token,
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
    assert.equal(stub.requests[0].authorization, `Bearer ${token}`)
  } finally {
    await stub.close()
    await rm(dir, { recursive: true, force: true })
  }
})

test('a conduct record under the shared 16-char token floor is refused and the hook fails open', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ag-sw-conduct-floor-'))
  const conductFile = join(dir, 'conduct-stop.json')
  /* Every field is sound except the token: the record must live or die on the shared floor. */
  const record = (token) => JSON.stringify({
    kind: 'superworker-conduct-callback',
    host: '127.0.0.1',
    port: 41_234,
    path: '/conduct/stop',
    auth: 'bearer',
    token,
    pid: process.pid,
    sessions: ['ag-1'],
  })
  try {
    await writeFile(conductFile, record('x'.repeat(15)), 'utf8')
    assert.equal(await readConductDiscovery(conductFile), null, 'a 15-char token is not a sidecar token')
    /* Fail-open per the hook's contract: the skip answers no knock rather than erroring. */
    assert.deepEqual(await handleStopPayload({ conversationId: 'ag-1', fullyIdle: true }, { conductFile }), [])

    /* One character at the floor flips the very same record back into a door. */
    await writeFile(conductFile, record('x'.repeat(16)), 'utf8')
    assert.ok((await readConductDiscovery(conductFile)) !== null, 'exactly 16 chars clears the shared floor')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('CLI fails open with {} on malformed stdin', async () => {
  const res = await runHookCli(HOOK_SCRIPT, '{not json', { captureStderr: true })
  assert.equal(res.code, 0)
  assert.equal(res.stdout.trim(), '{}')
})
