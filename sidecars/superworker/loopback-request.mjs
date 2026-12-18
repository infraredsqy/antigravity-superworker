import http from 'node:http'
import https from 'node:https'

/**
 * The one loopback HTTP(S) request the sidecars share — plain `node:http` / `node:https`,
 * `agent: false`, one request one socket. This is the line a proxy environment cannot cross:
 * Node's HTTP(S) client reads no proxy variable, so a shell with `http_proxy` /
 * `https_proxy` / `NODE_USE_ENV_PROXY=1` pointing somewhere else still reaches the loopback
 * listener directly; `fetch` would silently inherit exactly that chain.
 *
 * The protection semantics live here once: a wall-clock timeout *and* a socket-inactivity
 * timeout (whichever fires first destroys the request), and a response-size ceiling enforced
 * mid-stream — a body past the ceiling is destroyed and the call rejects, never buffered to
 * completion. Loopback calls are local answers, not downloads. Every door on top of this seam
 * only adds its own headers and its own reading of the answered envelope; the default ceiling is
 * the shared one and a caller may pass a stricter `maxBytes`, never a looser need than the door's
 * own contract.
 */

/** The loopback seam's default timeout: two seconds is already generous for a local answer. */
export const DEFAULT_LOOPBACK_TIMEOUT_MS = 2000

/** The loopback seam's default response ceiling: local JSON answers, not downloads. */
export const DEFAULT_MAX_RESPONSE_BYTES = 5 * 1024 * 1024

/**
 * One loopback request. The target is either `{ url }` (a string or `URL`; `https` by its
 * protocol) or `{ hostname, port, path?, tls? }` (the host/port spelling). `init` carries
 * `method`, `headers`, `body` (a string; sent with a `content-length`), `timeoutMs` and
 * `maxBytes`. Answers `{ status, text }`; rejects on timeout, transport error, response error,
 * or a body past the ceiling.
 */
export function loopbackRequest(target, init = {}) {
  const timeoutMs = init.timeoutMs ?? DEFAULT_LOOPBACK_TIMEOUT_MS
  const maxBytes = init.maxBytes ?? DEFAULT_MAX_RESPONSE_BYTES
  const payload = init.body === undefined ? undefined : Buffer.from(init.body, 'utf8')
  const url = target.url !== undefined ? (typeof target.url === 'string' ? new URL(target.url) : target.url) : null
  const tls = url === null && target.tls === true
  const transport = url !== null
    ? (url.protocol === 'https:' ? https : http)
    : (tls ? https : http)
  const options = {
    method: init.method ?? 'GET',
    agent: false,
    timeout: timeoutMs,
    headers: {
      ...(payload === undefined ? {} : { 'content-length': String(payload.length) }),
      ...init.headers,
    },
    ...(url === null
      ? { hostname: target.hostname, port: target.port, path: target.path ?? '/', ...(tls ? { rejectUnauthorized: false } : {}) }
      : {}),
  }
  return new Promise((resolvePromise, rejectPromise) => {
    let settled = false
    let timer
    const settleOk = (value) => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      resolvePromise(value)
    }
    const settleErr = (error) => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      rejectPromise(error)
    }
    const timedOut = () => {
      request.destroy()
      settleErr(new Error(`loopback request timed out after ${timeoutMs}ms${url !== null ? `: ${url.href ?? url}` : ''}`))
    }
    const args = url !== null ? [url, options] : [options]
    const request = transport.request(...args, (response) => {
      const chunks = []
      let totalBytes = 0
      response.on('error', settleErr)
      response.on('data', (chunk) => {
        if (settled) return
        const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
        totalBytes += buf.length
        if (totalBytes > maxBytes) {
          request.destroy()
          settleErr(new Error(`loopback response exceeded ${maxBytes} bytes`))
          return
        }
        chunks.push(buf)
      })
      response.on('end', () => settleOk({ status: response.statusCode ?? 0, text: Buffer.concat(chunks).toString('utf8') }))
    })
    timer = setTimeout(timedOut, timeoutMs)
    timer.unref?.()
    request.on('timeout', timedOut)
    request.on('error', settleErr)
    if (payload !== undefined) request.write(payload)
    request.end()
  })
}
