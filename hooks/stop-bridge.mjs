import { readFile } from 'node:fs/promises'
import http from 'node:http'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DISCOVERY_SEGMENTS = ['.superworker', 'meta', 'stop-callback.json']
const EXPECTED_KIND = 'superworker-stop-callback'
const DEFAULT_TIMEOUT_MS = 5_000

/** The sidecar's own callback record: machine-local, beside the sidecar's registries. */
const CONDUCT_DISCOVERY_FILE = 'conduct-stop.json'
const CONDUCT_KIND = 'superworker-conduct-callback'

/**
 * Read and validate `<root>/.superworker/meta/stop-callback.json` — DSH's own record, which DSH
 * writes and this hook never rewrites.
 * Returns `null` when missing, unreadable, or malformed so the hook fails open.
 */
export async function readDiscovery(root) {
  if (typeof root !== 'string' || root.trim().length === 0) return null
  const file = join(root, ...DISCOVERY_SEGMENTS)
  let raw
  try {
    raw = await readFile(file, 'utf8')
  } catch {
    return null
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null
  const { kind, port, path, cookie, token } = parsed
  if (kind !== EXPECTED_KIND) return null
  if (typeof port !== 'number' || !Number.isInteger(port) || port <= 0 || port > 65_535) return null
  if (typeof path !== 'string' || !path.startsWith('/')) return null
  if (typeof cookie !== 'string' || cookie.length === 0) return null
  if (typeof token !== 'string' || token.length === 0) return null
  return { kind, port, path, cookie, token }
}

/**
 * Where this plugin keeps its runtime data, read off this module's own location: the hook ships
 * inside the plugin tree (`<plugin>/hooks/stop-bridge.mjs`), so its data directory is
 * `<plugin>/data` — the same directory the sidecar's `resolveConfig` falls back to. The two settings
 * that move the sidecar's data directory move this reader with it, in the same order the sidecar
 * reads them (`SW_SIDECAR_DATA_DIR`, then the host's `PLUGIN_DATA`), so one setting moves both; and
 * `SW_CONDUCT_DISCOVERY_FILE` names one file verbatim.
 */
export function conductDiscoveryCandidates(env = process.env) {
  if (typeof env.SW_CONDUCT_DISCOVERY_FILE === 'string' && env.SW_CONDUCT_DISCOVERY_FILE.length > 0) {
    return [env.SW_CONDUCT_DISCOVERY_FILE]
  }
  if (typeof env.SW_SIDECAR_DATA_DIR === 'string' && env.SW_SIDECAR_DATA_DIR.length > 0) {
    return [join(env.SW_SIDECAR_DATA_DIR, CONDUCT_DISCOVERY_FILE)]
  }
  if (typeof env.PLUGIN_DATA === 'string' && env.PLUGIN_DATA.length > 0) {
    return [join(env.PLUGIN_DATA, CONDUCT_DISCOVERY_FILE)]
  }
  const home = env.HOME ?? env.USERPROFILE ?? homedir()
  const hosted = join(home, '.gemini', 'antigravity', 'plugin_data', 'antigravity-superworker', CONDUCT_DISCOVERY_FILE)
  const local = join(dirname(dirname(fileURLToPath(import.meta.url))), 'data', CONDUCT_DISCOVERY_FILE)
  return hosted === local ? [hosted] : [hosted, local]
}

export function conductDiscoveryFile(env = process.env) {
  return conductDiscoveryCandidates(env)[0]
}

/** The real pid check: a signal-less knock; `EPERM` counts as alive (a process we may not signal). */
function pidIsAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

/**
 * Read and validate the sidecar's own callback record: the endpoint its control plane answers the
 * autonomous `Stop` on (`/conduct/stop`, bearer token) plus the ownership table — the sessions *that
 * process* opened. The record is the one fact that decides attribution, so it is judged strictly:
 * the loopback host, a live pid (a crashed sidecar's residual record can never steal a session), a
 * bearer credential, and a table of session ids. Anything unreadable answers `null`, and the hook
 * falls back to DSH's own road exactly as it did before this record existed.
 */
export async function readConductDiscovery(file = conductDiscoveryFile(), deps = {}) {
  const alive = deps.pidIsAlive ?? pidIsAlive
  let raw
  try {
    raw = await readFile(file, 'utf8')
  } catch {
    return null
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null
  const { kind, host, port, path, auth, token, pid, sessions } = parsed
  if (kind !== CONDUCT_KIND) return null
  if (host !== '127.0.0.1') return null
  if (typeof port !== 'number' || !Number.isInteger(port) || port <= 0 || port > 65_535) return null
  if (typeof path !== 'string' || !path.startsWith('/')) return null
  if (auth !== 'bearer') return null
  if (typeof token !== 'string' || token.length === 0) return null
  if (!Number.isInteger(pid) || pid < 1 || !alive(pid)) return null
  if (!Array.isArray(sessions)) return null
  return { kind, host, port, path, auth, token, pid, sessions: sessions.filter((id) => typeof id === 'string' && id.length > 0) }
}

/**
 * Send one loopback POST with `agent: false` so `HTTP_PROXY` / `HTTPS_PROXY` / `NODE_USE_ENV_PROXY`
 * are never consulted. The credential is the record's own: DSH's door takes the pinned cookie, the
 * sidecar's control plane takes the same secret as a bearer token (`auth: 'bearer'`).
 */
export function knockStopBridge(discovery, body, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolvePromise) => {
    const payload = JSON.stringify(body)
    const credential = discovery.auth === 'bearer'
      ? { Authorization: `Bearer ${discovery.token}` }
      : { Cookie: `${discovery.cookie}=${discovery.token}` }
    const req = http.request(
      {
        host: '127.0.0.1',
        port: discovery.port,
        path: discovery.path,
        method: 'POST',
        agent: false,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          ...credential,
        },
      },
      (res) => {
        let text = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => {
          text += chunk
        })
        res.on('end', () => {
          let json = null
          try {
            json = JSON.parse(text)
          } catch {
            json = null
          }
          resolvePromise({ ok: true, status: res.statusCode ?? 0, body: json })
        })
      },
    )
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('timeout'))
    })
    req.on('error', () => {
      resolvePromise({ ok: false, status: 0, body: null })
    })
    req.write(payload)
    req.end()
  })
}

/** Collect unique candidate workspace roots from `workspacePaths` and `cwd`. */
function candidateRoots(payload) {
  const seen = new Set()
  const roots = []
  const add = (value) => {
    if (typeof value !== 'string' || value.trim().length === 0) return
    const key = process.platform === 'win32' ? resolve(value).toLowerCase() : resolve(value)
    if (seen.has(key)) return
    seen.add(key)
    roots.push(value)
  }
  if (Array.isArray(payload?.workspacePaths)) {
    for (const p of payload.workspacePaths) add(p)
  }
  add(payload?.cwd)
  return roots
}

/**
 * Handle one Antigravity `Stop` hook payload.
 *
 * Hard-guards `fullyIdle === true` and a non-empty `conversationId` first — the probe's boundary, not
 * a preference: a round with background work still out fires an intermediate stop, and treating it
 * as a round's end would close a node that is still running.
 *
 * Then the one attribution question: whose session is this? A session named in the sidecar's own
 * callback record belongs to the sidecar's autonomous conductor, and the knock goes there and
 * nowhere else — DSH's door is never told about a session it does not hold. Every other session
 * takes the road this hook always took: each candidate workspace's DSH record under
 * `.superworker/meta/stop-callback.json`, the DSH door's own table doing the strict filtering as
 * before. Neither record present means nothing is knocked anywhere. A knock that fails stays failed:
 * attribution is a fact about ownership, never a fallback order, so a dead sidecar door is never
 * handed to DSH behind its back.
 *
 * Each answer names the road it took (`conduct` / `dsh`), so a caller can tell the two apart.
 */
export async function handleStopPayload(payload, options = {}) {
  if (!payload || typeof payload !== 'object') return []
  if (payload.fullyIdle !== true) return []
  if (typeof payload.conversationId !== 'string' || payload.conversationId.trim().length === 0) return []

  const roots = candidateRoots(payload)
  const body = {
    sessionId: payload.conversationId,
    fullyIdle: true,
    ...(typeof payload.terminationReason === 'string' && payload.terminationReason.length > 0 ? { terminationReason: payload.terminationReason } : {}),
    ...(typeof payload.error === 'string' && payload.error.length > 0 ? { error: payload.error } : {}),
  }

  const candidates = options.conductFile ? [options.conductFile] : conductDiscoveryCandidates()
  let conduct = null
  for (const candidate of candidates) {
    conduct = await readConductDiscovery(candidate, options)
    if (conduct !== null) break
  }
  if (conduct !== null && conduct.sessions.includes(payload.conversationId)) {
    const answer = await knockStopBridge(conduct, body, options.timeoutMs)
    return [{ road: 'conduct', ...answer }]
  }

  const results = []
  for (const root of roots) {
    const discovery = await readDiscovery(root)
    if (!discovery) continue
    const result = await knockStopBridge(discovery, body, options.timeoutMs)
    results.push({ road: 'dsh', root, ...result })
  }
  return results
}

async function readStdinText() {
  const chunks = []
  for await (const chunk of process.stdin) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function main() {
  try {
    const raw = await readStdinText()
    const payload = raw.trim().length > 0 ? JSON.parse(raw) : null
    await handleStopPayload(payload)
  } catch {
    /* Fail open silently: a broken or offline bridge must never block Antigravity. */
  } finally {
    process.stdout.write('{}\n')
  }
}

const isCli =
  typeof process.argv[1] === 'string' &&
  resolve(process.argv[1]).toLowerCase() === resolve(fileURLToPath(import.meta.url)).toLowerCase()

if (isCli) {
  main().then(() => process.exit(0), () => process.exit(0))
}
