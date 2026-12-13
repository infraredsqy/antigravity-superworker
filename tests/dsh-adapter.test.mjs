import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import net from 'node:net'
import test from 'node:test'
import {
  DSH_WEB_DEFAULT_PORT,
  createDshAdapter,
  defaultDshDeps,
  dshLoopbackRequest,
  resolveDshWebConfig,
} from '../sidecars/superworker/dsh-adapter.mjs'
import { startFakeDshWeb as startFakeDsh } from './helpers/fake-dsh-web.mjs'

/**
 * The DSH adapter, driven against a local fake DSH web interface — never a real `dsh web`. The
 * fake (`tests/helpers/fake-dsh-web.mjs`) speaks the web carrier's unary RPC (`client-request`
 * in, `server-response` out) over the same `/api/<namespace>/<method>` roads the real deployment
 * serves, so the tests lock the wire shapes and the verb semantics: envelope fields, payload
 * keys, the state mapping, the one gone, the offline word, and the loopback seam that proxy
 * variables cannot cross.
 */

/** The adapter pointed at one fake DSH web interface. */
function adapterOf(fake) {
  return createDshAdapter(defaultDshDeps(), { webUrl: fake.url() })
}

test('resolveDshWebConfig: explicit url wins, explicit port moves the port, default is the shipped 3080', () => {
  assert.deepEqual(resolveDshWebConfig({}), { webUrl: `http://127.0.0.1:${DSH_WEB_DEFAULT_PORT}` })
  assert.equal(DSH_WEB_DEFAULT_PORT, 3080)
  assert.deepEqual(resolveDshWebConfig({ SW_DSH_WEB_URL: 'http://127.0.0.1:3443/' }), { webUrl: 'http://127.0.0.1:3443' })
  assert.deepEqual(resolveDshWebConfig({ SW_DSH_WEB_PORT: '4173' }), { webUrl: 'http://127.0.0.1:4173' })
  assert.equal(resolveDshWebConfig({ SW_DSH_WEB_URL: 'ftp://x' }), null, 'non-http scheme refused')
  assert.equal(resolveDshWebConfig({ SW_DSH_WEB_URL: 'not a url' }), null)
  assert.equal(resolveDshWebConfig({ SW_DSH_WEB_PORT: '0' }), null)
  assert.equal(resolveDshWebConfig({ SW_DSH_WEB_PORT: '70000' }), null)
})

test('open: create, then queue-mode prompt; the wire shapes are the web carrier envelope', async () => {
  const fake = await startFakeDsh()
  try {
    const adapter = adapterOf(fake)
    const answer = await adapter.open({ cwd: 'C:/demo/project', prompt: 'hold the next node' })
    assert.deepEqual(answer, { ok: true, sessionId: 'dsh-1', state: 'created' })
    assert.equal(fake.state.creates.length, 1)
    assert.equal(fake.state.creates[0].cwd, 'C:/demo/project')
    assert.equal(fake.state.prompts.length, 1)
    const prompt = fake.state.prompts[0]
    assert.equal(prompt.sessionId, 'dsh-1')
    assert.equal(prompt.mode, 'queue')
    assert.equal(typeof prompt.requestId, 'string')
    assert.deepEqual(prompt.content, [{ type: 'text', text: 'hold the next node' }])
  } finally {
    await fake.stop()
  }
})

test('open: a full provider/model route selects the model between create and prompt; a bare word refuses by name', async () => {
  const fake = await startFakeDsh()
  try {
    const adapter = adapterOf(fake)
    const routed = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go', model: 'deepseek/glm-5.3-flash' })
    assert.equal(routed.ok, true)
    assert.deepEqual(fake.state.selects, [{ sessionId: routed.sessionId, provider: 'deepseek', model: 'glm-5.3-flash' }])
    assert.equal(fake.state.prompts.length, 1, 'the first instruction still went in')

    const bare = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go', model: 'just-a-model' })
    assert.equal(bare.ok, false)
    assert.equal(bare.code, 'verb-refused')
    assert.match(bare.detail, /provider\/model/)
    assert.equal(fake.state.creates.length, 1, 'the bare word never opened a session')

    const empty = await adapter.open({ cwd: 'C:/demo/project', prompt: '   ' })
    assert.equal(empty.code, 'verb-refused')
    const noCwd = await adapter.open({ prompt: 'go' })
    assert.equal(noCwd.code, 'verb-refused')
  } finally {
    await fake.stop()
  }
})

test('status: running is the alive reading; session/not-found is the one gone; nothing else fabricates', async () => {
  const fake = await startFakeDsh()
  try {
    fake.setRunning('dsh-live', true)
    fake.setRunning('dsh-idle', false)
    const adapter = adapterOf(fake)
    assert.deepEqual(await adapter.status({ sessionId: 'dsh-live' }), { ok: true, reading: { session: 'dsh-live', state: 'alive', running: true } })
    assert.deepEqual(await adapter.status({ sessionId: 'dsh-idle' }), { ok: true, reading: { session: 'dsh-idle', state: 'alive', running: false } })
    const gone = await adapter.status({ sessionId: 'dsh-vanished' })
    assert.deepEqual(gone, { ok: true, reading: { session: 'dsh-vanished', state: 'gone' } })
    const unnamed = await adapter.status({})
    assert.equal(unnamed.code, 'verb-refused')
  } finally {
    await fake.stop()
  }
})

test('wake and stop: the queue-mode road and the turn-cancel road, each refused with its reason', async () => {
  const fake = await startFakeDsh()
  try {
    fake.setRunning('dsh-1', true)
    const adapter = adapterOf(fake)
    assert.deepEqual(await adapter.wake({ sessionId: 'dsh-1', message: 'rework the node' }), { ok: true })
    assert.equal(fake.state.prompts.at(-1).mode, 'queue')
    assert.equal(fake.state.prompts.at(-1).sessionId, 'dsh-1')
    assert.deepEqual(await adapter.stop({ sessionId: 'dsh-1' }), { ok: true })
    assert.deepEqual(fake.state.cancels, ['dsh-1'])

    const gone = await adapter.stop({ sessionId: 'dsh-vanished' })
    assert.equal(gone.ok, false)
    assert.equal(gone.code, 'dsh-refused')
    assert.match(gone.detail, /session\/not-found/)
    const noMessage = await adapter.wake({ sessionId: 'dsh-1', message: ' ' })
    assert.equal(noMessage.code, 'verb-refused')
  } finally {
    await fake.stop()
  }
})

test('usage: the journal pages backwards on the exclusive cut, survives overlap, and sums the contract field names', async () => {
  const fake = await startFakeDsh({ pageSize: 2 })
  try {
    fake.setJournal('dsh-1', [
      { seq: 0, type: 'assistant/message', usage: { inputTokens: 10, outputTokens: 4, cacheReadTokens: 100 } },
      { seq: 1, type: 'user/message' },
      { seq: 2, type: 'assistant/message', usage: { inputTokens: 5, outputTokens: 2 } },
      { seq: 3, type: 'assistant/message' },
    ])
    const adapter = adapterOf(fake)
    const answer = await adapter.usage({ sessionId: 'dsh-1' })
    assert.deepEqual(answer, { ok: true, reading: { session: 'dsh-1', input: 15, cacheRead: 100, output: 6 } })
    assert.equal(fake.state.eventPages.length, 2, 'one page, then the exclusive beforeSeq walk')
    assert.deepEqual(fake.state.eventPages[0].address, { kind: 'session', sessionId: 'dsh-1' })
    assert.equal(fake.state.eventPages[1].beforeSeq, 2, 'the walk continues at the page\'s oldest seq')

    const unnamed = await adapter.usage({})
    assert.equal(unnamed.code, 'verb-refused')
    assert.match(unnamed.detail, /name the session/)
  } finally {
    await fake.stop()
  }

  const overlapped = await startFakeDsh({ pageSize: 2, overlap: true })
  try {
    overlapped.setJournal('dsh-2', [
      { seq: 0, type: 'assistant/message', usage: { inputTokens: 7, outputTokens: 1 } },
      { seq: 1, type: 'assistant/message', usage: { inputTokens: 3, outputTokens: 2 } },
      { seq: 2, type: 'assistant/message', usage: { inputTokens: 1, outputTokens: 1 } },
    ])
    const answer = await adapterOf(overlapped).usage({ sessionId: 'dsh-2' })
    assert.deepEqual(
      answer.reading,
      { session: 'dsh-2', input: 11, cacheRead: 0, output: 4 },
      'a row re-delivered across the page cut counts once',
    )
  } finally {
    await overlapped.stop()
  }
})

test('usage: a corrupt count, a non-object usage, and an endless walk are refusals, never partial sums', async () => {
  const corrupt = await startFakeDsh()
  try {
    corrupt.setJournal('dsh-c', [{ seq: 1, type: 'assistant/message', usage: { inputTokens: -3 } }])
    const corruptAnswer = await adapterOf(corrupt).usage({ sessionId: 'dsh-c' })
    assert.equal(corruptAnswer.ok, false)
    assert.equal(corruptAnswer.code, 'dsh-invalid-response')
    assert.match(corruptAnswer.detail, /unreadable inputTokens count/)
  } finally {
    await corrupt.stop()
  }

  const brokenUsage = await startFakeDsh()
  try {
    brokenUsage.setJournal('dsh-b', [{ seq: 1, type: 'assistant/message', usage: 'nonsense' }])
    const brokenAnswer = await adapterOf(brokenUsage).usage({ sessionId: 'dsh-b' })
    assert.equal(brokenAnswer.ok, false)
    assert.match(brokenAnswer.detail, /not an object/)
  } finally {
    await brokenUsage.stop()
  }

  const endless = await startFakeDsh({ alwaysMore: true })
  try {
    const endlessAnswer = await adapterOf(endless).usage({ sessionId: 'dsh-e' })
    assert.equal(endlessAnswer.ok, false)
    assert.match(endlessAnswer.detail, /50-page bound/)
    assert.equal(endless.state.eventPages.length, 50)
  } finally {
    await endless.stop()
  }
})

test('probe: an answer proves the road alive; only the transport word means offline', async () => {
  const fake = await startFakeDsh()
  try {
    assert.deepEqual(await adapterOf(fake).probe(), { ok: true })
    assert.equal(fake.state.listCalls, 1)
  } finally {
    await fake.stop()
  }
  const stubborn = await startFakeDsh({ fault: () => 'list-refused' })
  try {
    const probed = await adapterOf(stubborn).probe()
    assert.equal(probed.ok, true, 'DSH answering a refusal of its own still proves the road alive')
    assert.match(probed.refused, /list-denied/)
  } finally {
    await stubborn.stop()
  }
})

test('a dead address answers dsh-offline with the fix; a 403 answers dsh-unauthorized', async () => {
  const free = net.createServer()
  free.listen(0, '127.0.0.1')
  await once(free, 'listening')
  const port = free.address().port
  free.close()
  await once(free, 'close')

  const adapter = createDshAdapter(defaultDshDeps(), { webUrl: `http://127.0.0.1:${port}` })
  const offline = await adapter.open({ cwd: 'C:/demo/project', prompt: 'go' })
  assert.equal(offline.ok, false)
  assert.equal(offline.code, 'dsh-offline')
  assert.match(offline.detail, new RegExp(`127\\.0\\.0\\.1:${port}`))
  assert.match(offline.detail, /dsh web/)
  const probed = await adapter.probe()
  assert.equal(probed.ok, false)
  assert.equal(probed.code, 'dsh-offline')

  const gate = await startFakeDsh({ fault: () => 'status-403' })
  try {
    const refused = await adapterOf(gate).open({ cwd: 'C:/demo/project', prompt: 'go' })
    assert.equal(refused.ok, false)
    assert.equal(refused.code, 'dsh-unauthorized')
    assert.match(refused.detail, /403/)
  } finally {
    await gate.stop()
  }
})

test('a body that is not the envelope answers dsh-invalid-response; a create without an id too', async () => {
  const notJson = await startFakeDsh({ fault: () => 'not-json' })
  try {
    const answer = await adapterOf(notJson).open({ cwd: 'C:/demo/project', prompt: 'go' })
    assert.equal(answer.code, 'dsh-invalid-response')
    assert.match(answer.detail, /not JSON/)
  } finally {
    await notJson.stop()
  }
  const wrongEnvelope = await startFakeDsh({ fault: () => 'wrong-envelope' })
  try {
    const answer = await adapterOf(wrongEnvelope).open({ cwd: 'C:/demo/project', prompt: 'go' })
    assert.equal(answer.code, 'dsh-invalid-response')
    assert.match(answer.detail, /server-response envelope/)
  } finally {
    await wrongEnvelope.stop()
  }
  const noId = await startFakeDsh({ fault: () => 'create-no-id' })
  try {
    const answer = await adapterOf(noId).open({ cwd: 'C:/demo/project', prompt: 'go' })
    assert.equal(answer.code, 'dsh-invalid-response')
    assert.match(answer.detail, /named no session id/)
  } finally {
    await noId.stop()
  }
})

test('the loopback seam crosses no proxy: agent:false lands on the listener with proxy env set', async () => {
  const fake = await startFakeDsh()
  const proxyEnv = {
    http_proxy: 'http://10.255.255.1:9',
    https_proxy: 'http://10.255.255.1:9',
    HTTP_PROXY: 'http://10.255.255.1:9',
    HTTPS_PROXY: 'http://10.255.255.1:9',
    no_proxy: '',
    NODE_USE_ENV_PROXY: '1',
  }
  const saved = new Map(Object.entries(proxyEnv).map(([key]) => [key, process.env[key]]))
  Object.assign(process.env, proxyEnv)
  try {
    const url = `http://127.0.0.1:${fake.server.address().port}/api/session/list`
    const answer = await dshLoopbackRequest(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method: 'session/list', payload: {} }),
    })
    assert.equal(answer.status, 200, 'the loopback listener answered, no proxy in between')
    assert.equal(fake.state.listCalls, 1)
    const adapter = adapterOf(fake)
    assert.deepEqual(await adapter.probe(), { ok: true }, 'the adapter default seam answers the same way')
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await fake.stop()
  }
})

test('dshLoopbackRequest selects https client for https:// URLs instead of throwing ERR_INVALID_PROTOCOL', async () => {
  const server = net.createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))

  await assert.rejects(
    () => dshLoopbackRequest(`https://127.0.0.1:${port}/api/session/list`, { method: 'POST', body: '{}' }),
    (error) => error?.code !== 'ERR_INVALID_PROTOCOL',
  )
})