import { randomBytes } from 'node:crypto'
import http from 'node:http'
import { unlinkSync, readFileSync } from 'node:fs'
import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SidecarRegistry, nowSeconds } from './registry.mjs'
import { createConductor } from './conductor.mjs'
import { createModelCatalogReader, createRequestHandler } from './control-plane.mjs'
import { createAgentApiExecutor } from './executor-agentapi.mjs'
import { createUiGateway, readRequireExplicitModelPrefSync, serveUi } from './ui-gateway.mjs'
import { DEFAULT_DISABLED_PLUGINS, disabledPluginsFromPrefs } from './ui-words.mjs'

/**
 * The superworker sidecar's entry: a loopback-only, per-process-token HTTP control plane. At start
 * (after the port is known) it writes its machine-local discovery file atomically; at exit it
 * removes it. Shaped to run under the Antigravity plugin host (`sidecar.json`) and to run
 * standalone under plain Node — which is how the tests drive it.
 *
 * Configuration arrives only through the environment, never read off this process:
 * - `SW_SIDECAR_HOST` / `SW_SIDECAR_PORT`      bind override (default: 127.0.0.1, random port)
 * - `SW_SIDECAR_TOKEN`                         token override (default: fresh per process)
 * - `SW_SIDECAR_DISCOVERY_FILE`                discovery file override (default: `<dataDir>/sidecar-discovery.json`)
 * - `SW_SIDECAR_DATA_DIR`                      registry + data directory (default: `PLUGIN_DATA`, then the installed plugin's `data/`)
 * - `SW_SIDECAR_EXECUTOR_SCRIPT`               executor seam: a module exporting `createExecutor(env)` (tests)
 * - `SW_SIDECAR_STDIN_SHUTDOWN`                `1` = exit gracefully when stdin closes (tests)
 * - `SW_AGENTAPI_BIN`                          the default executor's CLI (default: `agentapi` on PATH)
 * - `SW_DSH_DOOR_FILE` / `SW_DSH_DOORS_DIR`    the AG → DSH road's discovery override (the DSH
 *                                              inbound door): one door file scanned alone, else a
 *                                              doors directory, else the default
 *                                              `<home>/.dsh/superworker/doors`
 * - `SW_UI_PORT`                               the standalone UI server's port (default: random;
 *                                              only the no-`sidecar_sdk` road listens on its own)
 * - `SW_CONDUCT_HOST`                          the autonomous conductor's host word (`antigravity`
 *                                              | `dsh`; default: `<dataDir>/conductor.json`'s own,
 *                                              then `antigravity`)
 * - `SW_CONDUCTOR_HOME_DIR`                    the engine's machine layer for conductor dispatches
 *                                              (default: the engine's own answer)
 * - `SW_CONDUCT_RETRY_LIMIT` / `SW_CONDUCT_BACKOFF_MS`
 *                                              the `ERROR` recovery chain's bound and its wait
 */

const PLUGIN_NAME = 'antigravity-superworker'
const PROTOCOL_VERSION = '1'
const MAX_BODY_BYTES = 1_000_000
const LEGACY_DISCOVERY_KIND = 'superworker-sidecar'
const UNIFIED_DOOR_KIND = 'superworker-door'
const DOOR_HOST_NAME = 'antigravity'
const sidecarDir = dirname(fileURLToPath(import.meta.url))
const DEFAULT_VENDOR_ROOT = join(sidecarDir, 'vendor', 'superworker-core')
const PACKAGE_ROOT = resolve(sidecarDir, '..', '..')

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

function expandHomePath(raw, home) {
  if (raw === '~') return home
  if (raw.startsWith('~/') || raw.startsWith('~\\')) return join(home, raw.slice(2))
  return raw
}

/**
 * Resolve the unified local host-door directory (`~/.superworker/doors/`):
 * `SW_DOORS_DIR` > `<SUPERWORKER_HOME_DIR>/.superworker/doors` > `<home>/.superworker/doors`.
 */
export function resolveUnifiedDoorsDir(env = process.env) {
  const home = nonEmptyString(env.HOME) ?? nonEmptyString(env.USERPROFILE) ?? homedir()
  const doorsDir = nonEmptyString(env.SW_DOORS_DIR)
  if (doorsDir !== null) return expandHomePath(doorsDir, home)
  const swHome = nonEmptyString(env.SUPERWORKER_HOME_DIR)
  const resolvedHome = swHome !== null ? expandHomePath(swHome, home) : home
  return join(resolvedHome, '.superworker', 'doors')
}

export function resolveUnifiedDoorFile(env = process.env, pid = process.pid) {
  return join(resolveUnifiedDoorsDir(env), `${DOOR_HOST_NAME}-${pid}.json`)
}

export function resolveConfig(env = process.env) {
  const dataDir = env.SW_SIDECAR_DATA_DIR ?? env.PLUGIN_DATA
    ?? join(env.HOME ?? env.USERPROFILE ?? '.', '.gemini', 'config', 'plugins', PLUGIN_NAME, 'data')
  const port = env.SW_SIDECAR_PORT !== undefined ? Number(env.SW_SIDECAR_PORT) : 0
  const uiPort = env.SW_UI_PORT !== undefined ? Number(env.SW_UI_PORT) : 0
  return {
    host: env.SW_SIDECAR_HOST ?? '127.0.0.1',
    port: Number.isInteger(port) && port >= 0 && port <= 65_535 ? port : 0,
    uiPort: Number.isInteger(uiPort) && uiPort >= 0 && uiPort <= 65_535 ? uiPort : 0,
    token: typeof env.SW_SIDECAR_TOKEN === 'string' && env.SW_SIDECAR_TOKEN.length >= 16 ? env.SW_SIDECAR_TOKEN : null,
    protocolVersion: env.SW_SIDECAR_PROTOCOL_VERSION ?? PROTOCOL_VERSION,
    dataDir,
    discoveryFile: env.SW_SIDECAR_DISCOVERY_FILE ?? join(dataDir, 'sidecar-discovery.json'),
    unifiedDoorFile: resolveUnifiedDoorFile(env, process.pid),
    executorScript: env.SW_SIDECAR_EXECUTOR_SCRIPT ?? null,
    vendorRoot: env.SW_SIDECAR_VENDOR_ROOT ?? DEFAULT_VENDOR_ROOT,
    stdinShutdown: env.SW_SIDECAR_STDIN_SHUTDOWN === '1',
  }
}

function pidAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

async function writeDiscoveryFile(file, discovery) {
  await mkdir(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`
  await writeFile(tmp, `${JSON.stringify(discovery, null, 2)}\n`, 'utf8')
  await rename(tmp, file)
}

async function removeOwnFile(file, token, expectedKind) {
  let own = true
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'))
    own = parsed?.pid === process.pid && parsed?.kind === expectedKind && parsed?.token === token
  } catch {
    own = true
  }
  if (!own) return false
  try {
    await unlink(file)
  } catch {
    /* already removed */
  }
  return true
}

function removeOwnFileSync(file, token, expectedKind) {
  let own = true
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    own = parsed?.pid === process.pid && parsed?.kind === expectedKind && parsed?.token === token
  } catch {
    own = true
  }
  if (!own) return
  try {
    unlinkSync(file)
  } catch {
    /* already removed */
  }
}

/**
 * The inlined engine is the session gate: before a session opens on a project, the project must
 * hold a readable record tree — the record directory spelled by the engine's own `RECORD_DIR_NAME`
 * (the engine module is imported here, so there is no second spelling of the name). The control
 * plane still serves health, registration and shutdown when the vendor is missing; only session
 * creation is refused.
 */
async function createEngineGate(vendorRoot) {
  let engine = null
  try {
    engine = await import(pathToFileURL(join(vendorRoot, 'dist', 'index.mjs')).href)
  } catch {
    return { readProjectRecords: async () => ({ ok: false, error: 'engine_unavailable' }) }
  }
  const recordDirName = typeof engine.RECORD_DIR_NAME === 'string' ? engine.RECORD_DIR_NAME : '.superworker'
  return {
    async readProjectRecords(project) {
      try {
        const info = await stat(join(project, recordDirName))
        return info.isDirectory() ? { ok: true } : { ok: false, error: 'project_records_unreadable' }
      } catch {
        return { ok: false, error: 'project_records_unreadable' }
      }
    },
  }
}

function serve(server, handle) {
  server.on('request', (req, res) => {
    const chunks = []
    let bytes = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > MAX_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        return
      }
      chunks.push(chunk)
    })
    req.on('error', () => {})
    req.on('end', async () => {
      const answer = tooLarge
        ? { status: 413, body: { ok: false, error: 'payload_too_large' } }
        : await handle(req.method, req.url, req.headers, Buffer.concat(chunks).toString('utf8')).catch(() => ({ status: 500, body: { ok: false, error: 'internal_error' } }))
      res.writeHead(answer.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(answer.body))
    })
  })
}

/**
 * The native Web UI face, shared by both roads: the page a webview renders and the page a test
 * reads are the same bytes, whichever server answers.
 */
function uiGatewayOf(config, registry, executor, conduct, modelsCatalogOf, onPrefWrite) {
  return createUiGateway({
    vendorRoot: config.vendorRoot,
    dataDir: config.dataDir,
    registry,
    executor,
    conduct,
    packageRoot: PACKAGE_ROOT,
    modelsCatalogOf,
    onPrefWrite,
  })
}

async function readInboundDoorPref(dataDir) {
  try {
    const parsed = JSON.parse(await readFile(join(dataDir, 'ui-prefs.json'), 'utf8'))
    return typeof parsed?.fields?.inboundDoor === 'boolean' ? parsed.fields.inboundDoor : true
  } catch {
    return true
  }
}

/**
 * Superworker-scoped AG default model: `SW_AG_DEFAULT_MODEL` env > `<dataDir>/conductor.json` "model" > null.
 * Never touches global AG Settings or DSH dispatches.
 */
function createDefaultModelReader(dataDir, env = process.env) {
  const file = join(dataDir, 'conductor.json')
  return () => {
    const fromEnv = typeof env.SW_AG_DEFAULT_MODEL === 'string' && env.SW_AG_DEFAULT_MODEL.trim().length > 0
      ? env.SW_AG_DEFAULT_MODEL.trim()
      : null
    if (fromEnv !== null) return fromEnv
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8'))
      return typeof parsed?.model === 'string' && parsed.model.trim().length > 0 ? parsed.model.trim() : null
    } catch {
      return null
    }
  }
}

/**
 * The panel's own disabled-plugin list, read off the preferences document the UI face keeps in the
 * data directory. Read on demand (a switch moves without a restart), the same reading the UI's words
 * and doors faces make — so an autonomous dispatch runs exactly the plugin set the panel shows.
 */
function disabledPluginsReader(dataDir) {
  const file = join(dataDir, 'ui-prefs.json')
  return async () => {
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8'))
      return disabledPluginsFromPrefs(parsed?.fields)
    } catch {
      return [...DEFAULT_DISABLED_PLUGINS]
    }
  }
}

/** The no-`sidecar_sdk` road: the gateway on its own loopback server, zero dependencies. */
async function startStandaloneUi(gateway, config) {
  const ui = await serveUi(gateway, { host: config.host, port: config.uiPort })
  process.stderr.write(`${JSON.stringify({ event: 'ui-ready', pid: process.pid, port: ui.port, host: config.host })}\n`)
  return async () => ui.close()
}

/** The host road: the same gateway mounted on `sidecar_sdk`, both entry pages plus the static and
 * JSON faces. `run` resolves once the listener is ready, and the app is never closed — a close
 * after `run` reads to the host as an early exit. */
async function startSdkUi(gateway) {
  const { SidecarApp, Response } = await import('sidecar_sdk')
  const app = new SidecarApp()
  const pageOf = (path) => async () => {
    const answer = await gateway.handle('GET', path, new URLSearchParams(), '', undefined)
    return new Response(answer.body, { contentType: answer.contentType, status: answer.status, headers: answer.headers })
  }
  for (const path of gateway.pages) app.page(path, pageOf(path))
  for (const path of ['/theme.css', '/shell.js', '/app.js', '/app.css']) app.page(path, pageOf(path))
  /* The SDK hands an api handler one `data` argument; its exact shape is not part of a published
   * contract, so both spellings seen in the wild merge defensively — a flat bag of strings for the
   * query, a nested `body` object for the JSON payload. */
  const paramsOf = (data) => {
    const search = new URLSearchParams()
    const source = data !== null && typeof data === 'object'
      ? { ...(data.query !== null && typeof data.query === 'object' ? data.query : {}), ...data }
      : {}
    for (const [key, value] of Object.entries(source)) {
      if (typeof value === 'string') search.set(key, value)
    }
    return search
  }
  const bodyOf = (data) => JSON.stringify(
    data !== null && typeof data === 'object' && data.body !== null && typeof data.body === 'object' ? data.body : (data ?? {}),
  )
  const jsonAnswer = (answer) => new Response(answer.body, { contentType: answer.contentType, status: answer.status })
  for (const path of ['/api/ui/frame', '/api/ui/version', '/api/ui/workspaces', '/api/ui/sessions', '/api/ui/prefs', '/api/ui/config', '/api/ui/health']) {
    app.api(path, async (data) => jsonAnswer(await gateway.handle('GET', path, paramsOf(data), '', undefined)), 'GET')
  }
  for (const path of ['/api/ui/prefs', '/api/ui/config', '/api/ui/preset', '/api/ui/instruction', '/api/ui/spark', '/api/ui/open', '/api/ui/conduct']) {
    app.api(path, async (data) => jsonAnswer(await gateway.handle('POST', path, new URLSearchParams(), bodyOf(data), undefined)), 'POST')
  }
  await app.run()
  process.stderr.write(`${JSON.stringify({ event: 'ui-ready', pid: process.pid, via: 'sidecar_sdk' })}\n`)
  return async () => {}
}

async function main() {
  const config = resolveConfig(process.env)
  await mkdir(config.dataDir, { recursive: true })

  // One discovery file per machine: refuse to race a discovery file whose process is still alive.
  let existing = null
  try {
    existing = JSON.parse(await readFile(config.discoveryFile, 'utf8'))
  } catch {
    existing = null
  }
  if (existing && typeof existing.pid === 'number' && existing.pid !== process.pid && pidAlive(existing.pid)) {
    process.stderr.write(`superworker sidecar: discovery file records a live process (pid ${existing.pid}); refusing to start\n`)
    process.exit(3)
  }

  const token = config.token ?? randomBytes(24).toString('hex')
  const registry = new SidecarRegistry(config.dataDir)
  await registry.load()
  const defaultModelOf = createDefaultModelReader(config.dataDir, process.env)
  let executor = createAgentApiExecutor({ agentApiPath: process.env.SW_AGENTAPI_BIN, defaultModelOf })
  if (config.executorScript) {
    const module = await import(pathToFileURL(config.executorScript).href)
    executor = module.createExecutor({ ...process.env })
  }
  const engine = await createEngineGate(config.vendorRoot)

  /* The autonomous conductor: assembled here (it is this process's own memory of what it opened),
   * published once the control plane knows its port, and withdrawn at exit. A machine with no DSH
   * runs its lines through it; a machine with one gets the same closure plus the attribution split
   * in `hooks/stop-bridge.mjs`. */
  const conduct = await createConductor({
    vendorRoot: config.vendorRoot,
    dataDir: config.dataDir,
    registry,
    executor,
    token,
    env: process.env,
    disabledPluginsOf: disabledPluginsReader(config.dataDir),
  })

  const startedAtMs = Date.now()
  let shuttingDown = false
  let closeUi = async () => {}
  const server = http.createServer()
  let inboundEnabled = await readInboundDoorPref(config.dataDir)
  let discovery = null
  let unifiedDoor = null
  let doorOps = Promise.resolve()

  const writeBothDoors = async () => {
    await writeDiscoveryFile(config.discoveryFile, discovery)
    try {
      await writeDiscoveryFile(config.unifiedDoorFile, unifiedDoor)
    } catch (error) {
      await removeOwnFile(config.discoveryFile, token, LEGACY_DISCOVERY_KIND)
      throw error
    }
  }

  const removeBothDoors = async () => {
    await removeOwnFile(config.discoveryFile, token, LEGACY_DISCOVERY_KIND)
    await removeOwnFile(config.unifiedDoorFile, token, UNIFIED_DOOR_KIND)
  }

  const shutdown = async (code = 0) => {
    if (shuttingDown) return
    shuttingDown = true
    server.close()
    try {
      await conduct.dispose()
    } catch {
      /* the callback record is already withdrawn */
    }
    try {
      await closeUi()
    } catch {
      /* the UI road is already gone */
    }
    if (discovery !== null) {
      await removeBothDoors()
    }
    process.exit(code)
  }
  const setInboundDoor = (next) => {
    const target = next !== false
    inboundEnabled = target
    const op = doorOps.then(async () => {
      if (shuttingDown || discovery === null) return
      if (inboundEnabled) {
        await writeBothDoors()
      } else {
        await removeBothDoors()
      }
    })
    doorOps = op.then(() => undefined, () => undefined)
    return op
  }

  const modelsCatalogOf = createModelCatalogReader({ env: process.env, defaultModelOf })
  const handle = createRequestHandler({
    token,
    protocolVersion: config.protocolVersion,
    registry,
    executor,
    conduct,
    defaultModelOf,
    inboundEnabledOf: () => inboundEnabled,
    requireExplicitModelOf: () => readRequireExplicitModelPrefSync(config.dataDir),
    modelsCatalogOf,
    readProjectRecords: engine.readProjectRecords,
    startedAtMs,
    shutdown: () => shutdown(0),
  })
  serve(server, handle)

  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen)
    server.listen(config.port, config.host, () => resolveListen())
  })

  const port = server.address().port
  const startedAt = nowSeconds()
  discovery = {
    kind: LEGACY_DISCOVERY_KIND,
    plugin: PLUGIN_NAME,
    protocolVersion: config.protocolVersion,
    pid: process.pid,
    port,
    host: config.host,
    token,
    startedAt,
  }
  unifiedDoor = {
    kind: UNIFIED_DOOR_KIND,
    protocolVersion: config.protocolVersion,
    host: DOOR_HOST_NAME,
    pid: process.pid,
    address: config.host,
    port,
    token,
    startedAt,
  }
  if (inboundEnabled) {
    await writeBothDoors()
  }
  process.stderr.write(`${JSON.stringify({ event: 'ready', pid: process.pid, port, discovery: config.discoveryFile, unifiedDoor: config.unifiedDoorFile })}\n`)
  await conduct.publish({ port, host: config.host, token })

  if (config.stdinShutdown) {
    process.stdin.resume()
    process.stdin.on('end', () => shutdown(0))
    process.stdin.on('close', () => shutdown(0))
    process.stdin.on('error', () => {})
  }

  // The native Web UI: the host's road when it asks for it (`ANTIGRAVITY_SIDECAR_WEB_PORT`),
  // the zero-dependency loopback road when it cannot — the control plane above keeps its own
  // port, token and discovery file either way.
  const gateway = uiGatewayOf(config, registry, executor, conduct, modelsCatalogOf, async (field, value) => {
    if (field === 'inboundDoor') await setInboundDoor(value !== false)
  })
  if (process.env.ANTIGRAVITY_SIDECAR_WEB_PORT) {
    try {
      closeUi = await startSdkUi(gateway)
    } catch (error) {
      process.stderr.write(`superworker sidecar: sidecar_sdk unavailable (${error?.message ?? error}); serving the UI on the loopback road\n`)
      closeUi = await startStandaloneUi(gateway, config)
    }
  } else {
    closeUi = await startStandaloneUi(gateway, config)
  }

  process.on('SIGINT', () => shutdown(0))
  process.on('SIGTERM', () => shutdown(0))
  process.on('exit', () => {
    if (discovery === null) return
    removeOwnFileSync(config.discoveryFile, token, LEGACY_DISCOVERY_KIND)
    removeOwnFileSync(config.unifiedDoorFile, token, UNIFIED_DOOR_KIND)
  })
}

const normalizeForCompare = (p) => (process.platform === 'win32' ? resolve(p).toLowerCase() : resolve(p))
const invokedAsScript =
  typeof process.argv[1] === 'string' &&
  normalizeForCompare(process.argv[1]) === normalizeForCompare(fileURLToPath(import.meta.url))

if (invokedAsScript) {
  main().then(
    () => {
      /* bootstrapped: the listening server holds the event loop from here on */
    },
    (error) => {
      process.stderr.write(`superworker sidecar: ${error?.stack ?? error}\n`)
      process.exit(1)
    },
  )
}
