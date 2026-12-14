import { stat } from 'node:fs/promises'
import { timingSafeEqual } from 'node:crypto'
import { isAbsolute } from 'node:path'
import { isConductHost } from './conductor.mjs'
import { createDshAdapter } from './dsh-adapter.mjs'
import { isSessionState, nowSeconds } from './registry.mjs'

/**
 * The control plane's protocol face: one (method, url, headers, body) in, one `{ status, body }`
 * out. The HTTP server in `main.mjs` and the tests both drive this one place. Every answer shares
 * the `control-plane-response` envelope; every route demands the process's bearer token before
 * anything else runs.
 *
 * The reverse dispatch face (`/dsh/…`) rides the sidecar's own DSH adapter (`dsh-adapter.mjs`,
 * the AG → DSH road): `POST /dsh/sessions/create` opens a DSH session on a registered project
 * (the same registration and record-tree gates as the executor sessions), `POST /dsh/sessions/wake`,
 * `GET /dsh/sessions/status` and `POST /dsh/sessions/stop` carry the opened session, and
 * `GET /dsh/usage` reads one session's spend off DSH's own journal. The road runs through the
 * DSH host's inbound local door — the adapter discovers it on demand by scanning the doors
 * directory (`SW_DSH_DOOR_FILE` / `SW_DSH_DOORS_DIR` override for tests), so no address is
 * configured here and no DSH-internal credential is ever read. The answers reuse the pinned
 * envelope and the pinned session shape; a verb the DSH road refused answers 200 with the mapped
 * error word (`dsh_offline`, `dsh_unauthorized`, `dsh_config_invalid`, `dsh_invalid_response`,
 * `dsh_refused`) exactly
 * the way an executor failure does. DSH sessions are not the executor registry's — the reverse
 * face keeps its own in-memory table (id → project), so it speaks only for sessions this process
 * minted, and the registry file stays the AG sessions' alone.
 *
 * The autonomous face (`/conduct/stop`) is the callback road DSH's stop bridge answers on its own
 * side: `hooks/stop-bridge.mjs` knocks it when a `Stop` belongs to a session this sidecar opened, and
 * the sidecar's conductor (`conductor.mjs`) judges the knock. It rides the same bearer gate as every
 * other route — the callback record publishes the very token this door demands — and its body is the
 * hook's own shape (`sessionId`, `fullyIdle`, `terminationReason`, `error`), not the four-key request
 * envelope, so it is parsed by its own reader here. `fullyIdle` and session ownership are the
 * conductor's gates; this face refuses only what is not a knock at all.
 *
 * The rest of the autonomous line rides the request envelope: `POST /conduct/plan`,
 * `/conduct/advance`, `/conduct/pause` and `/conduct/resume` take `{root, cycle?, model?, host?}`
 * and delegate to the very conductor the panel drives, so a conversation reaches the same closure on
 * the road the sidecar's discovery file already publishes. An answer is passed through untouched; a
 * refusal keeps its `code` as the envelope's error word.
 */

const REQUEST_KEYS = ['path', 'project', 'sessionId', 'prompt', 'model']

/** One callback knock's own key set: the `Stop` hook's words, and nothing else. */
const STOP_NOTICE_KEYS = ['sessionId', 'fullyIdle', 'terminationReason', 'error']

/** The one path the Stop callback answers; `conductor.mjs` publishes it in the callback record. */
const CONDUCT_STOP_PATH = '/conduct/stop'

/** The autonomous line's four words on this face, each spelled by the conductor's own method. */
const CONDUCT_VERBS = {
  '/conduct/plan': 'plan',
  '/conduct/advance': 'advance',
  '/conduct/pause': 'pause',
  '/conduct/resume': 'resume',
}

/** One conduct request's closed key set: the workspace, the line, the model and the host word. */
const CONDUCT_KEYS = ['root', 'cycle', 'model', 'host']

/** The adapter refusal word each DSH road outcome maps to; anything unnamed is a plain refusal. */
const DSH_ERROR_WORDS = {
  'dsh-offline': 'dsh_offline',
  'dsh-unauthorized': 'dsh_unauthorized',
  'dsh-config-invalid': 'dsh_config_invalid',
  'dsh-invalid-response': 'dsh_invalid_response',
}

/** Constant-time compare of the presented bearer token against the process token. */
export function tokenMatches(expected, presented) {
  if (typeof presented !== 'string' || presented.length === 0) return false
  if (typeof expected !== 'string' || expected.length === 0) return false
  const left = Buffer.from(expected, 'utf8')
  const right = Buffer.from(presented, 'utf8')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

function bearerTokenOf(headers) {
  const raw = headers?.authorization
  if (typeof raw !== 'string') return null
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim())
  return match ? match[1] : null
}

/** The closed request-body key set of `control-plane-request.schema.json`: known keys, string values. */
export function validBody(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  for (const [key, item] of Object.entries(value)) {
    if (!REQUEST_KEYS.includes(key)) return false
    if (typeof item !== 'string' || item.length === 0) return false
  }
  return true
}

/**
 * The closed key set of one callback knock: the session the stop belongs to (required), the
 * `fullyIdle` switch (a boolean, and only a boolean — the probe made that reading law), and the two
 * upstream words as non-empty strings. Anything else is not a knock this door knows.
 */
export function validStopNotice(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  for (const [key, item] of Object.entries(value)) {
    if (!STOP_NOTICE_KEYS.includes(key)) return false
    if (key === 'fullyIdle') {
      if (typeof item !== 'boolean') return false
      continue
    }
    if (typeof item !== 'string' || item.length === 0) return false
  }
  return typeof value.sessionId === 'string' && value.sessionId.length > 0
}

/**
 * The conduct verbs' own body: `root` is required and the other three keys are optional, every value
 * is a non-empty string, and a key this build does not spell is no request at all.
 */
export function validConductBody(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  for (const [key, item] of Object.entries(value)) {
    if (!CONDUCT_KEYS.includes(key)) return false
    if (typeof item !== 'string' || item.length === 0) return false
  }
  return typeof value.root === 'string' && value.root.length > 0
}

export function createRequestHandler(ctx) {
  const { token, protocolVersion, registry, executor, readProjectRecords } = ctx
  const inboundEnabledOf = typeof ctx.inboundEnabledOf === 'function' ? ctx.inboundEnabledOf : () => true
  const startedAtMs = ctx.startedAtMs ?? Date.now()
  const ok = (body) => ({ status: 200, body: { ok: true, protocolVersion, ...body } })
  const fail = (status, error) => ({ status, body: { ok: false, protocolVersion, error } })
  const dshFail = (answer) => ({ status: 200, body: { ok: false, protocolVersion, error: DSH_ERROR_WORDS[answer.code] ?? 'dsh_refused' } })
  /** A conductor refusal keeps its own code word as the envelope's error; anything unnamed is a plain
   * refusal. The answer's `detail`, when it has one, is a human note this envelope does not carry. */
  const conductFail = (answer) => ({
    status: 200,
    body: { ok: false, protocolVersion, error: typeof answer.code === 'string' && answer.code.length > 0 ? answer.code : 'conduct_refused' },
  })

  /** The AG → DSH road: the adapter from the caller when one is injected, else the machine's
   * door client — discovery is the adapter's own on-demand scan, so nothing is resolved here. */
  const dsh = ctx.dsh ?? createDshAdapter()
  const dshSessions = new Map()

  async function readBody(bodyText) {
    if (typeof bodyText !== 'string' || bodyText.trim().length === 0) return {}
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return null
    }
    return validBody(parsed) ? parsed : undefined
  }

  /** The callback body's own reader: `null` is unreadable JSON, `undefined` is not a knock. */
  function readStopNotice(bodyText) {
    if (typeof bodyText !== 'string' || bodyText.trim().length === 0) return undefined
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return null
    }
    return validStopNotice(parsed) ? parsed : undefined
  }

  /** The conduct verbs' body reader: `null` is unreadable JSON, `undefined` is not a request. */
  function readConductBody(bodyText) {
    if (typeof bodyText !== 'string' || bodyText.trim().length === 0) return undefined
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return null
    }
    return validConductBody(parsed) ? parsed : undefined
  }

  async function projectOf(body) {
    if (typeof body.project !== 'string' || !registry.isRegistered(body.project)) return null
    return body.project
  }

  async function sessionOf(body) {
    return typeof body.sessionId === 'string' ? registry.getSession(body.sessionId) : undefined
  }

  return async function handle(method, url, headers, bodyText) {
    if (!tokenMatches(token, bearerTokenOf(headers))) return fail(401, 'unauthorized')

    const parsedUrl = new URL(url, 'http://127.0.0.1')
    const route = parsedUrl.pathname
    const isPost = method === 'POST'
    const isGet = method === 'GET'

    /* The autonomous road's one callback, answered before the request envelope's own reader runs:
     * its body is the hook's shape, and the conductor is the judge — `fullyIdle` and session
     * ownership are that judge's gates, never loosened here. */
    if (isPost && route === CONDUCT_STOP_PATH) {
      if (ctx.conduct === undefined) {
        return { status: 200, body: { ok: false, protocolVersion, error: 'conduct_not_installed' } }
      }
      const notice = readStopNotice(bodyText)
      if (notice === null) return fail(400, 'invalid_json')
      if (notice === undefined) return fail(400, 'invalid_body')
      const answer = await ctx.conduct.stopNotice(notice)
      return ok({ ...answer })
    }

    /* The autonomous line's four words, answered on this face so a conversation reaches the same
     * conductor the panel does: every call is the module's own method, and its answer is carried back
     * untouched — a refusal keeps its `code` as the error word, a success keeps its own words. */
    const conductVerb = CONDUCT_VERBS[route]
    if (conductVerb !== undefined) {
      if (!isPost) return fail(405, 'method_not_allowed')
      if (ctx.conduct === undefined) {
        return { status: 200, body: { ok: false, protocolVersion, error: 'conductor_unavailable' } }
      }
      const request = readConductBody(bodyText)
      if (request === null) return fail(400, 'invalid_json')
      if (request === undefined) return fail(400, 'invalid_body')
      if (!isAbsolute(request.root)) return { status: 200, body: { ok: false, protocolVersion, error: 'path_not_absolute' } }
      if (request.host !== undefined && !isConductHost(request.host)) return fail(400, 'invalid_body')
      const answer = await ctx.conduct[conductVerb]({
        root: request.root,
        ...(request.cycle === undefined ? {} : { cycle: request.cycle }),
        ...(request.model === undefined ? {} : { model: request.model }),
        ...(request.host === undefined ? {} : { host: request.host }),
      })
      return answer.ok === false ? conductFail(answer) : ok({ ...answer })
    }

    if (
      (route === '/projects/register'
        || route === '/sessions/create'
        || route === '/sessions/wake'
        || route === '/sessions/status'
        || route === '/sessions/stop'
        || route === '/usage')
      && !inboundEnabledOf()
    ) {
      return fail(403, 'inbound_door_disabled')
    }

    let body = {}
    if (isPost) {
      body = await readBody(bodyText)
      if (body === null) return fail(400, 'invalid_json')
      if (body === undefined) return fail(400, 'invalid_body')
    }

    switch (route) {
      case '/health': {
        if (!isGet) return fail(405, 'method_not_allowed')
        return ok({ pid: process.pid, uptimeMs: Date.now() - startedAtMs, sessions: registry.sessionCount() })
      }

      case '/projects/register': {
        if (!isPost) return fail(405, 'method_not_allowed')
        const target = typeof body.path === 'string' ? body.path : null
        if (target === null) return fail(400, 'invalid_body')
        if (!isAbsolute(target)) return { status: 200, body: { ok: false, protocolVersion, error: 'path_not_absolute' } }
        let info
        try {
          info = await stat(target)
        } catch {
          info = null
        }
        if (!info?.isDirectory()) return { status: 200, body: { ok: false, protocolVersion, error: 'path_not_a_directory' } }
        const entry = registry.registerProject(target)
        await registry.saveProjects()
        return ok({ project: entry })
      }

      case '/sessions/create': {
        if (!isPost) return fail(405, 'method_not_allowed')
        const project = await projectOf(body)
        if (project === null) return fail(404, 'project_not_registered')
        const gate = await readProjectRecords(project)
        if (!gate.ok) return { status: 200, body: { ok: false, protocolVersion, error: gate.error ?? 'project_records_unreadable' } }
        const result = await executor.create({ project, prompt: body.prompt, model: body.model })
        if (!result.ok || typeof result.sessionId !== 'string') {
          return { status: 200, body: { ok: false, protocolVersion, error: result.error ?? 'executor_failed' } }
        }
        const now = nowSeconds()
        const session = {
          id: result.sessionId,
          project,
          state: isSessionState(result.state) ? result.state : 'created',
          createdAt: now,
          updatedAt: now,
        }
        if (typeof body.prompt === 'string') session.lastPrompt = body.prompt
        registry.putSession(session)
        await registry.saveSessions()
        return ok({ session })
      }

      case '/sessions/wake': {
        if (!isPost) return fail(405, 'method_not_allowed')
        const session = await sessionOf(body)
        if (!session) return fail(404, 'session_not_found')
        const result = await executor.wake({ sessionId: session.id, prompt: body.prompt })
        if (!result.ok) return { status: 200, body: { ok: false, protocolVersion, error: result.error ?? 'executor_failed' } }
        session.state = isSessionState(result.state) && result.state !== 'unknown' ? result.state : session.state
        if (typeof body.prompt === 'string') session.lastPrompt = body.prompt
        session.updatedAt = nowSeconds()
        await registry.saveSessions()
        return ok({ session })
      }

      case '/sessions/status': {
        if (!isGet) return fail(405, 'method_not_allowed')
        const id = parsedUrl.searchParams.get('sessionId')
        if (typeof id !== 'string' || id.length === 0) return fail(400, 'missing_session_id')
        const session = registry.getSession(id)
        if (!session) return fail(404, 'session_not_found')
        const result = await executor.status({ sessionId: id })
        // The executor's word wins when it names a definite state; `unknown` keeps the registry's.
        if (result.ok && isSessionState(result.state) && result.state !== 'unknown') {
          session.state = result.state
          session.updatedAt = nowSeconds()
          await registry.saveSessions()
        }
        return ok({ session })
      }

      case '/sessions/stop': {
        if (!isPost) return fail(405, 'method_not_allowed')
        const session = await sessionOf(body)
        if (!session) return fail(404, 'session_not_found')
        const result = await executor.stop({ sessionId: session.id })
        if (!result.ok) return { status: 200, body: { ok: false, protocolVersion, error: result.error ?? 'stop_failed' } }
        session.state = isSessionState(result.state) && result.state !== 'unknown' ? result.state : 'stopped'
        session.updatedAt = nowSeconds()
        await registry.saveSessions()
        return ok({ session })
      }

      case '/shutdown': {
        if (!isPost) return fail(405, 'method_not_allowed')
        setImmediate(() => ctx.shutdown())
        return ok()
      }

      case '/dsh/sessions/create': {
        if (!isPost) return fail(405, 'method_not_allowed')
        const target = typeof body.path === 'string' ? body.path : null
        if (target === null) return fail(400, 'invalid_body')
        if (!registry.isRegistered(target)) return fail(404, 'project_not_registered')
        const gate = await readProjectRecords(target)
        if (!gate.ok) return { status: 200, body: { ok: false, protocolVersion, error: gate.error ?? 'project_records_unreadable' } }
        const answer = await dsh.open({ cwd: target, prompt: body.prompt, model: body.model })
        if (!answer.ok) return dshFail(answer)
        const now = nowSeconds()
        dshSessions.set(answer.sessionId, { project: target, createdAt: now })
        return ok({ session: { id: answer.sessionId, project: target, state: 'created', createdAt: now, updatedAt: now, lastPrompt: body.prompt } })
      }

      case '/dsh/sessions/wake': {
        if (!isPost) return fail(405, 'method_not_allowed')
        const tracked = typeof body.sessionId === 'string' ? dshSessions.get(body.sessionId) : undefined
        if (!tracked) return fail(404, 'session_not_found')
        const answer = await dsh.wake({ sessionId: body.sessionId, message: body.prompt })
        if (!answer.ok) return dshFail(answer)
        const session = { id: body.sessionId, project: tracked.project, state: 'running', createdAt: tracked.createdAt, updatedAt: nowSeconds() }
        if (typeof body.prompt === 'string') session.lastPrompt = body.prompt
        return ok({ session })
      }

      case '/dsh/sessions/status': {
        if (!isGet) return fail(405, 'method_not_allowed')
        const id = parsedUrl.searchParams.get('sessionId')
        if (typeof id !== 'string' || id.length === 0) return fail(400, 'missing_session_id')
        const tracked = dshSessions.get(id)
        if (!tracked) return fail(404, 'session_not_found')
        const answer = await dsh.status({ sessionId: id })
        if (!answer.ok) return dshFail(answer)
        if (answer.reading.state === 'gone') return fail(404, 'session_not_found')
        const session = {
          id,
          project: tracked.project,
          state: answer.reading.state === 'unknown' ? 'unknown' : answer.reading.running === true ? 'running' : 'idle',
          createdAt: tracked.createdAt,
          updatedAt: nowSeconds(),
        }
        return ok({ session })
      }

      case '/dsh/sessions/stop': {
        if (!isPost) return fail(405, 'method_not_allowed')
        const tracked = typeof body.sessionId === 'string' ? dshSessions.get(body.sessionId) : undefined
        if (!tracked) return fail(404, 'session_not_found')
        const answer = await dsh.stop({ sessionId: body.sessionId })
        if (!answer.ok) return dshFail(answer)
        return ok({ session: { id: body.sessionId, project: tracked.project, state: 'stopped', createdAt: tracked.createdAt, updatedAt: nowSeconds() } })
      }

      case '/dsh/usage': {
        if (!isGet) return fail(405, 'method_not_allowed')
        const id = parsedUrl.searchParams.get('sessionId')
        if (typeof id !== 'string' || id.length === 0) return fail(400, 'missing_session_id')
        if (!dshSessions.has(id)) return fail(404, 'session_not_found')
        const answer = await dsh.usage({ sessionId: id })
        if (!answer.ok) return dshFail(answer)
        return ok({ usage: answer.reading })
      }

      default:
        return fail(404, 'not_found')
    }
  }
}
