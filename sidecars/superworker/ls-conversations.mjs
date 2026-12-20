import http from 'node:http'
import https from 'node:https'
import { parseLsAddressEnv } from './model-catalog.mjs'

/**
 * The Antigravity Language Server's session listing: the one native client for
 * `ListConversations` (the Connect-RPC door's CSRF double header, the TLS scheme probe, the
 * timeout and the response ceiling), with the address read off `ANTIGRAVITY_LS_ADDRESS` and the
 * token off `ANTIGRAVITY_CSRF_TOKEN`. A host integration, kept apart from both protocol faces:
 * the UI gateway and the control plane consume it injected, never re-spelled.
 *
 * Two spellings, one road. The strict listing answers the conversations array only when the LS
 * really answered: an unconfigured address, a refusing or silent LS, an unusable answer shape all
 * read as `null`, the honest "cannot say" a caller must never read as "no conversations". The
 * lenient listing folds every such answer into `[]` — the registry-only snapshot the gateway
 * merges beside it — so an absent or refusing LS never fails a session read.
 */

/** The listing's response ceiling: the same local-answer bound the shared loopback seam states. */
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024

/** `ListConversations` max page size (`conversations` API caps `pageSize` at 100, default is 20). */
const LIST_PAGE_SIZE = 100

/** Hard cap on pagination round trips so a misbehaving token can never stall session reads. */
const MAX_LIST_PAGES = 5

function lsListConversationsCall({ hostname, port, useTls, csrfToken, pageToken, timeoutMs = 2000 }) {
  return new Promise((resolvePromise, rejectPromise) => {
    const body = pageToken ? { pageSize: LIST_PAGE_SIZE, pageToken } : { pageSize: LIST_PAGE_SIZE }
    const payload = Buffer.from(JSON.stringify(body), 'utf8')
    const transport = useTls ? https : http
    let settled = false
    let timer
    const finish = (err, val) => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      if (err) rejectPromise(err)
      else resolvePromise(val)
    }
    const req = transport.request(
      {
        hostname,
        port,
        path: '/product.v1.ConversationService/ListConversations',
        method: 'POST',
        agent: false,
        timeout: timeoutMs,
        ...(useTls ? { rejectUnauthorized: false } : {}),
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': csrfToken,
          'x-codeium-csrf-token': csrfToken,
          'Content-Length': String(payload.length),
        },
      },
      (res) => {
        const chunks = []
        let total = 0
        res.on('error', (err) => finish(err))
        res.on('data', (chunk) => {
          const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
          total += buf.length
          if (total > MAX_RESPONSE_BYTES) {
            req.destroy()
            finish(new Error('ListConversations response too large'))
            return
          }
          chunks.push(buf)
        })
        res.on('end', () => {
          if ((res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
            finish(new Error(`ListConversations HTTP ${res.statusCode ?? 0}`))
            return
          }
          try {
            finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8')))
          } catch {
            finish(new Error('ListConversations invalid JSON'))
          }
        })
      },
    )
    timer = setTimeout(() => {
      req.destroy()
      finish(new Error('ListConversations timeout'))
    }, timeoutMs)
    timer.unref?.()
    req.on('error', (err) => finish(err))
    req.on('timeout', () => {
      req.destroy()
      finish(new Error('ListConversations timeout'))
    })
    req.write(payload)
    req.end()
  })
}

async function listLsConversationsPaged(env = process.env) {
  const parsed = parseLsAddressEnv(env.ANTIGRAVITY_LS_ADDRESS)
  const csrfToken = typeof env.ANTIGRAVITY_CSRF_TOKEN === 'string' ? env.ANTIGRAVITY_CSRF_TOKEN.trim() : ''
  if (parsed === null || csrfToken.length === 0 || /\s/.test(csrfToken)) return { conversations: null, complete: false }
  const schemes = parsed.useTls !== undefined ? [parsed.useTls] : [false, true]
  let winningScheme
  let firstResp
  for (const useTls of schemes) {
    try {
      const resp = await lsListConversationsCall({
        hostname: parsed.hostname,
        port: parsed.port,
        useTls,
        csrfToken,
      })
      if (!Array.isArray(resp?.conversations)) return { conversations: null, complete: false }
      winningScheme = useTls
      firstResp = resp
      break
    } catch {
      /* Try the next scheme; an LS that never answers names no listing. */
    }
  }
  if (winningScheme === undefined) return { conversations: null, complete: false }

  const conversations = [...firstResp.conversations]
  const seenTokens = new Set()
  let nextPageToken = typeof firstResp.nextPageToken === 'string' && firstResp.nextPageToken.length > 0
    ? firstResp.nextPageToken
    : ''
  for (let page = 1; page < MAX_LIST_PAGES && nextPageToken.length > 0; page++) {
    if (seenTokens.has(nextPageToken)) break
    seenTokens.add(nextPageToken)
    try {
      const resp = await lsListConversationsCall({
        hostname: parsed.hostname,
        port: parsed.port,
        useTls: winningScheme,
        csrfToken,
        pageToken: nextPageToken,
      })
      if (!Array.isArray(resp?.conversations)) return { conversations, complete: false }
      conversations.push(...resp.conversations)
      nextPageToken = typeof resp.nextPageToken === 'string' && resp.nextPageToken.length > 0
        ? resp.nextPageToken
        : ''
    } catch {
      return { conversations, complete: false }
    }
  }
  return { conversations, complete: nextPageToken.length === 0 }
}

/** The LS conversations of this machine when the LS answered completely. `null` when nothing usable or only a partial listing was read. */
export async function listLsConversationsStrict(env = process.env) {
  const result = await listLsConversationsPaged(env)
  return result.complete ? result.conversations : null
}

/**
 * The LS conversations of this machine, read off the sidecar's own environment: the address and
 * token env vars when they name a usable loopback LS, probed scheme by scheme, `[]` when nothing
 * answers.
 */
export async function listLsConversations(env = process.env) {
  return (await listLsConversationsPaged(env)).conversations ?? []
}
