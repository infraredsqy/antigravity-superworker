import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isMainModule } from '../shared/cli.mjs'
import { readValidatedJsonRecord } from '../shared/json-record.mjs'
import { SIDECAR_TOKEN_MIN_LENGTH, discoveryCandidates, loopbackPost, pidIsAlive } from '../shared/sidecar.mjs'
import { createHostsProbe, createPreflightHostProbe, memoizeHostsProbe } from '../sidecars/superworker/hosts-probe.mjs'

const DEFAULT_VENDOR_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'sidecars',
  'superworker',
  'vendor',
  'superworker-core',
)

const PROTOCOL_VERSION = '2025-03-26'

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
// The sidecar may need a live model lookup followed by a 60s Codex chat creation.
const MCP_ROUTE_TIMEOUT_MS = 75_000

/**
 * Engine words answerable without a workspace cwd — the single source the tools/call gate
 * consults. When the engine gains another host-independent word, add it here (one place)
 * instead of a word comparison buried in the handler.
 */
const CWD_FREE_WORDS = new Set(['hosts', 'roster'])

export function argvOf(args = {}) {
  const word = typeof args.word === 'string' && args.word !== '' ? args.word : undefined
  const rest = Array.isArray(args.args) ? args.args.filter((item) => typeof item === 'string') : []
  if (args.help === true) {
    if (word === undefined) return ['help']
    return rest[rest.length - 1] === '--help' ? [word, ...rest] : [word, ...rest, '--help']
  }
  if (word === undefined) return ['help']
  return [word, ...rest]
}

export function isHelpOnly(args = {}, argv = []) {
  if (args.help === true) return true
  const word = argv[0]
  if (word === undefined || word === 'help') return true
  const last = argv[argv.length - 1]
  return last === '--help' || last === '-h'
}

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

export function toolDescriptionOf(engine) {
  const index = engine.describe()
  const what = index.shape.split('\n')[0] ?? 'superworker — the pipeline words'
  return (
    `${what}. Use cwd for the workspace. help:true gives the index or help for the supplied word and args. ` +
    'Omit help to run the word. ' +
    'Before dispatch or advance to Codex, save host codex, model and effort in the shared configuration. ' +
    'pendingVisible means the user must see the new chat and authorize --visible in Codex before work starts. Never resend an unknown outcome.'
  )
}

const INPUT_SCHEMA = {
  type: 'object',
  properties: {
    word: {
      type: 'string',
      description: 'the word to answer or run ("help" answers the index)',
    },
    args: {
      type: 'array',
      items: { type: 'string' },
      description: 'the rest of the line for a word that takes one',
    },
    help: {
      type: 'boolean',
      description:
        'true: answer the index (no word), that word\'s own page (word only), or that exact call\'s page (word plus args), instead of running it',
    },
    cwd: {
      type: 'string',
      description:
        'absolute path to the active workspace root (required for workspace-scoped commands; use Active Workspace / Command Working Directory)',
    },
  },
  additionalProperties: false,
}

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result }
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } }
}

function toolError(text) {
  return { content: [{ type: 'text', text }], isError: true }
}

export function createMcpHandler({ vendorRoot = DEFAULT_VENDOR_ROOT, homeDir } = {}) {
  let enginePromise
  const getEngine = () => {
    if (!enginePromise) {
      enginePromise = import(pathToFileURL(join(vendorRoot, 'dist', 'index.mjs')).href)
    }
    return enginePromise
  }
  const pluginsDir = join(vendorRoot, 'plugins')

  return async function handleMessage(message) {
    if (!message || typeof message !== 'object') {
      return jsonRpcError(null, -32600, 'Invalid Request')
    }

    const hasId = Object.prototype.hasOwnProperty.call(message, 'id')
    const id = hasId ? message.id : null
    const method = message.method
    const params = message.params && typeof message.params === 'object' ? message.params : {}

    if (!hasId) {
      return null
    }

    if (method === 'initialize') {
      const protocolVersion = typeof params.protocolVersion === 'string' && params.protocolVersion.length > 0
        ? params.protocolVersion
        : PROTOCOL_VERSION
      return jsonRpcResult(id, {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      })
    }

    if (method === 'ping') {
      return jsonRpcResult(id, {})
    }

    if (method === 'tools/list') {
      const engine = await getEngine()
      return jsonRpcResult(id, {
        tools: [
          {
            name: 'superworker',
            description: toolDescriptionOf(engine),
            inputSchema: INPUT_SCHEMA,
          },
        ],
      })
    }

    if (method === 'tools/call') {
      const toolName = params.name
      if (toolName !== 'superworker') {
        return jsonRpcResult(id, toolError(`Unknown tool: ${String(toolName ?? '')}`))
      }

      const toolArgs = params.arguments && typeof params.arguments === 'object' ? params.arguments : {}
      const argv = argvOf(toolArgs)
      const helpOnly = isHelpOnly(toolArgs, argv)
      const noCwdNeeded = helpOnly || CWD_FREE_WORDS.has(argv[0])
      const rawCwd = typeof toolArgs.cwd === 'string' ? toolArgs.cwd.trim() : ''
      const validCwd = rawCwd.length > 0 && isAbsolute(rawCwd)

      if (!noCwdNeeded && !validCwd) {
        return jsonRpcResult(id, toolError('cwd is required and must be an absolute path to the workspace root'))
      }

      const root = validCwd ? rawCwd : (homeDir ?? homedir())

      try {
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
                return jsonRpcResult(id, toolError(`${argv[0]} received no valid sidecar receipt. Check the shared node before continuing. Do not resend.`))
              }
              if (res.body.ok !== true) {
                const warning = res.body.error === 'outcome_unknown' ? ' Check the Codex chat before resuming. Do not resend.' : ''
                return jsonRpcResult(id, toolError(`${argv[0]} refused: ${res.body.error ?? 'conduct_refused'}${warning}`))
              }
              const pending = res.body.pendingVisible ? '\nAwaiting user confirmation in Codex. Check the new chat before authorizing --visible there.' : ''
              const failures = res.body.failures?.map((failure) => `\n${failure.node_id}: ${failure.error}`).join('') ?? ''
              const text = parsed.wantsJson
                ? JSON.stringify(res.body, null, 2)
                : `${argv[0]}: ${res.body.plan ?? res.body.action ?? 'ok'} (host=${res.body.host ?? 'sidecar'}${res.body.cycle ? `, cycle=${res.body.cycle}` : ''})${pending}${failures}`
              return jsonRpcResult(id, { content: [{ type: 'text', text }] })
            }
          }
        }

        const engine = await getEngine()
        const hostsProbe = memoizeHostsProbe(createHostsProbe(engine))
        const outcome = await engine.answer(argv, {
          root,
          pluginsDir,
          drivingHost: 'antigravity',
          hostsProbe,
          preflightHost: createPreflightHostProbe({ probe: hostsProbe, homeDir }),
          ...(homeDir !== undefined ? { homeDir } : {}),
          readInput: () => Promise.reject(new Error('an agent tool call has no input stream')),
        })

        let stdout = outcome.stdout ?? ''
        if (typeof engine.longResultPointerOf === 'function') {
          const wordKey = argv.length >= 2 ? `${argv[0]} ${argv[1]}` : (argv[0] ?? '')
          const pointer = engine.longResultPointerOf(stdout, wordKey)
          if (pointer !== null && pointer !== undefined) {
            stdout = `${stdout}\n(${pointer})\n`
          }
        }

        const stderr = outcome.stderr ?? ''
        const text = `${stdout}${stderr}${outcome.code === 0 ? '' : `\n(exit code ${outcome.code})`}`
        return jsonRpcResult(id, {
          content: [{ type: 'text', text }],
          ...(outcome.code !== 0 ? { isError: true } : {}),
        })
      } catch (error) {
        return jsonRpcResult(id, toolError(error instanceof Error ? error.message : String(error)))
      }
    }

    return jsonRpcError(id, -32601, `Method not found: ${String(method ?? '')}`)
  }
}

if (isMainModule(import.meta.url)) {
  const vendorRoot = process.env.SW_MCP_VENDOR_ROOT || DEFAULT_VENDOR_ROOT
  const handle = createMcpHandler({ vendorRoot })
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity })

  let queue = Promise.resolve()
  rl.on('line', (line) => {
    const trimmed = line.trim()
    if (trimmed.length === 0) return
    queue = queue.then(async () => {
      let message
      try {
        message = JSON.parse(trimmed)
      } catch {
        process.stdout.write('{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}\n')
        return
      }
      const response = await handle(message)
      if (response !== null) {
        process.stdout.write(`${JSON.stringify(response)}\n`)
      }
    }).catch((error) => {
      process.stderr.write(`[superworker-mcp] ${error instanceof Error ? error.stack || error.message : String(error)}\n`)
    })
  })
}
