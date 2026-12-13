import http from 'node:http'
import https from 'node:https'
import { randomUUID } from 'node:crypto'

/**
 * The DSH implementation of the harness adapter contract, as the Phase 3 roadmap spells it for the
 * Antigravity side: the sidecar's own `DshAdapter` (AG → DSH), the mirror image of the DSH host's
 * `antigravity-adapter/` — the five verbs `open / wake / status / stop / usage`, ridden straight
 * through the local DSH Web interface (`dsh web /api`) with no center server in between.
 *
 * Discovery: the DSH web leaves no discovery file behind, so the road is found by configuration
 * and by the shipped default. An explicit `SW_DSH_WEB_URL` wins verbatim (an absolute http(s) URL);
 * an explicit `SW_DSH_WEB_PORT` moves the port on the loopback host the web server pins; with
 * neither, the default is `http://127.0.0.1:3080` — the web profile's own shipped port
 * (`ctx.webStartup.port ?? 3080` in `@deepseek-ai/dsh-cmdline`). A caller that probes before it
 * dispatches asks `probe`; a verb aimed at a dead address is refused as `dsh-offline` with the
 * address named, never hung on and never guessed.
 *
 * The wire is the web carrier's unary RPC (`@deepseek-ai/dsh-client-connection`): one `POST` per
 * call to `/api/<namespace>/<method>`, JSON body `{ type: 'client-request', rpcId, method,
 * payload }`, answer `{ type: 'server-response', rpcId, result: { ok, value } | { ok, error } }`.
 * The verbs ride the `session` namespace exactly as the web app itself does:
 *
 * - `open`   — `session/create` (`{ cwd }`, the workspace root), then `session/selectModel` when
 *   the dispatch names a full `provider/model` route (the engine's own spelling, split on the
 *   first slash; a bare model word names no provider and cannot be selected over this road, so it
 *   refuses the open by name rather than silently running the deployment default), then
 *   `session/prompt` (`mode: 'queue'`) with the first instruction.
 * - `wake`   — `session/prompt` (`mode: 'queue'`) with the next instruction. DSH's prompt API is
 *   the session's own inbox road (not the raw outside send that would queue forever), so no extra
 *   ran-once guard is needed here — the mirror image of the guards the AG-side wake needs.
 * - `status` — `session/state` (`{ sessionId }`): `running` maps to the alive reading; the
 *   stable failure code `session/not-found` is the one answer that reads as gone. An unknown is
 *   never read as gone.
 * - `stop`   — `session/cancel` (`{ sessionId }`): the one stop road the web surface carries. It
 *   cancels the active turn and keeps the pending inbox; the session record itself persists on
 *   the DSH side — that is this road's honest meaning of stop, said here once instead of
 *   pretended away.
 * - `usage`  — a bounded backwards walk of `session/events` pages, summing every
 *   `assistant/message` event's `usage` counts (`inputTokens / cacheReadTokens / outputTokens` →
 *   the contract's `input / cacheRead / output`). No model call: the journal's own counts are the
 *   reading. A page that cannot be read, an unreadable count, or a walk that cannot finish is a
 *   refusal — never a partial sum.
 *
 * Every call rides `dshLoopbackRequest`: plain `node:http`, `agent: false`, one request one
 * socket. This is the line the proxy environment cannot cross — Node's HTTP client reads no proxy
 * variable, so a shell with `http_proxy` / `https_proxy` / `NODE_USE_ENV_PROXY=1` pointing
 * somewhere else still reaches the loopback listener directly. Going through `fetch` here would
 * silently inherit exactly that proxy chain; that is the one environment trap this seam exists to
 * close. An HTTP 401 or 403 is the `dsh-unauthorized` refusal — the deployment's admission
 * policy is said out loud, never retried blind.
 */

/** The shipped default the web profile itself answers on (`dsh-cmdline`: `port ?? 3080`). */
export const DSH_WEB_DEFAULT_PORT = 3080

/** Loopback calls are local answers, not downloads: two seconds is already generous. */
export const DEFAULT_REQUEST_TIMEOUT_MS = 2000

/** The usage walk is bounded: fifty pages is far past any session this pipeline opens. */
const USAGE_PAGE_LIMIT = 50

/** One events page asks for a bounded window; the walk pages backwards through the journal. */
const USAGE_PAGE_SIZE = 200

/**
 * Resolve the DSH web address the verbs aim at. The explicit URL wins verbatim; the explicit port
 * moves the port on the loopback host; neither leaves the shipped default. An unusable explicit
 * value answers `null` — the caller refuses with the name of the bad setting, never a guessed
 * address.
 */
export function resolveDshWebConfig(env = process.env) {
  const explicitUrl = typeof env.SW_DSH_WEB_URL === 'string' && env.SW_DSH_WEB_URL.trim().length > 0
    ? env.SW_DSH_WEB_URL.trim()
    : null
  if (explicitUrl !== null) {
    let parsed
    try {
      parsed = new URL(explicitUrl)
    } catch {
      return null
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return { webUrl: explicitUrl.replace(/\/+$/, '') }
  }
  const port = env.SW_DSH_WEB_PORT !== undefined ? Number(env.SW_DSH_WEB_PORT) : DSH_WEB_DEFAULT_PORT
  if (!Number.isInteger(port) || port < 1 || port > 65_535) return null
  return { webUrl: `http://127.0.0.1:${port}` }
}

/**
 * The default loopback HTTP(S) seam: plain `node:http` / `node:https`, `agent: false`, one request
 * one socket. This is the line the proxy environment cannot cross — Node's HTTP(S) client reads no
 * proxy variable, so a shell with `NODE_USE_ENV_PROXY=1` and an `https_proxy` pointing somewhere
 * else still reaches the loopback listener directly. `fetch` would not: its global dispatcher
 * honors those variables.
 */
export function dshLoopbackRequest(url, init = {}) {
  const timeoutMs = init.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS
  const payload = init.body === undefined ? undefined : Buffer.from(init.body, 'utf8')
  const parsed = typeof url === 'string' ? new URL(url) : url
  const client = parsed.protocol === 'https:' ? https : http
  return new Promise((resolve, reject) => {
    const request = client.request(
      parsed,
      {
        method: init.method ?? 'GET',
        agent: false,
        timeout: timeoutMs,
        headers: {
          ...(payload === undefined ? {} : { 'content-length': String(payload.length) }),
          ...init.headers,
        },
      },
      (response) => {
        let text = ''
        response.setEncoding('utf8')
        response.on('data', (chunk) => {
          text += chunk
        })
        response.on('end', () => resolve({ status: response.statusCode ?? 0, text }))
        response.on('error', reject)
      },
    )
    request.on('timeout', () => {
      request.destroy(new Error(`loopback request timed out after ${timeoutMs}ms: ${url}`))
    })
    request.on('error', reject)
    if (payload !== undefined) request.write(payload)
    request.end()
  })
}

/** The real-machine seams: the real loopback. Tests substitute `request` (and never need more). */
export function defaultDshDeps() {
  return { request: dshLoopbackRequest }
}

/** One verb refusal, worded once: what was aimed where, and why it stopped. */
function refusal(code, detail) {
  return { ok: false, code, detail }
}

/** The sentence a transport failure earns: the address and the OS's own word. */
function offlineDetail(webUrl, method, error) {
  return `the DSH web interface did not answer at ${webUrl}/api/${method} (${error?.message ?? String(error)}) — is \`dsh web\` running?`
}

/**
 * One unary RPC call: the client-request envelope out, the server-response envelope judged once —
 * transport, admission, envelope shape, business outcome — each with its own refusal word.
 */
async function dshRpc(deps, webUrl, method, payload) {
  const body = JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method, payload })
  let answer
  try {
    answer = await deps.request(`${webUrl}/api/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    })
  } catch (error) {
    return refusal('dsh-offline', offlineDetail(webUrl, method, error))
  }
  if (answer.status === 401 || answer.status === 403) {
    return refusal(
      'dsh-unauthorized',
      `the DSH web interface refused ${method} with HTTP ${answer.status} at ${webUrl} — this deployment's admission policy did not admit the sidecar; open the DSH web once in a browser or check its authentication settings`,
    )
  }
  let envelope
  try {
    envelope = JSON.parse(answer.text)
  } catch {
    return refusal('dsh-invalid-response', `${method} answered HTTP ${answer.status} with a body that is not JSON`)
  }
  if (
    envelope === null || typeof envelope !== 'object' || Array.isArray(envelope) ||
    envelope.type !== 'server-response' ||
    envelope.result === null || typeof envelope.result !== 'object'
  ) {
    return refusal('dsh-invalid-response', `${method} answered HTTP ${answer.status} with a body that is not the server-response envelope`)
  }
  const result = envelope.result
  if (result.ok !== true) {
    const error = result.error ?? {}
    const code = typeof error.code === 'string' ? error.code : 'unknown'
    const message = typeof error.message === 'string' ? error.message : ''
    return refusal('dsh-refused', `${method} refused: ${code}${message.length > 0 ? ` — ${message}` : ''}`)
  }
  return { ok: true, value: result.value }
}

/** The stable failure code DSH answers for a session that is not there — the one gone. */
const SESSION_NOT_FOUND = 'session/not-found'

/** Whether one RPC refusal names a session DSH does not hold. */
function isSessionNotFound(refused) {
  return typeof refused.detail === 'string' && refused.detail.includes(SESSION_NOT_FOUND)
}

/** The request id one prompt carries: client-minted, as the prompt API demands. */
function requestId() {
  return randomUUID()
}

/** One prompt payload: the queue-mode inbox delivery every wake and first instruction rides. */
function promptPayload(sessionId, text) {
  return {
    requestId: requestId(),
    sessionId,
    mode: 'queue',
    content: [{ type: 'text', text }],
  }
}

/**
 * Split one model hint the way the engine spells routes: `provider/model` on the first slash. A
 * bare word names no provider — over this road it cannot be selected, and the caller of `open`
 * is refused with the fix instead of silently running the default route.
 */
function modelRouteOf(word) {
  const text = typeof word === 'string' ? word.trim() : ''
  if (text.length === 0) return { kind: 'none' }
  const at = text.indexOf('/')
  if (at > 0 && at < text.length - 1) return { kind: 'route', provider: text.slice(0, at), model: text.slice(at + 1) }
  return { kind: 'bare', word: text }
}

/** One usage count folded into its running total; a corrupt count refuses the whole reading. */
function addCount(total, value, field, seq) {
  if (value === undefined) return total
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return { corrupt: `the usage walk hit an unreadable ${field} count on seq ${seq} (${JSON.stringify(value)}) — refusing rather than summing a broken journal` }
  }
  return total + value
}

/** One events page answer, as the records it carries, or the refusal sentence. */
function recordsOf(value) {
  if (value === null || typeof value !== 'object' || !Array.isArray(value.records)) {
    return { broken: 'the usage walk read an events page that is not the records envelope' }
  }
  return { records: value.records }
}

/** One journal record's event payload, or `undefined` when the record is not an event row. */
function eventOf(record) {
  if (record === null || typeof record !== 'object' || record.type !== 'event') return undefined
  const event = record.event
  if (event === null || typeof event !== 'object') return undefined
  return event
}

/**
 * The DSH harness adapter for the Antigravity side: five verbs over the local DSH web interface.
 * Every verb answers the harness-adapter outcome shape — `{ ok: true, ... }`, or
 * `{ ok: false, code, detail }` with the refusal word the road itself earned
 * (`dsh-offline`, `dsh-unauthorized`, `dsh-refused`, `dsh-invalid-response`, or the verb's own
 * `verb-refused` for a request the road was never aimed at).
 *
 * @param deps - machine seams; absent reads the real loopback through {@link defaultDshDeps}.
 * @param options.webUrl - the resolved web address ({@link resolveDshWebConfig}).
 */
export function createDshAdapter(deps = defaultDshDeps(), options = {}) {
  const webUrl = options.webUrl
  if (typeof webUrl !== 'string' || webUrl.length === 0) {
    throw new Error('createDshAdapter: options.webUrl is required (resolve it with resolveDshWebConfig)')
  }
  return {
    /** The web address the verbs ride — diagnostics and probes read it, never rewrite it. */
    webUrl,

    /**
     * Whether the DSH web interface answers at all — the probe a caller runs before a dispatch.
     * `session/list` is the lightest stable read; any answer at all (even a refusal DSH itself
     * earned) proves the road is alive. Only the transport words mean offline.
     */
    async probe() {
      const answer = await dshRpc(deps, webUrl, 'session/list', {})
      if (answer.ok) return { ok: true }
      if (answer.code === 'dsh-offline') return { ok: false, code: answer.code, detail: answer.detail }
      return { ok: true, refused: answer.detail }
    },

    /**
     * Open the session that works one cell: create it in the workspace root, select the named
     * route when one is named, hand the first instruction over. The answer is the receipt the
     * moment the session id comes back and the prompt is in — how the round then goes is the
     * session's business, never this call's answer.
     */
    async open({ cwd, prompt, model } = {}) {
      if (typeof cwd !== 'string' || cwd.trim().length === 0) return refusal('verb-refused', 'open names no workspace root (cwd)')
      if (typeof prompt !== 'string' || prompt.trim().length === 0) return refusal('verb-refused', 'open carries no first instruction (prompt)')
      const route = modelRouteOf(model)
      if (route.kind === 'bare') {
        return refusal(
          'verb-refused',
          `the model hint "${route.word}" names no provider — the DSH web road selects routes as provider/model; pass the full route or none at all`,
        )
      }
      const created = await dshRpc(deps, webUrl, 'session/create', { cwd })
      if (!created.ok) return created
      const sessionId = created.value?.sessionId
      if (typeof sessionId !== 'string' || sessionId.length === 0) {
        return refusal('dsh-invalid-response', 'session/create named no session id in its answer')
      }
      if (route.kind === 'route') {
        const selected = await dshRpc(deps, webUrl, 'session/selectModel', {
          sessionId,
          provider: route.provider,
          model: route.model,
        })
        if (!selected.ok) return selected
      }
      const prompted = await dshRpc(deps, webUrl, 'session/prompt', promptPayload(sessionId, prompt))
      if (!prompted.ok) return prompted
      return { ok: true, sessionId, state: 'created' }
    },

    /** Hand one session its next instruction — the rework road, DSH's own queue-mode inbox. */
    async wake({ sessionId, message } = {}) {
      if (typeof sessionId !== 'string' || sessionId.trim().length === 0) return refusal('verb-refused', 'wake names no session id')
      if (typeof message !== 'string' || message.trim().length === 0) return refusal('verb-refused', 'wake carries no message')
      const prompted = await dshRpc(deps, webUrl, 'session/prompt', promptPayload(sessionId, message))
      if (!prompted.ok) return prompted
      return { ok: true }
    },

    /**
     * Read one session's state off the DSH web. `running` is the alive reading with the live
     * flag; `session/not-found` is the one gone — anything else is a refusal, never a fabricated
     * reading.
     */
    async status({ sessionId } = {}) {
      if (typeof sessionId !== 'string' || sessionId.trim().length === 0) return refusal('verb-refused', 'status names no session id')
      const answered = await dshRpc(deps, webUrl, 'session/state', { sessionId })
      if (!answered.ok) {
        if (answered.code === 'dsh-refused' && isSessionNotFound(answered)) {
          return { ok: true, reading: { session: sessionId, state: 'gone' } }
        }
        return answered
      }
      const state = answered.value
      const running = state?.running === true
      return { ok: true, reading: { session: sessionId, state: 'alive', running } }
    },

    /**
     * Stop one session: the turn cancel (`session/cancel`), the one stop road the DSH web surface
     * carries. The ack says the cancellation was requested — the session record persists on the
     * DSH side, and this road's answer says exactly that much, no more.
     */
    async stop({ sessionId } = {}) {
      if (typeof sessionId !== 'string' || sessionId.trim().length === 0) return refusal('verb-refused', 'stop names no session id')
      const cancelled = await dshRpc(deps, webUrl, 'session/cancel', { sessionId })
      if (!cancelled.ok) return cancelled
      return { ok: true }
    },

    /**
     * Sum one session's spend off its own journal — the zero-token road: no model call, the
     * events' own per-step counts are the reading. The walk pages backwards until the journal
     * ends; a page that cannot be read, a count that names nonsense, or a walk that cannot make
     * progress is a refusal — never a partial sum dressed up as a reading.
     */
    async usage({ sessionId } = {}) {
      if (typeof sessionId !== 'string' || sessionId.trim().length === 0) {
        return refusal('verb-refused', 'usage without a session is not carried here — the journal is one session\'s, so name the session')
      }
      let input = 0
      let cacheRead = 0
      let output = 0
      let beforeSeq
      const seenSeqs = new Set()
      for (let page = 0; page < USAGE_PAGE_LIMIT; page += 1) {
        const request_ = { address: { kind: 'session', sessionId }, maxMessages: USAGE_PAGE_SIZE }
        if (beforeSeq !== undefined) request_.beforeSeq = beforeSeq
        const answered = await dshRpc(deps, webUrl, 'session/events', request_)
        if (!answered.ok) return answered
        const records = recordsOf(answered.value)
        if (records.broken !== undefined) return refusal('dsh-invalid-response', records.broken)
        let fresh = 0
        let oldest
        for (const record of records.records) {
          const event = eventOf(record)
          if (event === undefined) continue
          const seq = event.seq
          if (typeof seq !== 'number' || !Number.isFinite(seq)) {
            return refusal('dsh-invalid-response', 'the usage walk read a journal event that names no seq')
          }
          if (seenSeqs.has(seq)) continue
          seenSeqs.add(seq)
          fresh += 1
          if (oldest === undefined || seq < oldest) oldest = seq
          if (event.type !== 'assistant/message') continue
          const usage = event.data?.usage
          if (usage === undefined || usage === null) continue
          if (typeof usage !== 'object') {
            return refusal('dsh-invalid-response', `the assistant message at seq ${seq} carries a usage that is not an object`)
          }
          for (const [field, running] of [['inputTokens', () => input], ['cacheReadTokens', () => cacheRead], ['outputTokens', () => output]]) {
            const counted = addCount(running(), usage[field], field, seq)
            if (typeof counted === 'object') return refusal('dsh-invalid-response', counted.corrupt)
            if (field === 'inputTokens') input = counted
            else if (field === 'cacheReadTokens') cacheRead = counted
            else output = counted
          }
        }
        const hasMore = answered.value?.hasMore === true
        if (!hasMore) {
          return { ok: true, reading: { session: sessionId, input, cacheRead, output } }
        }
        if (fresh === 0 || oldest === undefined) {
          return refusal(
            'dsh-invalid-response',
            'the usage walk cannot finish the journal (a page claimed more but repeated no new seq) — refusing rather than summing a partial walk',
          )
        }
        beforeSeq = oldest
      }
      return refusal(
        'dsh-invalid-response',
        `the usage walk hit its ${USAGE_PAGE_LIMIT}-page bound before the journal ended — refusing rather than summing a partial walk`,
      )
    },
  }
}
