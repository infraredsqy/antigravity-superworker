/**
 * Host machine discovery: door-record scan and loopback `/health` + `/models` probes,
 * kept outside `superworker-core` and injected into the words layer via `WordsIO.hostsProbe`.
 */
import { readdir, readFile } from 'node:fs/promises'
import http from 'node:http'
import { join } from 'node:path'
import {
  globalDoorsDir as defaultGlobalDoorsDir,
  legacyDshDoorsDir as defaultLegacyDshDoorsDir,
  sidecarDiscoveryPaths as defaultSidecarDiscoveryPaths,
} from './vendor/superworker-core/dist/index.mjs'
import { DOOR_TOKEN_MIN_LENGTH, SUPPORTED_DOOR_PROTOCOL_VERSIONS, UNIFIED_DOOR_KIND } from './door-convention.mjs'
import { homeDirOf, nonEmptyString, pidIsAlive } from './sidecar-util.mjs'

const PROBE_TIMEOUT_MS = 2000
const MODELS_TIMEOUT_MS = 8000

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function loopbackGet(address, port, path, token, timeoutMs = PROBE_TIMEOUT_MS) {
  return new Promise((resolvePromise, rejectPromise) => {
    const req = http.request(
      {
        host: address,
        port,
        path,
        method: 'GET',
        agent: false,
        headers: {
          authorization: `Bearer ${token}`,
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = []
        res.setEncoding('utf8')
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => resolvePromise({ status: res.statusCode ?? 0, text: chunks.join('') }))
      },
    )
    req.on('timeout', () => {
      req.destroy(new Error('timeout'))
    })
    req.on('error', rejectPromise)
    req.end()
  })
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
function candidateOf(record, requireKind, fallbackHost) {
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
  return {
    pid,
    port,
    token,
    address,
    namedHost: namedHost ?? fallbackHost,
    startedAt: nonEmptyString(record.startedAt) ?? '',
  }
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
  return { id, label: nonEmptyString(value.label) ?? id }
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
  const defaultModel = defaultModelOf(body.defaultModel)?.id ?? null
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
      defaultModel,
      capabilities,
      requireExplicitModel,
    },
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
    })
  }
  return out
}

export async function fetchHostModels(host, timeoutMs = MODELS_TIMEOUT_MS) {
  const capability = host.capability
  const degraded = (detail) => ({
    host: capability.host,
    supported: false,
    defaultModel: defaultModelOf(capability.defaultModel),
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
 * Create a `WordsIO.hostsProbe` implementation backed by the given engine path helpers.
 * Defaults to the vendored `superworker-core` helpers.
 */
export function createHostsProbe(paths = {}) {
  const globalDoorsDir = paths.globalDoorsDir ?? defaultGlobalDoorsDir
  const legacyDshDoorsDir = paths.legacyDshDoorsDir ?? defaultLegacyDshDoorsDir
  const sidecarDiscoveryPaths = paths.sidecarDiscoveryPaths ?? defaultSidecarDiscoveryPaths

  async function collectCandidates(home, homeDir, env) {
    const byIdentity = new Map()
    const add = (candidate) => {
      if (candidate === null) return
      const key = `${candidate.pid}:${candidate.port}:${candidate.token}`
      if (!byIdentity.has(key)) byIdentity.set(key, candidate)
    }

    const unifiedDoorsDir = globalDoorsDir(homeDir, env)
    for (const file of await jsonFilesIn(unifiedDoorsDir)) {
      add(candidateOf(await readJsonSafe(file), null, null))
    }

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
    async discover(homeDir, env = process.env) {
      const home = homeDir ?? homeDirOf(env)
      const candidates = await collectCandidates(home, homeDir, env)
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

export const hostsProbe = createHostsProbe()
