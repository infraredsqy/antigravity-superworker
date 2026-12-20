import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import { listLsConversations, listLsConversationsStrict } from '../sidecars/superworker/ls-conversations.mjs'

/**
 * The Antigravity LS listing's two spellings, one road: the strict listing answers only what the LS
 * really said (`null` when nothing usable was read — unconfigured, refusing, silent, unusable
 * shape), and the lenient listing folds every such answer into `[]`. The distinction is the one the
 * `alive` set stands on: a failed query must read as "cannot say", never as "no conversations".
 */

/** Grab one loopback port and release it, so the refusal case dials a port nothing answers. */
async function releasedPort() {
  return new Promise((resolve) => {
    const server = http.createServer()
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port
      server.close(() => resolve(port))
    })
  })
}

/** One stub LS that answers `ListConversations` with `body` or a handler function, heard on a fresh loopback port. */
async function stubLs(body) {
  const seen = []
  const server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      const rawBody = Buffer.concat(chunks).toString('utf8')
      let parsedBody = null
      try {
        parsedBody = JSON.parse(rawBody)
      } catch {
        parsedBody = null
      }
      seen.push({ url: req.url, method: req.method, csrf: req.headers['x-antigravity-csrf-token'], body: parsedBody })
      const reply = typeof body === 'function' ? body(parsedBody, seen.length) : body
      if (reply && typeof reply === 'object' && reply.__status !== undefined) {
        res.writeHead(reply.__status, { 'Content-Type': 'application/json' })
        res.end(typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body))
        return
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(typeof reply === 'string' ? reply : JSON.stringify(reply))
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    seen,
    env: { ANTIGRAVITY_LS_ADDRESS: `127.0.0.1:${server.address().port}`, ANTIGRAVITY_CSRF_TOKEN: 'stub-token' },
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

test('the strict listing tells "answered" from "cannot say", and the lenient one folds to []', async (t) => {
  /* An environment that names no usable LS: cannot say. */
  assert.equal(await listLsConversationsStrict({}), null)
  assert.deepEqual(await listLsConversations({}), [])

  /* An address nothing answers: cannot say, still never a refusal. */
  const dead = await releasedPort()
  const deadEnv = { ANTIGRAVITY_LS_ADDRESS: `127.0.0.1:${dead}`, ANTIGRAVITY_CSRF_TOKEN: 'stub-token' }
  assert.equal(await listLsConversationsStrict(deadEnv), null)
  assert.deepEqual(await listLsConversations(deadEnv), [])

  /* A live LS: the strict listing answers exactly the array named — an empty roster is an answer. */
  const live = await stubLs({ conversations: [] })
  t.after(() => live.close())
  assert.deepEqual(await listLsConversationsStrict(live.env), [])
  assert.deepEqual(await listLsConversations(live.env), [])
  assert.equal(live.seen[0].url, '/product.v1.ConversationService/ListConversations')
  assert.equal(live.seen[0].method, 'POST')
  assert.equal(live.seen[0].csrf, 'stub-token')

  /* A roster rides through both spellings untouched. */
  const roster = await stubLs({ conversations: [{ id: 'conv-1', state: { runState: 'RUN_STATE_RUNNING' } }] })
  t.after(() => roster.close())
  assert.equal(Array.isArray(await listLsConversationsStrict(roster.env)), true)
  assert.deepEqual(await listLsConversations(roster.env), [{ id: 'conv-1', state: { runState: 'RUN_STATE_RUNNING' } }])

  /* An answer whose shape is unusable is not an answer: cannot say. */
  const shapeless = await stubLs({ no: 'conversations here' })
  t.after(() => shapeless.close())
  assert.equal(await listLsConversationsStrict(shapeless.env), null)
  assert.deepEqual(await listLsConversations(shapeless.env), [])

  /* Bytes that are not JSON: cannot say. */
  const garbage = await stubLs('<html>not json</html>')
  t.after(() => garbage.close())
  assert.equal(await listLsConversationsStrict(garbage.env), null)
  assert.deepEqual(await listLsConversations(garbage.env), [])
})

test('listLsConversations requests pageSize 100 and follows nextPageToken safely', async (t) => {
  const paged = await stubLs((body) => {
    if (!body?.pageToken) {
      return {
        conversations: [{ id: 'conv-1', state: { runState: 'RUN_STATE_RUNNING' } }],
        nextPageToken: 'page-2',
      }
    }
    if (body.pageToken === 'page-2') {
      return {
        conversations: [{ id: 'conv-2', state: { runState: 'RUN_STATE_IDLE' } }],
      }
    }
    return { conversations: [] }
  })
  t.after(() => paged.close())
  const all = await listLsConversationsStrict(paged.env)
  assert.deepEqual(all.map((entry) => entry.id), ['conv-1', 'conv-2'])
  assert.deepEqual(paged.seen[0].body, { pageSize: 100 })
  assert.deepEqual(paged.seen[1].body, { pageSize: 100, pageToken: 'page-2' })

  /* A failing second page stays `null` on strict (never a partial alive set) while lenient keeps page 1. */
  const partialFail = await stubLs((body) => {
    if (!body?.pageToken) {
      return {
        conversations: [{ id: 'conv-1', state: { runState: 'RUN_STATE_RUNNING' } }],
        nextPageToken: 'page-2',
      }
    }
    return { __status: 500, body: { error: 'boom' } }
  })
  t.after(() => partialFail.close())
  assert.equal(await listLsConversationsStrict(partialFail.env), null)
  assert.deepEqual((await listLsConversations(partialFail.env)).map((entry) => entry.id), ['conv-1'])
})

test('listLsConversationsStrict returns null when pagination exceeds the page cap', async (t) => {
  let count = 0
  const endless = await stubLs(() => {
    count += 1
    return {
      conversations: [{ id: `conv-${count}` }],
      nextPageToken: `token-${count}`,
    }
  })
  t.after(() => endless.close())
  assert.equal(await listLsConversationsStrict(endless.env), null)
  assert.equal(endless.seen.length, 5)
})
