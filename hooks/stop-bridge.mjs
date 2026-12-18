import { runIfMain, readStdinText } from '../shared/cli.mjs'
import { readValidatedJsonRecord } from '../shared/json-record.mjs'
import { SIDECAR_TOKEN_MIN_LENGTH, discoveryCandidates, loopbackPost, pidIsAlive } from '../shared/sidecar.mjs'

const DEFAULT_TIMEOUT_MS = 5_000

/** The sidecar's own callback record: machine-local, beside the sidecar's registries. */
const CONDUCT_DISCOVERY_FILE = 'conduct-stop.json'
const CONDUCT_KIND = 'superworker-conduct-callback'

/**
 * Where this plugin keeps its runtime data, read off this module's own location: the hook ships
 * inside the plugin tree (`<plugin>/hooks/stop-bridge.mjs`), so its data directory is
 * `<plugin>/data` — the same directory the sidecar's `resolveConfig` falls back to.
 */
export function conductDiscoveryCandidates(env = process.env) {
  return discoveryCandidates({
    fileName: CONDUCT_DISCOVERY_FILE,
    directEnv: 'SW_CONDUCT_DISCOVERY_FILE',
    env,
    moduleUrl: import.meta.url,
  })
}

export function conductDiscoveryFile(env = process.env) {
  return conductDiscoveryCandidates(env)[0]
}

/**
 * Read and validate the sidecar's own callback record: the endpoint its control plane answers the
 * local `Stop` on (`/conduct/stop`, bearer token) plus the ownership table — the AG sessions *this
 * process* opened.
 */
export async function readConductDiscovery(file = conductDiscoveryFile(), deps = {}) {
  const alive = deps.pidIsAlive ?? pidIsAlive
  return readValidatedJsonRecord(file, CONDUCT_KIND, (parsed) => {
    const { kind, host, port, path, auth, token, pid, sessions } = parsed
    if (host !== '127.0.0.1') return null
    if (typeof port !== 'number' || !Number.isInteger(port) || port <= 0 || port > 65_535) return null
    if (typeof path !== 'string' || !path.startsWith('/')) return null
    if (auth !== 'bearer') return null
    if (typeof token !== 'string' || token.length < SIDECAR_TOKEN_MIN_LENGTH) return null
    if (!Number.isInteger(pid) || pid < 1 || !alive(pid)) return null
    if (!Array.isArray(sessions)) return null
    return { kind, host, port, path, auth, token, pid, sessions: sessions.filter((id) => typeof id === 'string' && id.length > 0) }
  })
}

/**
 * Send one knock to the conduct stop bridge — the shared loopback POST wrapper with the hook's
 * own 5s default and fail-open error semantics (`{ ok: false, status: 0, body: null }`).
 */
export function knockStopBridge(discovery, body, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return loopbackPost({ port: discovery.port, path: discovery.path, token: discovery.token, body, timeoutMs })
}

/**
 * Handle one Antigravity `Stop` hook payload for conductor-owned local sessions.
 */
export async function handleStopPayload(payload, options = {}) {
  if (!payload || typeof payload !== 'object') return []
  if (payload.fullyIdle !== true) return []
  if (typeof payload.conversationId !== 'string' || payload.conversationId.trim().length === 0) return []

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

  return []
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

runIfMain(import.meta.url, main, { failOpen: true })
