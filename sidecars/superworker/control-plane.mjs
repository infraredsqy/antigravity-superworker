import http from 'node:http'
import https from 'node:https'
import { stat } from 'node:fs/promises'
import { timingSafeEqual } from 'node:crypto'
import { isAbsolute } from 'node:path'
import { isConductHost } from './conductor.mjs'
import { createDshAdapter } from './dsh-adapter.mjs'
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
 * `GET /dsh/usage` reads one session's spend off DSH's own journal. The road runs through the
 * DSH host's inbound local door — the adapter discovers it on demand by scanning the doors
 * directory (`SW_DSH_DOOR_FILE` / `SW_DSH_DOORS_DIR` override for tests), so no address is
 * configured here and no DSH-internal credential is ever read. The answers reuse the pinned
 * envelope and the pinned session shape; a verb the DSH road refused answers 200 with the mapped
 * error word (`dsh_offline`, `dsh_unauthorized`, `dsh_config_invalid`, `dsh_invalid_response`,
 * `dsh_refused`) exactly
 * the way an executor failure does. DSH sessions are not the executor registry's — the reverse
 * face keeps its own in-memory table (id → project), so it speaks only for sessions this process
 * minted, and the registry file stays the AG sessions' alone.
 *
 * The autonomous face (`/conduct/stop`) is the callback road DSH's stop bridge answers on its own
 * side: `hooks/stop-bridge.mjs` knocks it when a `Stop` belongs to a session this sidecar opened, and
 * the sidecar's conductor (`conductor.mjs`) judges the knock. It rides the same bearer gate as every
 * other route — the callback record publishes the very token this door demands — and its body is the
 * hook's own shape (`sessionId`, `fullyIdle`, `terminationReason`, `error`), not the four-key request
 * envelope, so it is parsed by its own reader here. `fullyIdle` and session ownership are the
 * conductor's gates; this face refuses only what is not a knock at all.
 *
 * The rest of the autonomous line rides the request envelope: `POST /conduct/plan`,
 * `/conduct/advance`, `/conduct/pause` and `/conduct/resume` take `{root, cycle?, model?, host?}`
 * and delegate to the very conductor the panel drives, so a conversation reaches the same closure on
 * the road the sidecar's discovery file already publishes. An answer is passed through untouched; a
 * refusal keeps its `code` as the envelope's error word.
 */

const REQUEST_KEYS = ['path', 'project', 'sessionId', 'prompt', 'model']

/** One callback knock's own key set: the `Stop` hook's words, and nothing else. */
const STOP_NOTICE_KEYS = ['sessionId', 'fullyIdle', 'terminationReason', 'error']

/** The one path the Stop callback answers; `conductor.mjs` publishes it in the callback record. */
const CONDUCT_STOP_PATH = '/conduct/stop'

/** The autonomous line's four words on this face, each spelled by the conductor's own method. */
const CONDUCT_VERBS = {
  '/conduct/plan': 'plan',
  '/conduct/advance': 'advance',
  '/conduct/dispatch': 'dispatchCell',
  '/conduct/pause': 'pause',
  '/conduct/resume': 'resume',
}

/** One conduct request's closed key set: the workspace, the line, the node, the model and the host word. */
const CONDUCT_KEYS = ['root', 'cycle', 'node', 'model', 'host']

/** The adapter refusal word each DSH road outcome maps to; anything unnamed is a plain refusal. */
const DSH_ERROR_WORDS = {
  'dsh-offline': 'dsh_offline',
  'dsh-unauthorized': 'dsh_unauthorized',
  'dsh-config-invalid': 'dsh_config_invalid',
  'dsh-invalid-response': 'dsh_invalid_response',
  model_required: 'model_required',
}

const DEFAULT_LS_TIMEOUT_MS = 5000
const MAX_LS_RESPONSE_BYTES = 5 * 1024 * 1024
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]'])
const FALLBACK_TIER_ALIASES = [
  { id: 'flash_lite', label: 'Flash Lite (alias)', group: 'Alias' },
  { id: 'flash', label: 'Flash (alias)', group: 'Alias' },
  { id: 'pro', label: 'Pro (alias)', group: 'Alias' },
]
const FALLBACK_ALIAS_BY_ID = new Map(FALLBACK_TIER_ALIASES.map((entry) => [entry.id, entry.label]))
const NON_TEXT_MODEL_ID_PATTERN = /^(?:MODEL_(?:CHAT|TAB|AUTOCOMPLETE|EMBED|IMAGE)_|tab_)/i
const PROVIDER_GROUP_NAMES = {
  GOOGLE: 'Google',
  GOOGLE_GEMINI: 'Google',
  ANTHROPIC: 'Anthropic',
  ANTHROPIC_VERTEX: 'Anthropic',
  OPENAI: 'OpenAI',
  DEEPSEEK: 'DeepSeek',
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

/**
 * Parse `ANTIGRAVITY_LS_ADDRESS` (`127.0.0.1:<port>`, `localhost:<port>`, `[::1]:<port>`, or
 * `http(s)://...`). Accepts loopback hosts only.
 */
export function parseLsAddressEnv(rawAddress) {
  if (typeof rawAddress !== 'string') return null
  const trimmed = rawAddress.trim()
  if (trimmed.length === 0 || /\s/.test(trimmed)) return null
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
  let parsed
  try {
    parsed = new URL(hasScheme ? trimmed : `http://${trimmed}`)
  } catch {
    return null
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null
  if (parsed.pathname && parsed.pathname !== '/') return null
  const hostLower = parsed.hostname.toLowerCase()
  if (!LOOPBACK_HOSTS.has(hostLower)) return null
  if (!parsed.port || !/^\d+$/.test(parsed.port)) return null
  const port = Number(parsed.port)
  if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) return null
  const isIpv6 = hostLower === '::1' || hostLower === '[::1]'
  return {
    hostname: isIpv6 ? '::1' : '127.0.0.1',
    port,
    ...(hasScheme ? { useTls: parsed.protocol === 'https:' } : {}),
  }
}

function lsRpcCall({ hostname, port, useTls, csrfToken, endpoint, body, timeoutMs = DEFAULT_LS_TIMEOUT_MS }) {
  return new Promise((resolvePromise, rejectPromise) => {
    const payload = Buffer.from(JSON.stringify(body), 'utf8')
    const transport = useTls ? https : http
    let settled = false
    let timer
    const cleanup = () => {
      if (timer !== undefined) {
        clearTimeout(timer)
        timer = undefined
      }
    }
    const finishOk = (value) => {
      if (settled) return
      settled = true
      cleanup()
      resolvePromise(value)
    }
    const finishErr = (err) => {
      if (settled) return
      settled = true
      cleanup()
      rejectPromise(err)
    }
    const req = transport.request(
      {
        hostname,
        port,
        path: `/exa.language_server_pb.LanguageServerService/${endpoint}`,
        method: 'POST',
        agent: false,
        timeout: timeoutMs,
        ...(useTls ? { rejectUnauthorized: false } : {}),
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-codeium-csrf-token': csrfToken,
          'Content-Length': String(payload.length),
        },
      },
      (res) => {
        const chunks = []
        let totalBytes = 0
        res.on('error', (error) => finishErr(error))
        res.on('data', (chunk) => {
          const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
          totalBytes += buf.length
          if (totalBytes > MAX_LS_RESPONSE_BYTES) {
            req.destroy()
            finishErr(new Error(`LS RPC response exceeded ${MAX_LS_RESPONSE_BYTES} bytes`))
            return
          }
          chunks.push(buf)
        })
        res.on('end', () => {
          const status = res.statusCode ?? 0
          const text = Buffer.concat(chunks).toString('utf8')
          if (status < 200 || status >= 300) {
            const err = new Error(`LS RPC HTTP ${status}`)
            err.httpStatus = status
            finishErr(err)
            return
          }
          try {
            finishOk(JSON.parse(text))
          } catch {
            finishErr(new Error('LS RPC returned invalid JSON'))
          }
        })
      },
    )
    timer = setTimeout(() => {
      req.destroy()
      finishErr(new Error(`LS RPC timed out after ${timeoutMs}ms`))
    }, timeoutMs)
    timer.unref?.()
    req.on('error', (error) => finishErr(error))
    req.on('timeout', () => {
      req.destroy()
      finishErr(new Error(`LS RPC timed out after ${timeoutMs}ms`))
    })
    req.write(payload)
    req.end()
  })
}

function groupOfModelEntry(entry) {
  const explicitGroup = nonEmptyString(entry.group)
  if (explicitGroup !== null) return explicitGroup
  const rawProvider = nonEmptyString(entry.apiProvider) ?? nonEmptyString(entry.api_provider)
  if (rawProvider === null) return undefined
  const stripped = rawProvider.replace(/^API_PROVIDER_/, '')
  if (stripped.length === 0) return undefined
  return PROVIDER_GROUP_NAMES[stripped] ?? stripped
}

function isNonTextOrImageModel(catalogId, id, modelVal, entry, imageIds) {
  if (imageIds.has(catalogId) || imageIds.has(id) || (modelVal !== '' && imageIds.has(modelVal))) return true
  if (entry.isImageGeneration === true || entry.is_image_generation === true || entry.supportsImagesOnly === true) return true
  if (entry.supportsText === false || entry.supportsChat === false) return true
  if (entry.hidden === true || entry.disabled === true || entry.isInternal === true) return true
  if (typeof entry.modality === 'string' && !/text/i.test(entry.modality)) return true
  if (Array.isArray(entry.outputModalities) && entry.outputModalities.length > 0) {
    const hasText = entry.outputModalities.some((m) => typeof m === 'string' && /text/i.test(m))
    if (!hasText) return true
  }
  if (Array.isArray(entry.supportedMimeTypes) && entry.supportedMimeTypes.length > 0) {
    if (entry.supportedMimeTypes.every((m) => typeof m === 'string' && /^image\//i.test(m))) return true
  } else if (entry.supportedMimeTypes && typeof entry.supportedMimeTypes === 'object') {
    const mimes = Object.keys(entry.supportedMimeTypes)
    if (mimes.length > 0 && mimes.every((m) => /^image\//i.test(m))) return true
  }
  if (NON_TEXT_MODEL_ID_PATTERN.test(modelVal) || NON_TEXT_MODEL_ID_PATTERN.test(id)) return true
  const maxTokens = entry.maxTokens
  if ((maxTokens === 0 || maxTokens === null) && nonEmptyString(entry.displayName) === null && nonEmptyString(entry.label) === null) {
    return true
  }
  return false
}

function parseAvailableModelsPayload(resp, configuredDefault) {
  if (resp === null || typeof resp !== 'object' || Array.isArray(resp)) return null
  const container = resp.response && typeof resp.response === 'object' && !Array.isArray(resp.response) ? resp.response : resp
  const rawModels = container.models
  if (rawModels === undefined || rawModels === null || typeof rawModels !== 'object') return null

  const rawImageIds = container.imageGenerationModelIds ?? resp.imageGenerationModelIds
  const imageIds = new Set(
    Array.isArray(rawImageIds) ? rawImageIds.map((id) => nonEmptyString(id)).filter((id) => id !== null) : [],
  )

  const entries = Array.isArray(rawModels) ? rawModels.map((item) => [null, item]) : Object.entries(rawModels)
  const seen = new Set()
  const models = []
  for (const [catalogId, rawEntry] of entries) {
    if (rawEntry === null || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue
    const modelVal = nonEmptyString(rawEntry.model) ?? ''
    const id = nonEmptyString(rawEntry.modelId) ?? nonEmptyString(rawEntry.model_id) ?? nonEmptyString(catalogId) ?? (modelVal || null)
    if (id === null || seen.has(id)) continue
    if (isNonTextOrImageModel(catalogId ?? '', id, modelVal, rawEntry, imageIds)) continue
    seen.add(id)
    const label = nonEmptyString(rawEntry.displayName) ?? nonEmptyString(rawEntry.label) ?? id
    const group = groupOfModelEntry(rawEntry)
    models.push({ id, label, ...(group === undefined ? {} : { group }) })
  }

  const lsDefault =
    nonEmptyString(container.defaultModel)
    ?? nonEmptyString(container.defaultModelId)
    ?? nonEmptyString(container.defaultOverrideModelConfig?.modelOrAlias?.model)
  const defaultId = configuredDefault ?? lsDefault
  let defaultModel = null
  if (defaultId !== null) {
    const matched = models.find((m) => m.id === defaultId)
    defaultModel = { id: defaultId, label: matched?.label ?? FALLBACK_ALIAS_BY_ID.get(defaultId) ?? defaultId }
  }
  return { defaultModel, models, complete: true }
}

function providerSlugOf(label) {
  const slug = String(label ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug.length > 0 ? slug : 'antigravity'
}

/**
 * Convert a `/models` catalog snapshot into the UI settings `ModelRoute[]` shape
 * (`{ provider, model, name, providerName }`), preserving catalog order and provider grouping.
 */
export function modelRoutesFromCatalog(catalog) {
  const entries = Array.isArray(catalog?.models) ? catalog.models : []
  const routes = []
  const seen = new Set()
  for (const entry of entries) {
    const rawId = nonEmptyString(entry?.id)
    if (rawId === null) continue
    const slash = rawId.indexOf('/')
    const groupLabel = nonEmptyString(entry?.group)
    const providerName = groupLabel ?? 'Antigravity'
    const provider = slash > 0 && slash < rawId.length - 1
      ? rawId.slice(0, slash)
      : providerSlugOf(groupLabel === 'Alias' ? 'antigravity' : providerName)
    const model = slash > 0 && slash < rawId.length - 1 ? rawId.slice(slash + 1) : rawId
    const key = `${provider}/${model}`
    if (seen.has(key)) continue
    seen.add(key)
    routes.push({
      provider,
      model,
      name: nonEmptyString(entry?.label) ?? model,
      providerName: groupLabel === 'Alias' ? 'Antigravity' : providerName,
    })
  }
  return routes
}

/**
 * Create a live model catalog reader backed by the sidecar's own `ANTIGRAVITY_LS_ADDRESS` and
 * `ANTIGRAVITY_CSRF_TOKEN` env vars (`GetAvailableModels` Connect-RPC). Falls back gracefully to
 * `defaultModel` + tier aliases (`complete: false`) when LS env is absent or unreachable.
 */
export function createModelCatalogReader({ env = process.env, defaultModelOf, timeoutMs = DEFAULT_LS_TIMEOUT_MS } = {}) {
  const defaultOf = () => (typeof defaultModelOf === 'function' ? nonEmptyString(defaultModelOf()) : null)
  const fallback = (defaultId) => ({
    defaultModel: defaultId === null ? null : { id: defaultId, label: FALLBACK_ALIAS_BY_ID.get(defaultId) ?? defaultId },
    models: defaultId !== null && !FALLBACK_ALIAS_BY_ID.has(defaultId)
      ? [{ id: defaultId, label: defaultId, group: 'Default' }, ...FALLBACK_TIER_ALIASES]
      : [...FALLBACK_TIER_ALIASES],
    complete: false,
  })

  return async () => {
    const configuredDefault = defaultOf()
    const parsedAddress = parseLsAddressEnv(env.ANTIGRAVITY_LS_ADDRESS)
    const csrfToken = typeof env.ANTIGRAVITY_CSRF_TOKEN === 'string' ? env.ANTIGRAVITY_CSRF_TOKEN.trim() : ''
    if (parsedAddress === null || csrfToken.length === 0 || /\s/.test(csrfToken)) {
      return fallback(configuredDefault)
    }

    const schemes = parsedAddress.useTls !== undefined ? [parsedAddress.useTls] : [false, true]
    for (const useTls of schemes) {
      try {
        const resp = await lsRpcCall({
          hostname: parsedAddress.hostname,
          port: parsedAddress.port,
          useTls,
          csrfToken,
          endpoint: 'GetAvailableModels',
          body: { metadata: { ideName: 'antigravity', extensionName: 'antigravity' } },
          timeoutMs,
        })
        const parsed = parseAvailableModelsPayload(resp, configuredDefault)
        if (parsed !== null) return parsed
        return fallback(configuredDefault)
      } catch (error) {
        if (error?.httpStatus === 401 || error?.httpStatus === 403 || error?.code === 'ECONNREFUSED') {
          break
        }
      }
    }
    return fallback(configuredDefault)
  }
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

/**
 * The closed key set of one callback knock: the session the stop belongs to (required), the
 * `fullyIdle` switch (a boolean, and only a boolean — the probe made that reading law), and the two
 * upstream words as non-empty strings. Anything else is not a knock this door knows.
 */
export function validStopNotice(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  for (const [key, item] of Object.entries(value)) {
    if (!STOP_NOTICE_KEYS.includes(key)) return false
    if (key === 'fullyIdle') {
      if (typeof item !== 'boolean') return false
      continue
    }
    if (typeof item !== 'string' || item.length === 0) return false
  }
  return typeof value.sessionId === 'string' && value.sessionId.length > 0
}

/**
 * The conduct verbs' own body: `root` is required and the other three keys are optional, every value
 * is a non-empty string, and a key this build does not spell is no request at all.
 */
export function validConductBody(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  for (const [key, item] of Object.entries(value)) {
    if (!CONDUCT_KEYS.includes(key)) return false
    if (typeof item !== 'string' || item.length === 0) return false
  }
  return typeof value.root === 'string' && value.root.length > 0
}

export function createRequestHandler(ctx) {
  const { token, protocolVersion, registry, executor, readProjectRecords } = ctx
  const inboundEnabledOf = typeof ctx.inboundEnabledOf === 'function' ? ctx.inboundEnabledOf : () => true
  const requireExplicitModelOf = typeof ctx.requireExplicitModelOf === 'function' ? ctx.requireExplicitModelOf : () => true
  const modelsCatalogOf = typeof ctx.modelsCatalogOf === 'function'
    ? ctx.modelsCatalogOf
    : createModelCatalogReader({ env: process.env, defaultModelOf: ctx.defaultModelOf })
  const startedAtMs = ctx.startedAtMs ?? Date.now()
  const ok = (body) => ({ status: 200, body: { ok: true, protocolVersion, ...body } })
  const fail = (status, error) => ({ status, body: { ok: false, protocolVersion, error } })
  const dshFail = (answer) => ({ status: 200, body: { ok: false, protocolVersion, error: DSH_ERROR_WORDS[answer.code] ?? 'dsh_refused' } })
  /** A conductor refusal keeps its own code word as the envelope's error; anything unnamed is a plain
   * refusal. The answer's `detail`, when it has one, is a human note this envelope does not carry. */
  const conductFail = (answer) => ({
    status: 200,
    body: { ok: false, protocolVersion, error: typeof answer.code === 'string' && answer.code.length > 0 ? answer.code : 'conduct_refused' },
  })

  /** The AG → DSH road: the adapter from the caller when one is injected, else the machine's
   * door client — discovery is the adapter's own on-demand scan, so nothing is resolved here. */
  const dsh = ctx.dsh ?? createDshAdapter()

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

  /** The callback body's own reader: `null` is unreadable JSON, `undefined` is not a knock. */
  function readStopNotice(bodyText) {
    if (typeof bodyText !== 'string' || bodyText.trim().length === 0) return undefined
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return null
    }
    return validStopNotice(parsed) ? parsed : undefined
  }

  /** The conduct verbs' body reader: `null` is unreadable JSON, `undefined` is not a request. */
  function readConductBody(bodyText) {
    if (typeof bodyText !== 'string' || bodyText.trim().length === 0) return undefined
    let parsed
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      return null
    }
    return validConductBody(parsed) ? parsed : undefined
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

    /* The autonomous road's one callback, answered before the request envelope's own reader runs:
     * its body is the hook's shape, and the conductor is the judge — `fullyIdle` and session
     * ownership are that judge's gates, never loosened here. */
    if (isPost && route === CONDUCT_STOP_PATH) {
      if (ctx.conduct === undefined) {
        return { status: 200, body: { ok: false, protocolVersion, error: 'conduct_not_installed' } }
      }
      const notice = readStopNotice(bodyText)
      if (notice === null) return fail(400, 'invalid_json')
      if (notice === undefined) return fail(400, 'invalid_body')
      const answer = await ctx.conduct.stopNotice(notice)
      return ok({ ...answer })
    }

    /* The autonomous line's four words, answered on this face so a conversation reaches the same
     * conductor the panel does: every call is the module's own method, and its answer is carried back
     * untouched — a refusal keeps its `code` as the error word, a success keeps its own words. */
    const conductVerb = CONDUCT_VERBS[route]
    if (conductVerb !== undefined) {
      if (!isPost) return fail(405, 'method_not_allowed')
      if (ctx.conduct === undefined) {
        return { status: 200, body: { ok: false, protocolVersion, error: 'conductor_unavailable' } }
      }
      const request = readConductBody(bodyText)
      if (request === null) return fail(400, 'invalid_json')
      if (request === undefined) return fail(400, 'invalid_body')
      if (!isAbsolute(request.root)) return { status: 200, body: { ok: false, protocolVersion, error: 'path_not_absolute' } }
      if (request.host !== undefined && !isConductHost(request.host)) return fail(400, 'invalid_body')
      const answer = await ctx.conduct[conductVerb]({
        root: request.root,
        ...(request.cycle === undefined ? {} : { cycle: request.cycle }),
        ...(request.node === undefined ? {} : { node: request.node }),
        ...(request.model === undefined ? {} : { model: request.model }),
        ...(request.host === undefined ? {} : { host: request.host }),
      })
      return answer.ok === false ? conductFail(answer) : ok({ ...answer })
    }

    if (
      (route === '/projects/register'
        || route === '/sessions/create'
        || route === '/sessions/wake'
        || route === '/sessions/status'
        || route === '/sessions/stop'
        || route === '/usage')
      && !inboundEnabledOf()
    ) {
      return fail(403, 'inbound_door_disabled')
    }

    let body = {}
    if (isPost) {
      body = await readBody(bodyText)
      if (body === null) return fail(400, 'invalid_json')
      if (body === undefined) return fail(400, 'invalid_body')
    }

    switch (route) {
      case '/health': {
        if (!isGet) return fail(405, 'method_not_allowed')
        const defaultModel = typeof ctx.defaultModelOf === 'function' ? (ctx.defaultModelOf() ?? null) : null
        return ok({
          pid: process.pid,
          host: 'antigravity',
          modelFormat: '<model_id | flash_lite | flash | pro>',
          modelExample: 'flash',
          defaultModel,
          capabilities: ['models'],
          requireExplicitModel: requireExplicitModelOf() !== false,
          uptimeMs: Date.now() - startedAtMs,
          sessions: registry.sessionCount(),
        })
      }

      case '/models': {
        if (!isGet) return fail(405, 'method_not_allowed')
        const catalog = await modelsCatalogOf()
        return ok({
          host: 'antigravity',
          defaultModel: catalog.defaultModel ?? null,
          models: Array.isArray(catalog.models) ? catalog.models : [],
          complete: catalog.complete === true,
        })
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
        if (requireExplicitModelOf() !== false && (typeof body.model !== 'string' || body.model.trim().length === 0)) {
          return { status: 200, body: { ok: false, protocolVersion, error: 'model_required' } }
        }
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
        const target = typeof body.path === 'string' ? body.path : null
        if (target === null) return fail(400, 'invalid_body')
        if (!registry.isRegistered(target)) return fail(404, 'project_not_registered')
        const gate = await readProjectRecords(target)
        if (!gate.ok) return { status: 200, body: { ok: false, protocolVersion, error: gate.error ?? 'project_records_unreadable' } }
        const answer = await dsh.open({ cwd: target, prompt: body.prompt, model: body.model })
        if (!answer.ok) return dshFail(answer)
        const now = nowSeconds()
        return ok({ session: { id: answer.sessionId, project: target, state: 'created', createdAt: now, updatedAt: now, lastPrompt: body.prompt } })
      }

      default:
        return fail(404, 'not_found')
    }
  }
}
