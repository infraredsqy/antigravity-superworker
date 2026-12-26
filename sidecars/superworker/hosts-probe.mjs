/**
 * Host machine discovery: door-record scan and loopback `/health` + `/models` probes,
 * kept outside `superworker-core` and injected into the words layer via `WordsIO.hostsProbe`.
 * The same discovery also backs `createPreflightHostProbe`, the engine's `preflightHost`
 * adapter, so `cycle preflight` reads the same live doors the `hosts` word reports.
 */
import { readdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import {
  globalDoorsDir as defaultGlobalDoorsDir,
  legacyDshDoorsDir as defaultLegacyDshDoorsDir,
  sidecarDiscoveryPaths as defaultSidecarDiscoveryPaths,
} from './vendor/superworker-core/dist/index.mjs'
import { DOOR_TOKEN_MIN_LENGTH, SUPPORTED_DOOR_PROTOCOL_VERSIONS, UNIFIED_DOOR_KIND } from './door-convention.mjs'
import { loopbackRequest } from './loopback-request.mjs'
import { homeDirOf, nonEmptyString, pidIsAlive } from './sidecar-util.mjs'

const PROBE_TIMEOUT_MS = 2000
const MODELS_TIMEOUT_MS = 8000

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function loopbackGet(address, port, path, token, timeoutMs = PROBE_TIMEOUT_MS) {
  return loopbackRequest(
    { hostname: address, port, path },
    { headers: { authorization: `Bearer ${token}` }, timeoutMs },
  )
}

function loopbackAddressOf(value) {
  const address = nonEmptyString(value)
  if (address === null) return null
  return address === '127.0.0.1' || address === '::1' || address === 'localhost' ? address : null
}

async function readJsonSafe(filePath) {
  try {
    const parsed = JSON.parse(await readFile(filePath, 'utf8'))
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * One door record's candidate shape, judged once. The kind, protocol version and token floor are
 * the same words `dsh-adapter.mjs`'s `validateDoorRecord` judges — the shared convention module
 * owns them — so a file that is not a door record is dropped here, before any pid knock or
 * `/health` probe spends a round trip. `requireKind` names the kind one private directory holds
 * (a DSH door dir, the sidecar discovery file); the shared unified directory holds only unified
 * doors (`UNIFIED_DOOR_KIND`), so `null` still judges that one kind rather than accepting anything.
 * `startedAt` stays orderable-tolerant (an unreadable moment orders last; only the door contract's
 * own readers judge it a refusal) — routing never rides it.
 */
function candidateOf(record, requireKind, fallbackHost, file) {
  if (record === null) return null
  const expectedKind = requireKind ?? UNIFIED_DOOR_KIND
  if (record.kind !== expectedKind) return null
  if (typeof record.protocolVersion !== 'string' || !SUPPORTED_DOOR_PROTOCOL_VERSIONS.has(record.protocolVersion)) return null
  const pid = record.pid
  const port = record.port
  const token = record.token
  if (
    typeof pid !== 'number' ||
    !Number.isInteger(pid) ||
    pid < 1 ||
    typeof port !== 'number' ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65_535 ||
    typeof token !== 'string' ||
    token.length < DOOR_TOKEN_MIN_LENGTH
  ) {
    return null
  }
  const declaredAddress = loopbackAddressOf(record.address)
  const legacyHost = loopbackAddressOf(record.host)
  const address = declaredAddress ?? legacyHost ?? (record.address === undefined ? '127.0.0.1' : null)
  if (address === null) return null
  const recordHost = nonEmptyString(record.host)
  const namedHost = recordHost !== null && legacyHost === null ? recordHost : null
  if (namedHost === 'codex' && (
    expectedKind !== UNIFIED_DOOR_KIND || record.host !== 'codex' || record.address !== '127.0.0.1' ||
    basename(file) !== `codex-${pid}.json` || !Number.isFinite(Date.parse(nonEmptyString(record.startedAt)))
  )) return null
  return {
    pid,
    port,
    token,
    address,
    namedHost: namedHost ?? fallbackHost,
    startedAt: nonEmptyString(record.startedAt) ?? '',
  }
}

function effortsOf(value) {
  if (!Array.isArray(value)) return {}
  const efforts = value.map(nonEmptyString).filter((word) => word !== null)
  return efforts.length > 0 ? { efforts } : {}
}

function defaultEffortOf(value) {
  const effort = nonEmptyString(value)
  return effort === null ? {} : { defaultEffort: effort }
}

function defaultModelOf(value) {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') {
    const id = nonEmptyString(value)
    return id === null ? null : { id, label: id }
  }
  if (!isRecord(value)) return null
  const id = nonEmptyString(value.id)
  if (id === null) return null
  return {
    id,
    label: nonEmptyString(value.label) ?? id,
    ...effortsOf(value.efforts),
    ...defaultEffortOf(value.defaultEffort),
  }
}

async function probeCandidate(candidate) {
  if (!pidIsAlive(candidate.pid)) return null
  let health
  try {
    health = await loopbackGet(candidate.address, candidate.port, '/health', candidate.token)
  } catch {
    return null
  }
  if (health.status !== 200) return null
  let body
  try {
    const parsed = JSON.parse(health.text)
    if (!isRecord(parsed)) return null
    body = parsed
  } catch {
    return null
  }
  if (body.ok !== true || body.pid !== candidate.pid) return null
  const host = nonEmptyString(body.host) ?? candidate.namedHost
  if (host === null) return null
  if (host === 'codex' || candidate.namedHost === 'codex') {
    if (candidate.namedHost !== 'codex' || body.host !== 'codex' || body.protocolVersion !== '1' ||
        body.requireExplicitModel !== true || !Array.isArray(body.capabilities) ||
        !body.capabilities.includes('models') || JSON.stringify(body).includes(candidate.token)) return null
  }
  const defaultModel = defaultModelOf(body.defaultModel)
  const defaultModelEffort =
    defaultModel?.defaultEffort ??
    (defaultModel === null ? undefined : defaultEffortOf(body.defaultEffort).defaultEffort)
  const capabilities = Array.isArray(body.capabilities)
    ? body.capabilities.map(nonEmptyString).filter((word) => word !== null)
    : []
  const requireExplicitModel =
    typeof body.requireExplicitModel === 'boolean' ? body.requireExplicitModel : null
  return {
    capability: {
      host,
      pid: candidate.pid,
      port: candidate.port,
      modelFormat: nonEmptyString(body.modelFormat),
      defaultModel: defaultModel?.id ?? null,
      capabilities,
      requireExplicitModel,
    },
    ...(defaultModel === null ? {} : { defaultModelLabel: defaultModel.label }),
    ...(defaultModelEffort === undefined ? {} : { defaultModelEffort }),
    token: candidate.token,
    address: candidate.address,
    startedAt: candidate.startedAt,
  }
}

async function jsonFilesIn(dir) {
  try {
    return (await readdir(dir)).filter((name) => name.endsWith('.json')).map((name) => join(dir, name))
  } catch {
    return []
  }
}

function modelsOf(value) {
  if (!Array.isArray(value)) return []
  const out = []
  for (const entry of value) {
    if (!isRecord(entry)) continue
    const id = nonEmptyString(entry.id)
    if (id === null) continue
    const group = nonEmptyString(entry.group)
    out.push({
      id,
      label: nonEmptyString(entry.label) ?? id,
      ...(group === null ? {} : { group }),
      ...effortsOf(entry.efforts),
      ...defaultEffortOf(entry.defaultEffort),
    })
  }
  return out
}

export async function fetchHostModels(host, timeoutMs = MODELS_TIMEOUT_MS) {
  const capability = host.capability
  const degraded = (detail) => ({
    host: capability.host,
    supported: false,
    defaultModel:
      capability.defaultModel === null
        ? null
        : {
            id: capability.defaultModel,
            label: host.defaultModelLabel ?? capability.defaultModel,
            ...(host.defaultModelEffort === undefined ? {} : { defaultEffort: host.defaultModelEffort }),
          },
    models: [],
    complete: false,
    modelFormat: capability.modelFormat,
    requireExplicitModel: capability.requireExplicitModel,
    detail,
  })
  let answer
  try {
    answer = await loopbackGet(host.address, capability.port, '/models', host.token, timeoutMs)
  } catch (error) {
    if (capability.host === 'codex') return degraded('Codex model catalog unavailable')
    return degraded(`GET /models did not answer: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (answer.status === 404) return degraded('the host does not implement GET /models')
  if (answer.status !== 200) return degraded(`GET /models answered HTTP ${answer.status}`)
  let body
  try {
    const parsed = JSON.parse(answer.text)
    if (!isRecord(parsed)) return degraded('GET /models returned a non-object body')
    body = parsed
  } catch {
    return degraded('GET /models returned invalid JSON')
  }
  if (body.ok !== true) return degraded('GET /models refused the query')
  if (capability.host === 'codex' && (
    body.host !== 'codex' || body.protocolVersion !== '1' || body.complete !== true ||
    !Array.isArray(body.models) || JSON.stringify(body).includes(host.token) ||
    body.models.some((item) => !isRecord(item) || nonEmptyString(item.id) === null ||
      !Array.isArray(item.efforts) || item.efforts.length === 0 ||
      item.efforts.some((effort) => nonEmptyString(effort) === null)) ||
    new Set(body.models.map((item) => item.id)).size !== body.models.length
  )) return degraded('Codex returned an invalid or incomplete model catalog')
  return {
    host: nonEmptyString(body.host) ?? capability.host,
    supported: true,
    defaultModel: defaultModelOf(body.defaultModel),
    models: modelsOf(body.models),
    complete: body.complete === true,
    modelFormat: capability.modelFormat,
    requireExplicitModel: capability.requireExplicitModel,
  }
}

/**
 * One configured model route names a catalog entry: by exact id, or by the id after a provider
 * prefix (`provider/model` names the catalog entry `model`) — a route is carried whole and the
 * opener splits it, so both spellings point at the same served model.
 */
function routeMatchesCatalog(route, ids) {
  if (ids.has(route)) return true
  const slash = route.lastIndexOf('/')
  return slash >= 0 && ids.has(route.slice(slash + 1))
}

/**
 * Validate the group's explicitly configured routes against the one live host's catalog. Called
 * only when routes were stated (an empty group never spends a `/models` round trip).
 */
async function modelCatalogCheckOf(target, routes, fetchModels, selections) {
  const host = target.capability.host
  const reading = await fetchModels(target)
  if (!reading.supported || !reading.complete) {
    const detail = nonEmptyString(reading.detail)
    return {
      check: 'model-catalog',
      severity: host === 'codex' ? 'block' : 'warn',
      summary:
        `"${host}" served no complete model catalog${detail === null ? '' : ` (${detail})`}, ` +
        `so ${routes.length} configured route(s) could not be verified`,
      remediation: `Confirm the route(s) with \`hosts --models ${host}\` before launching.`,
    }
  }
  const ids = new Set(reading.models.map((model) => model.id))
  const unknown = routes.filter((route) => host === 'codex' ? !ids.has(route) : !routeMatchesCatalog(route, ids))
  if (host === 'codex' && unknown.length === 0 &&
      (!selections?.length || selections.some(({ model, effort }) => !supportsCodexSelection(reading, model, effort)))) {
    return { check: 'model-effort', severity: 'block', summary: 'Codex requires an explicit supported effort for each model.' }
  }
  if (unknown.length === 0) {
    return {
      check: 'model-catalog',
      severity: 'ok',
      summary: `${routes.length} configured route(s) named model(s) "${host}" serves`,
    }
  }
  return {
    check: 'model-catalog',
    severity: host === 'codex' ? 'block' : 'warn',
    summary: `configured route(s) missing from "${host}"'s catalog: ${unknown.join(', ')}`,
    remediation: `List the live catalog with \`hosts --models ${host}\` and re-route these node(s) before launching.`,
  }
}

export function supportsCodexSelection(catalog, model, effort) {
  return catalog.supported && catalog.complete && catalog.host === 'codex' &&
    catalog.models.some((entry) => entry.id === model && entry.efforts?.includes(effort))
}

/**
 * Build the engine's `preflightHost` probe on the same discovery the `hosts` word rides: the
 * target host is reachable when a door record led to a live process answering `/health`; a host
 * that demands an explicit model with none stated warns; configured routes are validated against
 * the `/models` catalog on demand — and only then. Unreachable is a `block` with the repair
 * named, so preflight and `hosts` can no longer disagree about who is online. The placeholder
 * host `"default"` (no driving host, nothing assigned) has no door to probe and stays static.
 */
export function createPreflightHostProbe({ probe = hostsProbe, homeDir } = {}) {
  const discover = probe?.discover ?? hostsProbe.discover
  const fetchModels = probe?.fetchModels ?? fetchHostModels
  return async function preflightHost(input = {}) {
    const host = nonEmptyString(input.host) ?? 'default'
    if (host === 'default') {
      return [{ check: 'host-static', severity: 'ok', summary: 'static check passed for "default" (no explicit host to probe)' }]
    }
    const routes = Array.isArray(input.models) ? input.models.filter((route) => nonEmptyString(route) !== null) : []
    try {
      const matches = (await discover(homeDir)).filter((entry) => entry?.capability?.host === host)
      if (host === 'codex' && matches.length > 1) {
        return [{ check: 'host-ambiguous', severity: 'block', summary: 'Multiple live Codex doors. Select a single shared server before dispatch.' }]
      }
      const found = matches[0]
      if (found === undefined) {
        return [
          {
            check: 'host-offline',
            severity: 'block',
            summary: `target host "${host}" is not reachable: no door record on this machine led to a live process answering /health`,
            remediation: `Start "${host}" so it publishes its door record, confirm with the hosts word, then preflight again.`,
          },
        ]
      }
      const checks = [
        {
          check: 'host-reachable',
          severity: 'ok',
          summary: `"${host}" answered /health (pid ${found.capability.pid}, port ${found.capability.port})`,
        },
      ]
      // Plugin availability probes have no target nodes. Only actual dispatch
      // groups have per-node model requirements.
      const nodeIds = input.nodeIds ?? []
      const unselected = input.unselected?.length ? input.unselected : routes.length === 0 ? nodeIds : []
      if (nodeIds.length > 0 && (host === 'codex' || (found.capability.requireExplicitModel && input.unselected?.length))) {
        // Match Core's catalog check so it can merge the same finding when
        // both probe and catalog participate in the MCP request.
        for (const node of unselected) checks.push({
          check: 'model-unselected',
          severity: 'block',
          summary: `host "${host}" requires an explicit model, and node "${node}" resolves none: no layer of the settings chain states a model for this host`,
          remediation: `Set one for this node or its line (config set model <route> --host ${host} --node ${node}), or name the model in the dispatch call itself.`,
        })
      } else if (nodeIds.length > 0 && found.capability.requireExplicitModel === true && routes.length === 0) {
        checks.push({
          check: 'explicit-model-missing',
          severity: 'warn',
          summary: `"${host}" requires an explicit model, but no node in this group states one`,
          remediation: `State a route for "${host}" (config set model <route> --host ${host}, or dispatch --model <route>) before launching.`,
        })
      }
      if (routes.length > 0) checks.push(await modelCatalogCheckOf(found, routes, fetchModels, input.selections))
      return checks
    } catch (error) {
      return [
        {
          check: 'probe-error',
          severity: host === 'codex' ? 'block' : 'warn',
          summary: `host preflight probe failed for "${host}": ${error instanceof Error ? error.message : String(error)}`,
        },
      ]
    }
  }
}

/**
 * Create a `WordsIO.hostsProbe` implementation backed by the given engine path helpers.
 * Defaults to the vendored `superworker-core` helpers.
 */
export function createHostsProbe(paths = {}) {
  const globalDoorsDir = paths.globalDoorsDir ?? defaultGlobalDoorsDir
  const legacyDshDoorsDir = paths.legacyDshDoorsDir ?? defaultLegacyDshDoorsDir
  const sidecarDiscoveryPaths = paths.sidecarDiscoveryPaths ?? defaultSidecarDiscoveryPaths

  async function collectCandidates(home, homeDir, env, codexOnly) {
    const byIdentity = new Map()
    const add = (candidate) => {
      if (candidate === null) return
      const key = `${candidate.pid}:${candidate.port}:${candidate.token}`
      if (!byIdentity.has(key)) byIdentity.set(key, candidate)
    }

    const unifiedDoorsDir = globalDoorsDir(homeDir, env)
    for (const file of await jsonFilesIn(unifiedDoorsDir)) {
      if (codexOnly && !/^codex-\d+\.json$/.test(basename(file))) continue
      const candidate = candidateOf(await readJsonSafe(file), null, null, file)
      if (!codexOnly || candidate?.namedHost === 'codex') add(candidate)
    }
    if (codexOnly) return [...byIdentity.values()]

    const explicitDshFile = nonEmptyString(env.SW_DSH_DOOR_FILE)
    if (explicitDshFile !== null) {
      add(candidateOf(await readJsonSafe(explicitDshFile), 'superworker-dsh-door', 'dsh'))
    } else {
      const explicitDshDir = nonEmptyString(env.SW_DSH_DOORS_DIR)
      const dshHome = nonEmptyString(env.DSH_HOME)
      const dshDoorsDir =
        explicitDshDir ?? legacyDshDoorsDir(dshHome !== null ? dshHome : join(home, '.dsh'))
      for (const file of await jsonFilesIn(dshDoorsDir)) {
        add(candidateOf(await readJsonSafe(file), 'superworker-dsh-door', 'dsh'))
      }
    }

    const explicitSidecar = nonEmptyString(env.SW_SIDECAR_DISCOVERY_FILE)
    const sidecarFiles =
      explicitSidecar !== null ? [explicitSidecar] : sidecarDiscoveryPaths(home)
    for (const file of sidecarFiles) {
      add(candidateOf(await readJsonSafe(file), 'superworker-sidecar', 'antigravity'))
    }

    return [...byIdentity.values()]
  }

  return {
    async discover(homeDir, env = process.env, { codexOnly = false } = {}) {
      const home = homeDir ?? homeDirOf(env)
      const candidates = await collectCandidates(home, homeDir, env, codexOnly)
      const probed = (await Promise.all(candidates.map((candidate) => probeCandidate(candidate)))).filter(
        (item) => item !== null,
      )
      probed.sort((a, b) => (a.startedAt < b.startedAt ? 1 : a.startedAt > b.startedAt ? -1 : 0))
      const seen = new Set()
      const out = []
      for (const host of probed) {
        const key = `${host.capability.host}:${host.capability.pid}:${host.capability.port}`
        if (seen.has(key)) continue
        seen.add(key)
        out.push(host)
      }
      return out
    },
    fetchModels: fetchHostModels,
  }
}

/**
 * Wrap one hosts probe so `discover` and `fetchModels` run at most once per host target inside a
 * single engine call (sharing the result between `preflightHost` and the engine's derived
 * `modelsCatalog` check without caching stale door state across calls).
 */
export function memoizeHostsProbe(probe) {
  const discoverBase = probe?.discover ?? hostsProbe.discover
  const fetchBase = probe?.fetchModels ?? fetchHostModels
  const discoveredByHome = new Map()
  const modelsByTarget = new Map()
  return {
    discover(homeDir, env) {
      const key = `${homeDir ?? ''}\0${env === undefined ? '' : 'env'}`
      if (env === undefined && discoveredByHome.has(key)) return discoveredByHome.get(key)
      const pending = discoverBase(homeDir, env)
      if (env === undefined) discoveredByHome.set(key, pending)
      return pending
    },
    fetchModels(host, timeoutMs) {
      const cap = host?.capability
      const key = cap === undefined ? '' : `${cap.host}:${cap.pid}:${cap.port}:${timeoutMs ?? ''}`
      if (key.length > 0 && modelsByTarget.has(key)) return modelsByTarget.get(key)
      const pending = fetchBase(host, timeoutMs)
      if (key.length > 0) modelsByTarget.set(key, pending)
      return pending
    },
  }
}

export const hostsProbe = createHostsProbe()
