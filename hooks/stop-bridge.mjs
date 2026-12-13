import { readFile } from 'node:fs/promises'
import http from 'node:http'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DISCOVERY_SEGMENTS = ['.superworker', 'meta', 'stop-callback.json']
const EXPECTED_KIND = 'superworker-stop-callback'
const DEFAULT_TIMEOUT_MS = 5_000

/**
 * Read and validate `<root>/.superworker/meta/stop-callback.json`.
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
 * Send one loopback POST to DSH's stop-bridge endpoint with `agent: false`
 * so `HTTP_PROXY` / `HTTPS_PROXY` / `NODE_USE_ENV_PROXY` are never consulted.
 */
export function knockStopBridge(discovery, body, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolvePromise) => {
    const payload = JSON.stringify(body)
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
          Cookie: `${discovery.cookie}=${discovery.token}`,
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
 * Hard-guards `fullyIdle === true` and a non-empty `conversationId`, then knocks every
 * valid `.superworker/meta/stop-callback.json` found under the session's workspace roots.
 */
export async function handleStopPayload(payload, options = {}) {
  if (!payload || typeof payload !== 'object') return []
  if (payload.fullyIdle !== true) return []
  if (typeof payload.conversationId !== 'string' || payload.conversationId.trim().length === 0) return []

  const roots = candidateRoots(payload)
  const body = {
    sessionId: payload.conversationId,
    fullyIdle: true,
    ...(typeof payload.terminationReason === 'string' ? { terminationReason: payload.terminationReason } : {}),
    ...(typeof payload.error === 'string' && payload.error.length > 0 ? { error: payload.error } : {}),
  }

  const results = []
  for (const root of roots) {
    const discovery = await readDiscovery(root)
    if (!discovery) continue
    const result = await knockStopBridge(discovery, body, options.timeoutMs)
    results.push({ root, ...result })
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
    /* Fail open silently: a broken or offline DSH bridge must never block Antigravity. */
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
