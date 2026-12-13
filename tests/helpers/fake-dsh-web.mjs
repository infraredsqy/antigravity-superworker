import { createServer } from 'node:http'
import { once } from 'node:events'

/**
 * One fake DSH web interface for the AG-side tests: the `/api/<namespace>/<method>` unary roads
 * the DSH web carrier serves, with the `client-request` / `server-response` envelope shapes the
 * real deployment speaks. Never a real `dsh web` — the AG-side DSH adapter's tests drive this
 * fake, and the sidecar's reverse-endpoint tests point `SW_DSH_WEB_URL` at it. Options:
 * - `fault()`     — per-request fault word: `status-403`, `not-json`, `wrong-envelope`,
 *                   `list-refused`, `create-no-id`.
 * - `pageSize`    — the events page cap the fake honors (the real road pages at its own size).
 * - `alwaysMore`  — an endless journal: every events page delivers one fresh row and claims more.
 * - `overlap`     — a server that answers inclusively: the beforeSeq cut row rides ahead again.
 */
export async function startFakeDshWeb(options = {}) {
  const state = {
    creates: [],
    selects: [],
    prompts: [],
    cancels: [],
    states: [],
    eventPages: [],
    listCalls: 0,
    /** Per-session journal rows: `{ seq, type, usage? }` — the usage walk reads these. */
    journals: new Map(),
    /** Per-session `running` word the state route answers. */
    running: new Map(),
  }
  const server = createServer((req, res) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      const body = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}
      const answer = (value) => {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ type: 'server-response', rpcId: body.rpcId ?? '', result: { ok: true, value } }))
      }
      const refuse = (code, message) => {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ type: 'server-response', rpcId: body.rpcId ?? '', result: { ok: false, error: { code, message, details: {} } } }))
      }
      const fault = options.fault?.()
      if (fault === 'status-403') {
        res.writeHead(403, { 'Content-Type': 'text/plain' })
        res.end('forbidden')
        return
      }
      if (fault === 'not-json') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end('<html>not json</html>')
        return
      }
      if (fault === 'wrong-envelope') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ type: 'client-request', rpcId: 'x' }))
        return
      }
      const method = req.url.replace(/^\/api\//, '')
      switch (method) {
        case 'session/list': {
          state.listCalls += 1
          if (fault === 'list-refused') refuse('session/list-denied', 'not now')
          else answer({ sessions: [] })
          return
        }
        case 'session/create': {
          if (fault === 'create-no-id') {
            answer({ agentPreset: 'preset-demo' })
            return
          }
          if (typeof body.payload?.cwd !== 'string' || body.payload.cwd.length === 0) {
            refuse('workspace/not-found', 'cwd required')
            return
          }
          const sessionId = `dsh-${state.creates.length + 1}`
          state.creates.push({ ...body.payload, sessionId })
          answer({ sessionId, agentPreset: 'preset-demo' })
          return
        }
        case 'session/selectModel': {
          if (typeof body.payload?.provider !== 'string' || typeof body.payload?.model !== 'string') {
            refuse('model-selection-unavailable', 'provider and model are both required')
            return
          }
          state.selects.push({ ...body.payload })
          answer({ sessionId: body.payload.sessionId, provider: body.payload.provider, model: body.payload.model })
          return
        }
        case 'session/prompt': {
          const payload = body.payload ?? {}
          state.prompts.push({ ...payload, content: payload.content })
          answer({ accepted: true })
          return
        }
        case 'session/state': {
          const id = body.payload?.sessionId
          if (!state.running.has(id)) {
            refuse('session/not-found', `no such session: ${id}`)
            return
          }
          state.states.push(id)
          answer({ cursor: 1, active: true, running: state.running.get(id) === true, queue: null, pendingInput: [] })
          return
        }
        case 'session/cancel': {
          const id = body.payload?.sessionId
          if (!state.running.has(id)) {
            refuse('session/not-found', `no such session: ${id}`)
            return
          }
          state.cancels.push(id)
          answer({ acknowledged: true })
          return
        }
        case 'session/events': {
          const payload = body.payload ?? {}
          state.eventPages.push({ ...payload })
          if (options.alwaysMore === true) {
            // An endless journal: every page delivers one fresh row and claims more.
            const seq = (typeof payload.beforeSeq === 'number' ? payload.beforeSeq : 1000) - 1
            answer({ records: [toRecord({ seq, type: 'assistant/message', usage: { inputTokens: 1 } })], hasMore: true })
            return
          }
          const rows = state.journals.get(payload.address?.sessionId) ?? []
          const beforeSeq = payload.beforeSeq
          // The real road pins `beforeSeq` as the exclusive upper offset of an older page
          // (`paginate()` in the session controller); the fake caps pages at its own size.
          const eligible = rows.filter((row) => beforeSeq === undefined || row.seq < beforeSeq)
          const limit = Math.min(payload.maxMessages ?? rows.length, options.pageSize ?? (rows.length || 1))
          let page = eligible.slice(-limit)
          if (options.overlap === true && beforeSeq !== undefined) {
            // A server that answers inclusively: the cut row rides ahead of the page again.
            const cut = rows.find((row) => row.seq === beforeSeq)
            if (cut !== undefined) page = [cut, ...page]
          }
          const hasMore = options.alwaysMore === true || eligible.length > page.length
          answer({ records: page.map(toRecord), hasMore })
          return
        }
        default: {
          res.writeHead(404, { 'Content-Type': 'text/plain' })
          res.end('not found')
        }
      }
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return {
    server,
    state,
    /** The journal rows the usage walk pages through, newest last. */
    setJournal(sessionId, rows) {
      state.journals.set(sessionId, rows)
    },
    setRunning(sessionId, running) {
      state.running.set(sessionId, running)
    },
    url() {
      return `http://127.0.0.1:${server.address().port}`
    },
    async stop() {
      server.close()
      server.closeAllConnections()
      await once(server, 'close')
    },
  }
}

function toRecord(row) {
  return {
    type: 'event',
    event: {
      type: row.type,
      seq: row.seq,
      time: 0,
      ...(row.type === 'assistant/message'
        ? { data: { turn: 1, step: 1, message: {}, ...(row.usage === undefined ? {} : { usage: row.usage }) } }
        : { data: {} }),
    },
  }
}
