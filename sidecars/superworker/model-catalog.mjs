import { loopbackRequest } from './loopback-request.mjs'
import { nonEmptyString } from './sidecar-util.mjs'

/**
 * The model catalog subsystem: the one place that reads the Antigravity Language Server's
 * `GetAvailableModels` Connect-RPC, parses and filters the catalog (non-text and image models
 * drop), degrades to the configured default plus tier aliases when the LS is absent or refuses,
 * and converts a catalog snapshot into the UI settings `ModelRoute[]` shape. The protocol face
 * consumes a catalog only through an injected `modelsCatalogOf`; the UI face imports the shape
 * conversion from here, so the catalog's one vocabulary cannot fork per consumer.
 */

const DEFAULT_LS_TIMEOUT_MS = 5000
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

/**
 * One LS Connect-RPC call over the shared loopback seam: the door adds its own headers and its
 * own reading (2xx only, then JSON), while the seam owns the timeout and the response ceiling.
 */
function lsRpcCall({ hostname, port, useTls, csrfToken, endpoint, body, timeoutMs = DEFAULT_LS_TIMEOUT_MS }) {
  return loopbackRequest(
    { hostname, port, path: `/exa.language_server_pb.LanguageServerService/${endpoint}`, tls: useTls === true },
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-codeium-csrf-token': csrfToken,
      },
      body: JSON.stringify(body),
      timeoutMs,
    },
  ).then(({ status, text }) => {
    if (status < 200 || status >= 300) {
      const err = new Error(`LS RPC HTTP ${status}`)
      err.httpStatus = status
      throw err
    }
    try {
      return JSON.parse(text)
    } catch {
      throw new Error('LS RPC returned invalid JSON')
    }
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

function effortsOf(value) {
  if (!Array.isArray(value)) return {}
  const efforts = value.map((item) => nonEmptyString(typeof item === 'string' ? item : item?.id)).filter((word) => word !== null)
  return efforts.length > 0 ? { efforts } : {}
}

function defaultEffortOf(value) {
  const effort = nonEmptyString(value)
  return effort === null ? {} : { defaultEffort: effort }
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
    models.push({
      id,
      label,
      ...(group === undefined ? {} : { group }),
      ...effortsOf(rawEntry.efforts),
      ...defaultEffortOf(rawEntry.defaultEffort),
    })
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
      ...effortsOf(entry?.efforts),
      ...defaultEffortOf(entry?.defaultEffort),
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
