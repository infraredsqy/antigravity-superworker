import { readFile } from 'node:fs/promises'
import http from 'node:http'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHostsProbe } from '../sidecars/superworker/hosts-probe.mjs'

const DEFAULT_VENDOR_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'sidecars',
  'superworker',
  'vendor',
  'superworker-core',
)

const PROTOCOL_VERSION = '2025-03-26'
const SERVER_INFO = { name: 'antigravity-superworker', version: '0.2.0' }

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

function pidIsAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

function sidecarDiscoveryCandidates(env = process.env, home = homedir()) {
  if (typeof env.SW_SIDECAR_DISCOVERY_FILE === 'string' && env.SW_SIDECAR_DISCOVERY_FILE.length > 0) {
    return [env.SW_SIDECAR_DISCOVERY_FILE]
  }
  if (typeof env.SW_SIDECAR_DATA_DIR === 'string' && env.SW_SIDECAR_DATA_DIR.length > 0) {
    return [join(env.SW_SIDECAR_DATA_DIR, 'sidecar-discovery.json')]
  }
  if (typeof env.PLUGIN_DATA === 'string' && env.PLUGIN_DATA.length > 0) {
    return [join(env.PLUGIN_DATA, 'sidecar-discovery.json')]
  }
  const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  return [
    join(home, '.gemini', 'antigravity', 'plugin_data', 'antigravity-superworker', 'sidecar-discovery.json'),
    join(pluginRoot, 'data', 'sidecar-discovery.json'),
  ]
}

async function discoverLiveSidecar(env = process.env, home = homedir()) {
  for (const file of sidecarDiscoveryCandidates(env, home)) {
    let parsed
    try {
      parsed = JSON.parse(await readFile(file, 'utf8'))
    } catch {
      continue
    }
    if (
      parsed?.kind === 'superworker-sidecar'
      && Number.isInteger(parsed?.pid) && parsed.pid >= 1 && pidIsAlive(parsed.pid)
      && Number.isInteger(parsed?.port) && parsed.port >= 1 && parsed.port <= 65_535
      && typeof parsed?.token === 'string' && parsed.token.length >= 16
    ) {
      return { port: parsed.port, token: parsed.token }
    }
  }
  return null
}

function loopbackPost(port, path, token, body) {
  return new Promise((resolvePromise, rejectPromise) => {
    const payload = JSON.stringify(body)
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path,
        method: 'POST',
        agent: false,
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(payload),
          authorization: `Bearer ${token}`,
        },
        timeout: 15_000,
      },
      (res) => {
        const chunks = []
        res.setEncoding('utf8')
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          try {
            resolvePromise({ status: res.statusCode ?? 0, body: JSON.parse(chunks.join('')) })
          } catch {
            resolvePromise({ status: res.statusCode ?? 0, body: null })
          }
        })
      },
    )
    req.on('timeout', () => req.destroy(new Error('sidecar request timed out')))
    req.on('error', rejectPromise)
    req.write(payload)
    req.end()
  })
}

function parseConductArgs(argv, word) {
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
    if (arg === '--model' && i + 1 < rest.length) {
      out.model = rest[++i]
      continue
    }
    if (arg === '--host' && i + 1 < rest.length) {
      out.host = rest[++i]
      continue
    }
    if (!arg.startsWith('-')) {
      positionals.push(arg)
    }
  }
  if (word === 'dispatch') {
    if (out.node === undefined && positionals.length >= 1) {
      if (positionals.length >= 2 && out.cycle === undefined) {
        out.cycle = positionals[0]
        out.node = positionals[1]
      } else {
        out.node = positionals[0]
      }
    }
  } else if (word === 'advance') {
    if (out.cycle === undefined && positionals.length >= 1) {
      out.cycle = positionals[0]
    }
  }
  return { ...out, wantsJson, dryRun }
}

export function toolDescriptionOf(engine) {
  const index = engine.describe()
  const what = index.shape.split('\n')[0] ?? 'superworker — the pipeline words'
  return (
    `${what}. The words answer from the workspace passed in cwd. ` +
    'help:true gives the word index; help:true plus a word gives that word\'s own page; ' +
    'help:true plus a word and its args gives that exact call\'s page (word:"dag", args:["list"] ' +
    'asks dag list --help). A word with args and no help runs it.'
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
      const noCwdNeeded = helpOnly || argv[0] === 'hosts'
      const rawCwd = typeof toolArgs.cwd === 'string' ? toolArgs.cwd.trim() : ''
      const validCwd = rawCwd.length > 0 && isAbsolute(rawCwd)

      if (!noCwdNeeded && !validCwd) {
        return jsonRpcResult(id, toolError('cwd is required and must be an absolute path to the workspace root'))
      }

      const root = validCwd ? rawCwd : (homeDir ?? homedir())

      try {
        if (!helpOnly && (argv[0] === 'advance' || argv[0] === 'dispatch')) {
          const parsed = parseConductArgs(argv, argv[0])
          if (!parsed.dryRun) {
            const sidecar = await discoverLiveSidecar(process.env, homeDir ?? homedir())
            if (sidecar !== null) {
              const route = argv[0] === 'dispatch' ? '/conduct/dispatch' : '/conduct/advance'
              const payload = {
                root,
                ...(parsed.cycle ? { cycle: parsed.cycle } : {}),
                ...(parsed.node ? { node: parsed.node } : {}),
                ...(parsed.model ? { model: parsed.model } : {}),
                ...(parsed.host ? { host: parsed.host } : {}),
              }
              const res = await loopbackPost(sidecar.port, route, sidecar.token, payload)
              if (res.status === 200 && res.body !== null) {
                if (res.body.ok === true) {
                  const text = parsed.wantsJson
                    ? JSON.stringify(res.body, null, 2)
                    : `${argv[0]}: ${res.body.plan ?? res.body.action ?? 'ok'} (host=${res.body.host ?? 'sidecar'}${res.body.cycle ? `, cycle=${res.body.cycle}` : ''})`
                  return jsonRpcResult(id, { content: [{ type: 'text', text }] })
                }
                return jsonRpcResult(id, toolError(`${argv[0]} refused: ${res.body.error ?? 'conduct_refused'}`))
              }
            }
          }
        }

        const engine = await getEngine()
        const outcome = await engine.answer(argv, {
          root,
          pluginsDir,
          drivingHost: 'antigravity',
          hostsProbe: createHostsProbe(engine),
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

function isMainModule() {
  if (!process.argv[1]) return false
  return resolve(fileURLToPath(import.meta.url)).toLowerCase() === resolve(process.argv[1]).toLowerCase()
}

if (isMainModule()) {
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
