import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import { pidIsAlive as sidecarUtilPidIsAlive } from '../sidecars/superworker/sidecar-util.mjs'
import { DEFAULT_MAX_RESPONSE_BYTES } from '../sidecars/superworker/loopback-request.mjs'
import { LOOPBACK_POST_TIMEOUT_MS, loopbackPost, pidIsAlive } from '../shared/sidecar.mjs'

/**
 * The glue layer's sidecar plumbing after the convergence: the pid knock and the request transport
 * are the sidecar's own shared seam (`sidecar-util.mjs`, `loopback-request.mjs`) — the identity
 * assertion pins the re-export, the stub-server cases pin the POST contract (bearer header, JSON
 * answer shape, fail-open refusal) and the shared response ceiling the old hand-rolled transport
 * lacked.
 */

test('the glue pid knock is the sidecar base utility, not a second spelling', () => {
  assert.equal(pidIsAlive, sidecarUtilPidIsAlive, 'the re-export is the same function object')
  assert.equal(pidIsAlive(process.pid), true)
  assert.equal(pidIsAlive(999_999_999), false, 'a pid no process carries answers dead')
})

async function listen(server) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return server.address().port
}

const close = (server) => new Promise((resolve) => server.close(resolve))

test('loopbackPost keeps its contract on the shared transport and fails closed past the shared ceiling', async () => {
  const seen = []
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('error', () => {})
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      seen.push({ url: req.url, authorization: req.headers.authorization, body: Buffer.concat(chunks).toString('utf8') })
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, action: 'settled' }))
    })
  })
  const port = await listen(server)
  try {
    const answer = await loopbackPost({ port, path: '/conduct/stop', token: 't'.repeat(16), body: { sessionId: 'ag-1', fullyIdle: true } })
    assert.deepEqual(answer, { ok: true, status: 200, body: { ok: true, action: 'settled' } })
    assert.equal(seen[0].url, '/conduct/stop')
    assert.equal(seen[0].authorization, `Bearer ${'t'.repeat(16)}`)
    assert.deepEqual(JSON.parse(seen[0].body), { sessionId: 'ag-1', fullyIdle: true })

    // A non-JSON answer still resolves with body null — the caller judges the envelope.
    const plain = http.createServer((_req, res) => {
      res.writeHead(204)
      res.end()
    })
    const plainPort = await listen(plain)
    try {
      const answered = await loopbackPost({ port: plainPort, path: '/x', token: 't'.repeat(16), body: {} })
      assert.deepEqual(answered, { ok: true, status: 204, body: null })
    } finally {
      await close(plain)
    }

    // A transport failure resolves the fail-open shape (rejectOnError stays opt-in).
    const refused = await loopbackPost({ port: 1, path: '/x', token: 't'.repeat(16), body: {} })
    assert.deepEqual(refused, { ok: false, status: 0, body: null })
  } finally {
    await close(server)
  }
})

test('a loopback answer past the shared response ceiling is destroyed, not buffered whole', async () => {
  const flood = http.createServer((_req, res) => {
    res.on('error', () => {})
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.write('{"pad":"')
    const mega = 'x'.repeat(1024 * 1024)
    const megas = Math.floor(DEFAULT_MAX_RESPONSE_BYTES / (1024 * 1024)) + 1
    for (let i = 0; i < megas; i += 1) res.write(mega)
    res.end('"}')
  })
  const port = await listen(flood)
  try {
    assert.equal(DEFAULT_MAX_RESPONSE_BYTES, 5 * 1024 * 1024, 'the ceiling is the seam shared one')
    const flooded = await loopbackPost({ port, path: '/x', token: 't'.repeat(16), body: {} })
    assert.deepEqual(flooded, { ok: false, status: 0, body: null }, 'an over-ceiling answer fails closed instead of buffering')
  } finally {
    await close(flood)
  }
}, { timeout: 10000 })

test('the glue knock keeps the sidecar timeout default it published', () => {
  assert.equal(LOOPBACK_POST_TIMEOUT_MS, 5_000)
})
