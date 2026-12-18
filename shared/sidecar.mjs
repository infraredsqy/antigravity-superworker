/**
 * Shared sidecar plumbing for the plugin's glue surfaces (hooks + MCP): the discovery-file
 * candidate cascade, the pid liveness knock, and one loopback POST wrapper. One implementation
 * instead of the pair that used to live separately in `hooks/stop-bridge.mjs` and
 * `mcp/superworker-mcp.mjs` and had already drifted (token floor, timeout mechanism, error
 * semantics).
 */
import http from 'node:http'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Loopback POST timeout, applied unless the caller passes its own `timeoutMs`. */
export const LOOPBACK_POST_TIMEOUT_MS = 5_000

/**
 * The bearer-token floor every sidecar record reader demands. Basis: the sidecar mints tokens
 * as `randomBytes(24).toString('hex')` (48 chars) and accepts a `SW_SIDECAR_TOKEN` override only
 * at ≥ 16 characters (`sidecars/superworker/main.mjs`); the DSH door contract carries the same 16
 * floor (`sidecars/superworker/dsh-adapter.mjs` `DOOR_TOKEN_MIN_LENGTH`). A shorter string can
 * never be a genuine sidecar token, so every reader refuses it instead of merely asking non-empty.
 */
export const SIDECAR_TOKEN_MIN_LENGTH = 16

/**
 * The env var that pins one exact discovery file, overriding the whole cascade. Each surface
 * keeps its own name: the hooks' stop bridge answers to `SW_CONDUCT_DISCOVERY_FILE`, the MCP's
 * sidecar discovery to `SW_SIDECAR_DISCOVERY_FILE`.
 */
export const DISCOVERY_FILE_ENV = 'SW_SIDECAR_DISCOVERY_FILE'

/** Host-of-first-resort: where the hosted (installed) plugin keeps its runtime data. */
function hostedDataRoot(home) {
  return join(home, '.gemini', 'antigravity', 'plugin_data', 'antigravity-superworker')
}

/**
 * The discovery-file candidates for one record name, in knock order: an explicit env override
 * (`directEnv`, the calling surface's own pin — `SW_CONDUCT_DISCOVERY_FILE` for the hooks,
 * `SW_SIDECAR_DISCOVERY_FILE` for the MCP), then `SW_SIDECAR_DATA_DIR`, then `PLUGIN_DATA`,
 * then the hosted fixed path, then this plugin tree's own `data/` (deduped when it coincides
 * with the hosted one). `moduleUrl` is the calling module's `import.meta.url`; the plugin root
 * is one level above it (both `hooks/*.mjs` and `mcp/*.mjs` sit directly under the plugin root).
 */
export function discoveryCandidates({ fileName, directEnv = DISCOVERY_FILE_ENV, env = process.env, home, moduleUrl }) {
  if (typeof env[directEnv] === 'string' && env[directEnv].length > 0) {
    return [env[directEnv]]
  }
  if (typeof env.SW_SIDECAR_DATA_DIR === 'string' && env.SW_SIDECAR_DATA_DIR.length > 0) {
    return [join(env.SW_SIDECAR_DATA_DIR, fileName)]
  }
  if (typeof env.PLUGIN_DATA === 'string' && env.PLUGIN_DATA.length > 0) {
    return [join(env.PLUGIN_DATA, fileName)]
  }
  const resolvedHome = typeof home === 'string' && home.length > 0 ? home : (env.HOME ?? env.USERPROFILE ?? homedir())
  const pluginRoot = resolve(dirname(fileURLToPath(moduleUrl)), '..')
  const hosted = join(hostedDataRoot(resolvedHome), fileName)
  const local = join(pluginRoot, 'data', fileName)
  return hosted === local ? [hosted] : [hosted, local]
}

/** The real pid check: a signal-less knock; `EPERM` counts as alive (a process we may not signal). */
export function pidIsAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

/**
 * Send one loopback POST to a live sidecar route with `agent: false` so `HTTP_PROXY` /
 * `HTTPS_PROXY` / `NODE_USE_ENV_PROXY` are never consulted, and a bearer token attached.
 * Resolves `{ ok: true, status, body }` on any HTTP answer (`body` is the parsed JSON or
 * `null` when the body is not JSON). On a transport error or timeout it resolves
 * `{ ok: false, status: 0, body: null }` — unless `rejectOnError` is set, in which case the
 * error propagates (the MCP surface turns it into a tool error; the hooks fail open).
 */
export function loopbackPost({ port, path, token, body, timeoutMs = LOOPBACK_POST_TIMEOUT_MS, rejectOnError = false }) {
  return new Promise((resolvePromise, rejectPromise) => {
    const payload = JSON.stringify(body)
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path,
        method: 'POST',
        agent: false,
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(payload),
          authorization: `Bearer ${token}`,
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = []
        res.setEncoding('utf8')
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          let json = null
          try {
            json = JSON.parse(chunks.join(''))
          } catch {
            json = null
          }
          resolvePromise({ ok: true, status: res.statusCode ?? 0, body: json })
        })
      },
    )
    req.on('timeout', () => req.destroy(new Error('sidecar request timed out')))
    req.on('error', (error) => {
      if (rejectOnError) rejectPromise(error)
      else resolvePromise({ ok: false, status: 0, body: null })
    })
    req.write(payload)
    req.end()
  })
}
