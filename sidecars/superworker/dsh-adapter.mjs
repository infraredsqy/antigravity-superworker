import http from 'node:http'
import https from 'node:https'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * The DSH implementation of the harness adapter contract, as the symmetric inbound door spells it
 * for the Antigravity side: the sidecar's own `DshAdapter` (AG → DSH), the client face of the DSH
 * host's inbound local door — the health read and the five verbs `open / wake / status / stop /
 * usage`, ridden through the door the DSH host publishes. The credential-free direct web `/api`
 * road is gone: the web interface's admission policy rightly refuses an unauthenticated sidecar,
 * and no DSH-internal credential (cookie, launch token, stop-bridge token) is ever read here.
 *
 * Discovery: the DSH host publishes one per-process door file — `<dshHome>/superworker/doors/
 * <pid>.json`, carrying `kind`, `protocolVersion`, `pid`, `profile`, `port`, `host`, `token`,
 * `startedAt` — written when the door starts listening and removed by the host at exit, the same
 * convention the AG sidecar's own discovery file follows. The adapter scans the doors on demand:
 * an explicit `SW_DSH_DOOR_FILE` names one file verbatim, an explicit `SW_DSH_DOORS_DIR` moves
 * the directory, and the default is `<home>/.dsh/superworker/doors`. Each candidate file is
 * parsed, judged against the contract's shape, and pid-checked; the survivors are ordered latest
 * start first, so a freshly restarted DSH host wins as soon as its door file lands. The chosen
 * door is cached between calls, and exactly three words clear the cache and re-read the doors
 * once before the verdict stands: `ECONNREFUSED` (the chosen door's port died — the restart or
 * shutdown that rotates the file), and `401` / `403` (the cached token was rotated). When the
 * chosen door closes, its own exit cleanup removes the file or kills the pid, so the re-read
 * falls back to the remaining live doors — the later instance first, the survivors after it.
 *
 * The wire: every call is one loopback HTTP request bearing `Authorization: Bearer <token>` —
 * the door's own token, read from the door file, shared with nothing. `GET /health` answers the
 * door's own envelope; `POST /open` (`{ cwd, prompt, model? }`), `/wake` (`{ sessionId, message
 * }`), `/status` (`{ sessionId }`), `/stop` (`{ sessionId }`) and `/usage` (`{ sessionId }`)
 * mirror the harness verb outcomes: an answer is `{ ok: true, … }` or `{ ok: false, code, detail
 * }`, with `open` naming the new `sessionId` and `status` / `usage` carrying the verb's `reading`.
 *
 * Every call rides `dshLoopbackRequest`: plain `node:http`, `agent: false`, one request one
 * socket. This is the line the proxy environment cannot cross — Node's HTTP client reads no proxy
 * variable, so a shell with `http_proxy` / `https_proxy` / `NODE_USE_ENV_PROXY=1` pointing
 * somewhere else still reaches the loopback listener directly; `fetch` would silently inherit
 * exactly that chain. A verb aimed at no live door, or at a door that went away mid-call, is
 * refused as `dsh-offline` with the road named — never hung on and never guessed.
 */

/** Loopback calls are local answers, not downloads: two seconds is already generous. */
export const DEFAULT_REQUEST_TIMEOUT_MS = 2000

/** Where the doors live under the DSH home: `<dshHome>/superworker/doors`. */
const DOORS_DIR_SEGMENTS = ['.dsh', 'superworker', 'doors']
const DSH_HOME_DOORS_SEGMENTS = ['superworker', 'doors']

/** The contract's own door kind word and supported protocol versions. */
const EXPECTED_DOOR_KIND = 'superworker-dsh-door'
const SUPPORTED_PROTOCOL_VERSIONS = new Set(['1'])

/** The bearer token's floor, as the door contract demands (a fresh door writes far more). */
const DOOR_TOKEN_MIN_LENGTH = 16

/**
 * The default machine seams: the real loopback request, the real file reads, and the real pid
 * liveness check. Tests substitute any of them — and never need more than that.
 */
export function defaultDshDeps() {
  return {
    request: dshLoopbackRequest,
    readText: (path) => readFile(path, 'utf8'),
    readdir: (dir) => readdir(dir),
    pidIsAlive: defaultPidIsAlive,
  }
}

/** The real pid check: a signal-less knock; `EPERM` counts as alive (a process we may not signal). */
function defaultPidIsAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

/**
 * Resolve the door discovery settings. An explicit `SW_DSH_DOOR_FILE` wins verbatim (one file,
 * scanned alone); an explicit `SW_DSH_DOORS_DIR` moves the directory; an explicit `DSH_HOME`
 * moves the DSH home (`<DSH_HOME>/superworker/doors`); none of those leaves the default under
 * the home (`<home>/.dsh/superworker/doors`). A blank override counts as unset; a set-but-unusable
 * one (not a non-empty string), or the absence of any home, answers `null` — the caller refuses
 * with the setting's name, never a guessed road.
 */
export function resolveDoorDiscoveryConfig(env = process.env) {
  const doorFile = overrideOf(env.SW_DSH_DOOR_FILE)
  if (doorFile !== null) return { doorFile }
  const doorsDir = overrideOf(env.SW_DSH_DOORS_DIR)
  if (doorsDir !== null) return { doorsDir }
  const dshHome = overrideOf(env.DSH_HOME)
  if (dshHome !== null) return { doorsDir: join(dshHome, ...DSH_HOME_DOORS_SEGMENTS) }
  const home = homeOf(env)
  if (home === null) return null
  return { doorsDir: join(home, ...DOORS_DIR_SEGMENTS) }
}

function overrideOf(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

function homeOf(env) {
  if (typeof env.HOME === 'string' && env.HOME.trim().length > 0) return env.HOME.trim()
  if (typeof env.USERPROFILE === 'string' && env.USERPROFILE.trim().length > 0) return env.USERPROFILE.trim()
  return null
}

/**
 * One door file's content, judged once against the contract's shape: the fields the door writes,
 * each in its pinned type, the host loopback-only, the token past the floor, `startedAt` a
 * readable moment (the door's own timestamp spelling is its business; only orderability is
 * ours). A file that is not the shape answers the reason — the scan skips it and the no-door
 * refusal names the road, so a stray or hand-edited file can never route a dispatch into a wrong
 * port.
 */
export function validateDoorRecord(value, path) {
  const fail = (what) => ({ ok: false, detail: `the DSH door file at ${path} is not the contract's shape (${what})` })
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail('not an object')
  if (value.kind !== EXPECTED_DOOR_KIND) return fail(`kind is not ${EXPECTED_DOOR_KIND}`)
  if (typeof value.protocolVersion !== 'string' || !SUPPORTED_PROTOCOL_VERSIONS.has(value.protocolVersion)) {
    return fail('protocolVersion is not a supported version')
  }
  if (!Number.isInteger(value.pid) || value.pid < 1) return fail('pid is not a positive integer')
  if (typeof value.profile !== 'string' || value.profile.length === 0) return fail('profile is not a non-empty string')
  if (!Number.isInteger(value.port) || value.port < 1 || value.port > 65_535) return fail('port is out of range')
  if (value.host !== '127.0.0.1') return fail('host is not the loopback 127.0.0.1')
  if (typeof value.token !== 'string' || value.token.length < DOOR_TOKEN_MIN_LENGTH) return fail(`token is shorter than ${DOOR_TOKEN_MIN_LENGTH} characters`)
  if (typeof value.startedAt !== 'string' || !Number.isFinite(Date.parse(value.startedAt))) return fail('startedAt is not a readable moment')
  return {
    ok: true,
    door: {
      path,
      kind: value.kind,
      protocolVersion: value.protocolVersion,
      pid: value.pid,
      profile: value.profile,
      port: value.port,
      host: value.host,
      token: value.token,
      startedAt: value.startedAt,
    },
  }
}

/**
 * Read the doors once: the configured file, or every `*.json` in the configured directory, each
 * parsed, shape-checked, and pid-checked; the survivors sorted latest start first (a later start
 * wins; a tie falls to the larger pid so the choice stays deterministic). A file that is absent,
 * unreadable, malformed, shape-broken, or pid-dead is a skip — a crashed host's residual file can
 * never route a dispatch into a dead port. An empty survivors list is still an `ok` answer: the
 * honest reading is none, and the caller words the refusal with the road it scanned.
 */
export async function discoverDshDoors(deps, env = process.env) {
  const config = resolveDoorDiscoveryConfig(env)
  if (config === null) {
    return {
      ok: false,
      code: 'dsh-config-invalid',
      detail: 'the DSH door discovery settings are unusable — SW_DSH_DOOR_FILE / SW_DSH_DOORS_DIR must be non-empty strings when set, and a home directory must exist for the default',
    }
  }
  const paths = config.doorFile !== undefined
    ? [config.doorFile]
    : (await listDoorFiles(deps, config.doorsDir)).map((name) => join(config.doorsDir, name))
  const doors = []
  for (const path of paths) {
    let parsed
    try {
      parsed = JSON.parse(await deps.readText(path))
    } catch {
      continue
    }
    const checked = validateDoorRecord(parsed, path)
    if (!checked.ok) continue
    if (!deps.pidIsAlive(checked.door.pid)) continue
    doors.push(checked.door)
  }
  doors.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt) || b.pid - a.pid)
  return { ok: true, doors, config }
}

async function listDoorFiles(deps, doorsDir) {
  let names
  try {
    names = await deps.readdir(doorsDir)
  } catch {
    return []
  }
  return names.filter((name) => typeof name === 'string' && name.endsWith('.json')).sort()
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

/** One verb refusal, worded once: what was aimed where, and why it stopped. */
function refusal(code, detail) {
  return { ok: false, code, detail }
}

/** The sentence a transport failure earns: the door it aimed at and the OS's own word. */
function offlineDetail(door, route, error) {
  return `the DSH door did not answer at http://${door.host}:${door.port}${route} (${error?.message ?? String(error)}) — is \`dsh web\` running with its superworker inbound door on?`
}

/** The sentence no live door earns: the road that was scanned, with the fix. */
function noDoorDetail(config) {
  const scanned = config.doorFile !== undefined ? config.doorFile : config.doorsDir
  return `no live DSH door found at ${scanned} — the door file is absent, unreadable, malformed, or names a dead pid; is \`dsh web\` running with its superworker inbound door on?`
}

/** The sentence an admission refusal earns: the cached token did not survive the door's rotation. */
function unauthorizedDetail(door, route, status) {
  return `the DSH door refused ${route} with HTTP ${status} at http://${door.host}:${door.port} — the token read from ${door.path} does not match the process holding the port (the doors were re-read once before this refusal)`
}

/**
 * Judge one model hint: `provider/model` is the route spelling the engine carries; a bare word
 * names no provider anywhere on this road, and the caller of `open` is refused with the fix
 * instead of silently running the deployment default.
 */
function modelRouteOf(word) {
  const text = typeof word === 'string' ? word.trim() : ''
  if (text.length === 0) return { kind: 'none' }
  const at = text.indexOf('/')
  if (at > 0 && at < text.length - 1) return { kind: 'route', word: text }
  return { kind: 'bare', word: text }
}

/**
 * The session id an `/open` answer names: the door mirrors the verb outcome, so the id rides flat
 * (`sessionId`); a session-record shape (`session.id`) is accepted beside it for the same reason
 * the door file's field order is not pinned — the id is the one fact the receipt must carry.
 */
function sessionIdOf(parsed) {
  if (typeof parsed.sessionId === 'string' && parsed.sessionId.length > 0) return parsed.sessionId
  const session = parsed.session
  if (session !== null && typeof session === 'object' && typeof session.id === 'string' && session.id.length > 0) {
    return session.id
  }
  return null
}

/** Whether one refusal names a session the DSH host does not hold — the one gone. */
function isSessionNotFound(failed) {
  return failed.code === 'dsh-refused' && typeof failed.detail === 'string' && failed.detail.includes('session/not-found')
}

/**
 * The DSH harness adapter for the Antigravity side: health and the five verbs over the DSH host's
 * inbound local door. Every verb answers the harness-adapter outcome shape — `{ ok: true, … }`, or
 * `{ ok: false, code, detail }` with the refusal word the road itself earned (`dsh-offline`,
 * `dsh-unauthorized`, `dsh-config-invalid`, `dsh-refused`, `dsh-invalid-response`, or the verb's
 * own `verb-refused` for a request the road was never aimed at).
 *
 * @param deps - machine seams; absent reads the real machine through {@link defaultDshDeps}.
 * @param options.env - the discovery environment; absent reads `process.env`.
 */
export function createDshAdapter(deps = defaultDshDeps(), options = {}) {
  const env = options.env ?? process.env
  /** The chosen door, cached between calls; the three re-readable words below clear it. */
  let cache = { chosen: false, door: null }

  /** The door this call rides: the cached choice, or a fresh scan's latest-started survivor. */
  async function chosenDoor() {
    if (cache.chosen) return cache.door
    const found = await discoverDshDoors(deps, env)
    if (!found.ok || found.doors.length === 0) return null
    cache = { chosen: true, door: found.doors[0] }
    return cache.door
  }

  /**
   * One door call, judged once — transport, admission, envelope shape, business outcome — each
   * with its own refusal word. A dead port (`ECONNREFUSED`) or an admission refusal (`401` /
   * `403`) is re-readable: the door file changed under the cache (a restart, a token or port
   * rotation, an exit), so the cache clears and the doors are re-read once before the verdict
   * stands. Any other word is final on the first answer.
   */
  async function doorCall(route, init, read) {
    const first = await doorAttempt(route, init, read)
    if (!first.reread) return first.verdict
    cache = { chosen: false, door: null }
    const second = await doorAttempt(route, init, read)
    return second.verdict
  }

  async function doorAttempt(route, init, read) {
    const config = resolveDoorDiscoveryConfig(env)
    if (config === null) {
      return {
        verdict: refusal(
          'dsh-config-invalid',
          'the DSH door discovery settings are unusable — SW_DSH_DOOR_FILE / SW_DSH_DOORS_DIR must be non-empty strings when set, and a home directory must exist for the default',
        ),
        reread: false,
      }
    }
    const door = await chosenDoor()
    if (door === null) return { verdict: refusal('dsh-offline', noDoorDetail(config)), reread: false }
    let answer
    try {
      answer = await deps.request(`http://${door.host}:${door.port}${route}`, {
        method: init.method ?? 'POST',
        headers: {
          authorization: `Bearer ${door.token}`,
          ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(init.body === undefined ? {} : { body: init.body }),
      })
    } catch (error) {
      return {
        verdict: refusal('dsh-offline', offlineDetail(door, route, error)),
        reread: error?.code === 'ECONNREFUSED',
      }
    }
    if (answer.status === 401 || answer.status === 403) {
      return { verdict: refusal('dsh-unauthorized', unauthorizedDetail(door, route, answer.status)), reread: true }
    }
    let parsed
    try {
      parsed = JSON.parse(answer.text)
    } catch {
      return { verdict: refusal('dsh-invalid-response', `${route} answered HTTP ${answer.status} with a body that is not JSON`), reread: false }
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { verdict: refusal('dsh-invalid-response', `${route} answered HTTP ${answer.status} with a body that is not a JSON object`), reread: false }
    }
    if (parsed.ok !== true) {
      const code = typeof parsed.code === 'string' ? parsed.code : 'unknown'
      const detail = typeof parsed.detail === 'string' ? parsed.detail : ''
      return { verdict: refusal('dsh-refused', `${route} refused: ${code}${detail.length > 0 ? ` — ${detail}` : ''}`), reread: false }
    }
    return { verdict: read(parsed, door), reread: false }
  }

  /** Read the door's own health envelope — the road's lightest call, and the probe's substance. */
  async function health() {
    return doorCall('/health', { method: 'GET' }, (parsed, door) => {
      if (parsed.pid !== undefined && parsed.pid !== door.pid) {
        return refusal('dsh-invalid-response', `/health named pid ${JSON.stringify(parsed.pid)} but the door file at ${door.path} records pid ${door.pid}`)
      }
      return { ok: true, pid: door.pid, profile: door.profile, protocolVersion: door.protocolVersion }
    })
  }

  return {
    /**
     * Whether the DSH door answers at all — the probe a caller runs before a dispatch. Any answer
     * the door itself earned (even a refusal) proves the road alive; only the offline and
     * configuration words mean no road.
     */
    async probe() {
      const answer = await health()
      if (answer.ok) return { ok: true }
      if (answer.code === 'dsh-offline' || answer.code === 'dsh-config-invalid') {
        return { ok: false, code: answer.code, detail: answer.detail }
      }
      return { ok: true, refused: answer.detail }
    },

    health,

    /**
     * Open the session that works one cell: one `/open` call carrying the workspace root, the
     * first instruction and — when a full `provider/model` route is named — the route verbatim.
     * The answer is the receipt the moment the door names the session id; the session is live in
     * the DSH GUI from that answer on, which is the door road's whole point.
     */
    async open({ cwd, prompt, model } = {}) {
      if (typeof cwd !== 'string' || cwd.trim().length === 0) return refusal('verb-refused', 'open names no workspace root (cwd)')
      if (typeof prompt !== 'string' || prompt.trim().length === 0) return refusal('verb-refused', 'open carries no first instruction (prompt)')
      const route = modelRouteOf(model)
      if (route.kind === 'bare') {
        return refusal(
          'verb-refused',
          `the model hint "${route.word}" names no provider — pass the full provider/model route or none at all`,
        )
      }
      const body = { cwd, prompt }
      if (route.kind === 'route') body.model = route.word
      return doorCall('/open', { body: JSON.stringify(body) }, (parsed) => {
        const sessionId = sessionIdOf(parsed)
        if (sessionId === null) return refusal('dsh-invalid-response', '/open named no session id in its answer')
        return { ok: true, sessionId, state: typeof parsed.state === 'string' ? parsed.state : 'created' }
      })
    },

    /** Hand one session its next instruction — the door road's rework verb. */
    async wake({ sessionId, message } = {}) {
      if (typeof sessionId !== 'string' || sessionId.trim().length === 0) return refusal('verb-refused', 'wake names no session id')
      if (typeof message !== 'string' || message.trim().length === 0) return refusal('verb-refused', 'wake carries no message')
      return doorCall('/wake', { body: JSON.stringify({ sessionId, message }) }, () => ({ ok: true }))
    },

    /**
     * Read one session's state off the door. The door's `reading` is the verdict: `gone` is the
     * one gone — and a refusal that names `session/not-found` reads gone too, the one answer the
     * mirror admits; anything else is a refusal, never a fabricated reading.
     */
    async status({ sessionId } = {}) {
      if (typeof sessionId !== 'string' || sessionId.trim().length === 0) return refusal('verb-refused', 'status names no session id')
      const verdict = await doorCall('/status', { body: JSON.stringify({ sessionId }) }, (parsed) => {
        const reading = parsed.reading
        if (reading === null || typeof reading !== 'object') {
          return refusal('dsh-invalid-response', '/status answered no reading in its envelope')
        }
        if (reading.state === 'gone') return { ok: true, reading: { session: sessionId, state: 'gone' } }
        if (reading.state === 'unknown') return { ok: true, reading: { session: sessionId, state: 'unknown' } }
        if (reading.state !== 'alive') {
          return refusal('dsh-invalid-response', `/status answered an unreadable state (${JSON.stringify(reading.state)})`)
        }
        return { ok: true, reading: { session: sessionId, state: 'alive', running: reading.running === true } }
      })
      if (!verdict.ok && isSessionNotFound(verdict)) {
        return { ok: true, reading: { session: sessionId, state: 'gone' } }
      }
      return verdict
    },

    /**
     * Stop one session through the door. The ack says the stop was requested and carried; how the
     * DSH host treats the session then is the host's own business, said by its answer alone.
     */
    async stop({ sessionId } = {}) {
      if (typeof sessionId !== 'string' || sessionId.trim().length === 0) return refusal('verb-refused', 'stop names no session id')
      return doorCall('/stop', { body: JSON.stringify({ sessionId }) }, () => ({ ok: true }))
    },

    /**
     * Read one session's spend off the door — DSH sums its own journal behind the door (the page
     * walk is the host's business now), so the counts must be readable non-negative numbers, and
     * anything else is a refusal — never a partial sum dressed up as a reading.
     */
    async usage({ sessionId } = {}) {
      if (typeof sessionId !== 'string' || sessionId.trim().length === 0) return refusal('verb-refused', 'usage names no session id')
      return doorCall('/usage', { body: JSON.stringify({ sessionId }) }, (parsed) => {
        const reading = parsed.reading
        if (reading === null || typeof reading !== 'object') {
          return refusal('dsh-invalid-response', '/usage answered no reading in its envelope')
        }
        const counts = {}
        for (const field of ['input', 'cacheRead', 'output']) {
          const value = reading[field]
          if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
            return refusal('dsh-invalid-response', `/usage carried an unreadable ${field} count (${JSON.stringify(value)})`)
          }
          counts[field] = value
        }
        return { ok: true, reading: { session: sessionId, input: counts.input, cacheRead: counts.cacheRead, output: counts.output } }
      })
    },
  }
}
