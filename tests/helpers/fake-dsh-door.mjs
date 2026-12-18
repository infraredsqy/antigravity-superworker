import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** The fixed default bearer token the fake demands — and the one a door record names by default. */
export const FAKE_DOOR_TOKEN = 'fake-door-token-0123456789abcdef'

/**
 * The `superworker-dsh-door` record the real DSH host would write beside its `dsh web` process —
 * one file per live pid in the doors directory. One assembly for every test that lays a door file,
 * so the record contract evolves in one place; `overrides` drives the broken-field refusals.
 */
export function dshDoorRecord({ pid = process.pid, profile = 'web', port, host = '127.0.0.1', token = FAKE_DOOR_TOKEN, startedAt = new Date().toISOString(), overrides = {} } = {}) {
  return { kind: 'superworker-dsh-door', protocolVersion: '1', pid, profile, port, host, token, startedAt, ...overrides }
}

/** Lay one door record into the doors directory under `name`, pretty-printed with a trailing newline. */
export async function writeDshDoorFile(doorsDir, name, record) {
  await mkdir(doorsDir, { recursive: true })
  await writeFile(join(doorsDir, name), `${JSON.stringify(record, null, 2)}\n`, 'utf8')
}

/**
 * One fake DSH inbound door for the AG-side tests: the bearer-authed loopback roads the real
 * door serves (`GET /health`, `POST /open|/wake|/status|/stop|/usage`), with the verb-outcome
 * answer shapes the door contract spells (`{ ok: true, … }` / `{ ok: false, code, detail }`,
 * `open` naming a `sessionId`, `status` / `usage` carrying a `reading`). Never a real `dsh web` —
 * the adapter tests drive this fake, and the sidecar's reverse-endpoint tests point a temporary
 * `doors/*.json` at it. Options:
 * - `token`   — the bearer token the fake demands (default a fixed ≥16-character word).
 * - `pid`     — the pid `/health` names (default a fixed stand-in).
 * - `profile` — the profile `/health` names (default `web`).
 * - `usageReading` — the counts `/usage` answers (default a fixed triple).
 * - `goneSessionIds` — session ids whose `/status` answers a `gone` reading.
 * - `fault()` — per-request fault word: `not-json` (a body that is not JSON), `wrong-shape`
 *   (an `ok:true` envelope missing the verb's own fields), `refuse` (an `ok:false` door
 *   refusal), `pid-mismatch` (`/health` naming another pid).
 */
export async function startFakeDshDoor(options = {}) {
  const tokens = new Set(options.tokens ?? [options.token ?? FAKE_DOOR_TOKEN])
  const pid = options.pid ?? 424242
  const profile = options.profile ?? 'web'
  const state = {
    health: 0,
    opens: [],
    wakes: [],
    statuses: [],
    stops: [],
    usages: [],
    /** Bearer refusals: the count that proves a right or wrong token rode the call. */
    refusals: 0,
    /** Sessions this fake minted: id → the `running` word `/status` answers. */
    known: new Map(),
  }
  const goneIds = new Set(options.goneSessionIds ?? [])
  const usageReading = options.usageReading ?? { input: 15, cacheRead: 100, output: 6 }
  let requireExplicitModel = options.requireExplicitModel !== false
  const server = createServer((req, res) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      const bearer = req.headers.authorization
      const presented = typeof bearer === 'string' && bearer.startsWith('Bearer ') ? bearer.slice('Bearer '.length) : null
      if (presented === null || !tokens.has(presented)) {
        state.refusals += 1
        res.writeHead(401, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: false, code: 'unauthorized', detail: 'bad bearer token' }))
        return
      }
      let body = {}
      if (chunks.length > 0) {
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        } catch {
          body = {}
        }
      }
      const answer = (value) => {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(value))
      }
      const doorRefuse = (code, detail) => answer({ ok: false, protocolVersion: '1', code, detail })
      const fault = options.fault?.()
      if (fault === 'not-json') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end('<html>not json</html>')
        return
      }
      switch (`${req.method} ${req.url.split('?')[0]}`) {
        case 'GET /health': {
          state.health += 1
          if (fault === 'pid-mismatch') answer({ ok: true, pid: pid + 1, profile, protocolVersion: '1' })
          else answer({ ok: true, pid, profile, protocolVersion: '1' })
          return
        }
        case 'POST /open': {
          if (requireExplicitModel && (typeof body.model !== 'string' || body.model.trim().length === 0)) {
            return doorRefuse(
              'model_required',
              'this host requires an explicit model on opens through the inbound door; name the model to run on, or turn requireExplicitModel off on the receiving host',
            )
          }
          state.opens.push({ ...body })
          if (fault === 'refuse') return doorRefuse('door/refused', 'not now')
          if (fault === 'wrong-shape') return answer({ ok: true, note: 'no session id here' })
          const sessionId = `door-${state.opens.length}`
          state.known.set(sessionId, false)
          answer({ ok: true, sessionId, state: 'created' })
          return
        }
        case 'POST /wake': {
          state.wakes.push({ ...body })
          if (fault === 'refuse' || !state.known.has(body.sessionId)) return doorRefuse('session/not-found', `no such session: ${body.sessionId}`)
          state.known.set(body.sessionId, true)
          answer({ ok: true })
          return
        }
        case 'POST /status': {
          state.statuses.push({ ...body })
          if (goneIds.has(body.sessionId)) return answer({ ok: true, reading: { session: body.sessionId, state: 'gone' } })
          if (fault === 'refuse' || !state.known.has(body.sessionId)) return doorRefuse('session/not-found', `no such session: ${body.sessionId}`)
          if (fault === 'wrong-shape') return answer({ ok: true })
          answer({ ok: true, reading: { session: body.sessionId, state: 'alive', running: state.known.get(body.sessionId) === true } })
          return
        }
        case 'POST /stop': {
          state.stops.push({ ...body })
          if (fault === 'refuse' || !state.known.has(body.sessionId)) return doorRefuse('session/not-found', `no such session: ${body.sessionId}`)
          state.known.set(body.sessionId, false) // a stopped session's journal stays readable
          answer({ ok: true })
          return
        }
        case 'POST /usage': {
          state.usages.push({ ...body })
          if (fault === 'refuse' || !state.known.has(body.sessionId)) return doorRefuse('session/not-found', `no such session: ${body.sessionId}`)
          if (fault === 'wrong-shape') return answer({ ok: true, reading: { session: body.sessionId, input: 'many' } })
          answer({ ok: true, reading: { session: body.sessionId, ...usageReading } })
          return
        }
        default: {
          res.writeHead(404, { 'Content-Type': 'text/plain' })
          res.end('not found')
        }
      }
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return {
    server,
    state,
    pid,
    profile,
    port() {
      return server.address().port
    },
    url() {
      return `http://127.0.0.1:${server.address().port}`
    },
    setRunning(sessionId, running) {
      if (state.known.has(sessionId)) state.known.set(sessionId, running)
    },
    /** Retire one accepted token — the rotation a re-read must recover from. */
    retireToken(token) {
      tokens.delete(token)
    },
    async stop() {
      server.close()
      server.closeAllConnections()
      await once(server, 'close')
    },
  }
}
