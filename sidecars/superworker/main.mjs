import { randomBytes } from 'node:crypto'
import http from 'node:http'
import { unlinkSync } from 'node:fs'
import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SidecarRegistry, nowSeconds } from './registry.mjs'
import { createRequestHandler } from './control-plane.mjs'
import { createAgentApiExecutor } from './executor-agentapi.mjs'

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
 */

const PLUGIN_NAME = 'antigravity-superworker'
const PROTOCOL_VERSION = '1'
const MAX_BODY_BYTES = 1_000_000
const sidecarDir = dirname(fileURLToPath(import.meta.url))
const DEFAULT_VENDOR_ROOT = join(sidecarDir, 'vendor', 'superworker-core')

export function resolveConfig(env = process.env) {
  const dataDir = env.SW_SIDECAR_DATA_DIR ?? env.PLUGIN_DATA
    ?? join(env.HOME ?? env.USERPROFILE ?? '.', '.gemini', 'config', 'plugins', PLUGIN_NAME, 'data')
  const port = env.SW_SIDECAR_PORT !== undefined ? Number(env.SW_SIDECAR_PORT) : 0
  return {
    host: env.SW_SIDECAR_HOST ?? '127.0.0.1',
    port: Number.isInteger(port) && port >= 0 && port <= 65_535 ? port : 0,
    token: typeof env.SW_SIDECAR_TOKEN === 'string' && env.SW_SIDECAR_TOKEN.length >= 16 ? env.SW_SIDECAR_TOKEN : null,
    protocolVersion: env.SW_SIDECAR_PROTOCOL_VERSION ?? PROTOCOL_VERSION,
    dataDir,
    discoveryFile: env.SW_SIDECAR_DISCOVERY_FILE ?? join(dataDir, 'sidecar-discovery.json'),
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
  let executor = createAgentApiExecutor({ agentApiPath: process.env.SW_AGENTAPI_BIN })
  if (config.executorScript) {
    const module = await import(pathToFileURL(config.executorScript).href)
    executor = module.createExecutor({ ...process.env })
  }
  const engine = await createEngineGate(config.vendorRoot)

  const startedAtMs = Date.now()
  let shuttingDown = false
  const server = http.createServer()
  const shutdown = async (code = 0) => {
    if (shuttingDown) return
    shuttingDown = true
    server.close()
    try {
      await unlink(config.discoveryFile)
    } catch {
      /* the discovery file is already gone */
    }
    process.exit(code)
  }
  const handle = createRequestHandler({
    token,
    protocolVersion: config.protocolVersion,
    registry,
    executor,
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
  const discovery = {
    kind: 'superworker-sidecar',
    plugin: PLUGIN_NAME,
    protocolVersion: config.protocolVersion,
    pid: process.pid,
    port,
    host: config.host,
    token,
    startedAt: nowSeconds(),
  }
  await writeDiscoveryFile(config.discoveryFile, discovery)
  process.stderr.write(`${JSON.stringify({ event: 'ready', pid: process.pid, port, discovery: config.discoveryFile })}\n`)

  if (config.stdinShutdown) {
    process.stdin.resume()
    process.stdin.on('end', () => shutdown(0))
    process.stdin.on('close', () => shutdown(0))
    process.stdin.on('error', () => {})
  }
  process.on('SIGINT', () => shutdown(0))
  process.on('SIGTERM', () => shutdown(0))
  process.on('exit', () => {
    try {
      unlinkSync(config.discoveryFile)
    } catch {
      /* already removed by the graceful path */
    }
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
