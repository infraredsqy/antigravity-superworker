import { stat } from 'node:fs/promises'
import { timingSafeEqual } from 'node:crypto'
import { isAbsolute } from 'node:path'
import { createDshAdapter, defaultDshDeps, resolveDshWebConfig } from './dsh-adapter.mjs'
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
 * `GET /dsh/usage` sums one session's spend off DSH's own journal. The answers reuse the pinned
 * envelope and the pinned session shape; a verb the DSH road refused answers 200 with the mapped
 * error word (`dsh_offline`, `dsh_unauthorized`, `dsh_invalid_response`, `dsh_refused`) exactly
 * the way an executor failure does. DSH sessions are not the executor registry's — the reverse
 * face keeps its own in-memory table (id → project), so it speaks only for sessions this process
 * minted, and the registry file stays the AG sessions' alone.
 */

const REQUEST_KEYS = ['path', 'project', 'sessionId', 'prompt', 'model']

/** The adapter refusal word each DSH road outcome maps to; anything unnamed is a plain refusal. */
const DSH_ERROR_WORDS = {
  'dsh-offline': 'dsh_offline',
  'dsh-unauthorized': 'dsh_unauthorized',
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

export function createRequestHandler(ctx) {
  const { token, protocolVersion, registry, executor, readProjectRecords } = ctx
  const startedAtMs = ctx.startedAtMs ?? Date.now()
  const ok = (body) => ({ status: 200, body: { ok: true, protocolVersion, ...body } })
  const fail = (status, error) => ({ status, body: { ok: false, protocolVersion, error } })
  const dshFail = (answer) => ({ status: 200, body: { ok: false, protocolVersion, error: DSH_ERROR_WORDS[answer.code] ?? 'dsh_refused' } })

  /** The AG → DSH road: the adapter from the caller when one is injected, else the machine's. */
  const dshWeb = ctx.dsh === undefined ? resolveDshWebConfig() : undefined
  const dsh = ctx.dsh ?? (dshWeb === null ? null : createDshAdapter(defaultDshDeps(), dshWeb))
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
        if (dsh === null) return { status: 200, body: { ok: false, protocolVersion, error: 'dsh_config_invalid' } }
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
        if (dsh === null) return { status: 200, body: { ok: false, protocolVersion, error: 'dsh_config_invalid' } }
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
        if (dsh === null) return { status: 200, body: { ok: false, protocolVersion, error: 'dsh_config_invalid' } }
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
          state: answer.reading.running === true ? 'running' : 'idle',
          createdAt: tracked.createdAt,
          updatedAt: nowSeconds(),
        }
        return ok({ session })
      }

      case '/dsh/sessions/stop': {
        if (!isPost) return fail(405, 'method_not_allowed')
        if (dsh === null) return { status: 200, body: { ok: false, protocolVersion, error: 'dsh_config_invalid' } }
        const tracked = typeof body.sessionId === 'string' ? dshSessions.get(body.sessionId) : undefined
        if (!tracked) return fail(404, 'session_not_found')
        const answer = await dsh.stop({ sessionId: body.sessionId })
        if (!answer.ok) return dshFail(answer)
        return ok({ session: { id: body.sessionId, project: tracked.project, state: 'stopped', createdAt: tracked.createdAt, updatedAt: nowSeconds() } })
      }

      case '/dsh/usage': {
        if (!isGet) return fail(405, 'method_not_allowed')
        if (dsh === null) return { status: 200, body: { ok: false, protocolVersion, error: 'dsh_config_invalid' } }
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
