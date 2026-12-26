import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isMainModule } from '../shared/cli.mjs'
import { readValidatedJsonRecord } from '../shared/json-record.mjs'
import { SIDECAR_TOKEN_MIN_LENGTH, discoveryCandidates, loopbackPost, pidIsAlive } from '../shared/sidecar.mjs'
import { createHostsProbe, createPreflightHostProbe, memoizeHostsProbe } from '../sidecars/superworker/hosts-probe.mjs'

import { createToolHandler, engineResult, runStdio, toolError } from './shared/server.mjs'
export { argvOf, isHelpOnly, toolDescriptionOf } from './shared/server.mjs'

const DEFAULT_VENDOR_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'sidecars',
  'superworker',
  'vendor',
  'superworker-core',
)

/**
 * The self-reported server version reads the plugin manifest's own `version` string, so the MCP
 * handshake and plugin.json stay same-sourced across releases; the previous hard-coded copy
 * drifted as soon as the manifest alone was bumped. Only the string is read — the manifest value
 * itself is never written. Fallback: the last hard-coded version, when the manifest is missing.
 */
const PLUGIN_MANIFEST_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'plugin.json')
const FALLBACK_SERVER_VERSION = '0.2.0'
let serverVersion = FALLBACK_SERVER_VERSION
try {
  const manifest = JSON.parse(await readFile(PLUGIN_MANIFEST_FILE, 'utf8'))
  if (typeof manifest?.version === 'string' && manifest.version.length > 0) serverVersion = manifest.version
} catch {
  /* manifest missing or unreadable: keep the fallback */
}
const SERVER_INFO = { name: 'antigravity-superworker', version: serverVersion }

/** Sidecar-discovery record kind, and the conduct route timeout the MCP surface rides. */
const SIDECAR_KIND = 'superworker-sidecar'
// A Codex handoff can spend time checking the live catalog and waiting for the first-turn receipt.
const MCP_ROUTE_TIMEOUT_MS = 75_000

function sidecarDiscoveryCandidates(env = process.env) {
  return discoveryCandidates({ fileName: 'sidecar-discovery.json', env, moduleUrl: import.meta.url })
}

async function discoverLiveSidecar(env = process.env) {
  for (const file of sidecarDiscoveryCandidates(env)) {
    const record = await readValidatedJsonRecord(file, SIDECAR_KIND, (parsed) => {
      if (!(Number.isInteger(parsed?.pid) && parsed.pid >= 1 && pidIsAlive(parsed.pid))) return null
      if (!(Number.isInteger(parsed?.port) && parsed.port >= 1 && parsed.port <= 65_535)) return null
      if (!(typeof parsed?.token === 'string' && parsed.token.length >= SIDECAR_TOKEN_MIN_LENGTH)) return null
      return { port: parsed.port, token: parsed.token }
    })
    if (record !== null) return record
  }
  return null
}

/**
 * Parse the conduct words' command line. Explicit flags always win; positionals only backfill
 * slots still unset — `dispatch` reads `<cycle> <node>` (cycle takes the first unconsumed
 * positional, node the last unconsumed one), `advance` reads `<cycle>`. Positionals no slot can
 * place come back as `unmatched` so the caller can warn instead of silently dropping them.
 */
export function parseConductArgs(argv, word) {
  const rest = argv.slice(1)
  const out = {}
  const positionals = []
  let wantsJson = false
  let dryRun = false
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i]
    if (arg === '--json') {
      wantsJson = true
      continue
    }
    if (arg === '--dry-run') {
      dryRun = true
      continue
    }
    if ((arg === '--cycle' || arg === '-c') && i + 1 < rest.length) {
      out.cycle = rest[++i]
      continue
    }
    if ((arg === '--node' || arg === '-n') && i + 1 < rest.length) {
      out.node = rest[++i]
      continue
    }
    if (arg === '--host' || arg === '--model' || arg === '--effort') {
      const value = rest[++i]
      if (!value?.trim() || value.startsWith('-')) throw new Error(`${arg} requires a value`)
      out[arg.slice(2)] = value
      continue
    }
    if (/^--(host|model|effort)=/.test(arg)) throw new Error('Pass the flag and its value as separate arguments.')
    if (!arg.startsWith('-')) {
      positionals.push(arg)
    }
  }

  const used = new Set()
  const firstFree = () => {
    for (let i = 0; i < positionals.length; i += 1) {
      if (!used.has(i)) return i
    }
    return -1
  }
  const lastFree = () => {
    for (let i = positionals.length - 1; i >= 0; i -= 1) {
      if (!used.has(i)) return i
    }
    return -1
  }
  const fill = (slot, index) => {
    if (index >= 0) {
      out[slot] = positionals[index]
      used.add(index)
    }
  }
  if (word === 'dispatch') {
    if (out.cycle === undefined) fill('cycle', firstFree())
    if (out.node === undefined) fill('node', lastFree())
  } else if (word === 'advance') {
    if (out.cycle === undefined) fill('cycle', firstFree())
  }
  const unmatched = positionals.filter((_value, index) => !used.has(index))

  return { ...out, wantsJson, dryRun, unmatched }
}

export function createMcpHandler({ vendorRoot = DEFAULT_VENDOR_ROOT, homeDir } = {}) {
  const pluginsDir = join(vendorRoot, 'plugins')
  return createToolHandler({ serverInfo: SERVER_INFO, vendorRoot, callTool })

  async function callTool({ engine, argv, cwd, helpOnly, noCwdNeeded }) {
    const rawCwd = cwd?.trim() ?? ''
    const validCwd = isAbsolute(rawCwd)
    if (!noCwdNeeded && !validCwd) {
      return toolError('cwd is required and must be an absolute path to the workspace root')
    }
    const root = validCwd ? rawCwd : (homeDir ?? homedir())

    if (!helpOnly && (argv[0] === 'advance' || argv[0] === 'dispatch')) {
      const parsed = parseConductArgs(argv, argv[0])
      if (parsed.unmatched.length > 0) {
        process.stderr.write(
          `[superworker-mcp] ${argv[0]}: ignoring unplaced positional argument(s): ${parsed.unmatched.join(', ')}\n`,
        )
      }
      if (!parsed.dryRun) {
        const sidecar = await discoverLiveSidecar(process.env)
        if (sidecar !== null) {
          const route = argv[0] === 'dispatch' ? '/conduct/dispatch' : '/conduct/advance'
          const payload = {
            root,
            ...(parsed.cycle ? { cycle: parsed.cycle } : {}),
            ...(parsed.node ? { node: parsed.node } : {}),
            ...(parsed.model ? { model: parsed.model } : {}),
            ...(parsed.effort ? { effort: parsed.effort } : {}),
            ...(parsed.host ? { host: parsed.host } : {}),
          }
          const res = await loopbackPost({
            port: sidecar.port,
            path: route,
            token: sidecar.token,
            body: payload,
            timeoutMs: MCP_ROUTE_TIMEOUT_MS,
            rejectOnError: true,
          }).catch(() => null)
          if (!res?.ok || res.status !== 200 || res.body === null) {
            return toolError(`${argv[0]} received no valid sidecar receipt.`)
          }
          if (res.body.ok !== true) {
            return toolError(`${argv[0]} refused: ${res.body.error ?? 'conduct_refused'}`)
          }
          const failures = res.body.failures?.map((failure) => `\n${failure.node_id}: ${failure.error}`).join('') ?? ''
          const text = parsed.wantsJson
            ? JSON.stringify(res.body, null, 2)
            : `${argv[0]}: ${res.body.plan ?? res.body.action ?? 'ok'} (host=${res.body.host ?? 'sidecar'}${res.body.cycle ? `, cycle=${res.body.cycle}` : ''})${failures}`
          return { content: [{ type: 'text', text }] }
        }
      }
    }

    const hostsProbe = memoizeHostsProbe(createHostsProbe(engine))
    const outcome = await engine.answer(argv, {
      root,
      pluginsDir,
      drivingHost: 'antigravity',
      hostsProbe,
      preflightHost: createPreflightHostProbe({ probe: hostsProbe, homeDir, drivingHost: 'antigravity' }),
      ...(homeDir !== undefined ? { homeDir } : {}),
      readInput: () => Promise.reject(new Error('an agent tool call has no input stream')),
    })

    return engineResult(outcome, engine, argv)
  }
}

if (isMainModule(import.meta.url)) {
  runStdio(createMcpHandler({ vendorRoot: process.env.SW_MCP_VENDOR_ROOT || DEFAULT_VENDOR_ROOT }))
}
