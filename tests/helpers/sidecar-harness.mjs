import { spawn } from 'node:child_process'
import http from 'node:http'
import { fileURLToPath } from 'node:url'

/**
 * The one sidecar child harness the end-to-end tests share: the launcher (the child announces its
 * milestones on its own stderr, one JSON object per line exactly as `main.mjs` writes them — the
 * harness line-buffers, parses each complete line, and leaves an unparseable line in the raw
 * stderr for diagnosis), the time-boxed guards around event waits, the bearer-token loopback
 * request, and the pinned seconds-precision moment shape the records carry.
 */

/** The sidecar entry a child is spawned with. */
export const MAIN_SCRIPT = fileURLToPath(new URL('../../sidecars/superworker/main.mjs', import.meta.url))

/** The seconds-precision UTC moment the sidecar stamps on records and envelopes. */
export const SECONDS_SHAPE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

/** A pause that never holds the event loop open on its own. */
export function delay(ms) {
  return new Promise((resolvePromise) => {
    const timer = setTimeout(resolvePromise, ms)
    timer.unref?.()
  })
}

/** Time-boxed guard around an event wait: resolve the event, or throw when it never arrives. */
export function within(promise, ms, label) {
  const guard = delay(ms).then(() => {
    throw new Error(`${label} within ${ms}ms`)
  })
  return Promise.race([promise, guard]).finally(() => {
    guard.catch(() => {}) // the losing guard must not surface as an unhandled rejection
  })
}

/**
 * Start one sidecar child. `waitFor(name, ms)` hangs off the child's own announcement — it
 * resolves the moment the stderr carries the event line, and past its time box it rejects with
 * the recent raw stderr attached, so a hang names what the child actually said instead of a bare
 * label. `exitedPromise` resolves the child's exit code; `stderr()` hands back the raw stream.
 */
export function startSidecar(env) {
  const child = spawn(process.execPath, [MAIN_SCRIPT], {
    env: { ...process.env, ...env },
    stdio: ['pipe', 'ignore', 'pipe'],
    windowsHide: true,
  })
  let stderr = ''
  let pending = ''
  const events = []
  const waiters = new Map()
  const emit = (event) => {
    if (events.some((held) => held.event === event.event)) return
    events.push(event)
    const waiting = waiters.get(event.event)
    if (waiting !== undefined) {
      for (const waiter of [...waiting]) waiter.resolvePromise(event)
      waiters.delete(event.event)
    }
  }
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (chunk) => {
    stderr += chunk
    pending += chunk
    const lines = pending.split('\n')
    pending = lines.pop() ?? ''
    for (const line of lines) {
      const text = line.trim()
      if (text.length === 0) continue
      try {
        const event = JSON.parse(text)
        if (event && typeof event === 'object' && typeof event.event === 'string') emit(event)
      } catch {
        /* an unparseable line is no announcement; it stays in the raw stderr for diagnosis */
      }
    }
  })
  const waitFor = (name, ms) => new Promise((resolvePromise, rejectPromise) => {
    const found = events.find((event) => event.event === name)
    if (found !== undefined) {
      resolvePromise(found)
      return
    }
    const waiter = { resolvePromise, rejectPromise }
    const set = waiters.get(name) ?? new Set()
    set.add(waiter)
    waiters.set(name, set)
    if (ms !== undefined) {
      const guard = setTimeout(() => {
        if (set.delete(waiter)) {
          rejectPromise(new Error(
            `the sidecar never announced "${name}" within ${ms}ms — its recent stderr:\n${stderr.slice(-2000)}`,
          ))
        }
      }, ms)
      guard.unref?.()
    }
  })
  let exited = false
  const exitedPromise = new Promise((resolvePromise) => {
    child.once('close', (code) => {
      exited = true
      resolvePromise(code)
    })
  })
  return { child, waitFor, events: () => events, stderr: () => stderr, exited: () => exited, exitedPromise }
}

/**
 * One bearer-token loopback request to the sidecar's control plane; the JSON body rides back
 * parsed (`null` for an empty body), the way every endpoint test reads its answers.
 */
export function request(port, token, method, path, body) {
  return new Promise((resolvePromise, rejectPromise) => {
    const payload = body === undefined ? null : JSON.stringify(body)
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path,
        method,
        agent: false,
        headers: {
          ...(payload !== null ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...(token !== null ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let text = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => {
          text += chunk
        })
        res.on('end', () => resolvePromise({ status: res.statusCode, body: text.length > 0 ? JSON.parse(text) : null }))
      },
    )
    req.on('error', rejectPromise)
    if (payload !== null) req.write(payload)
    req.end()
  })
}
