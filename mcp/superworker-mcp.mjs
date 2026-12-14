import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'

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
      const rawCwd = typeof toolArgs.cwd === 'string' ? toolArgs.cwd.trim() : ''
      const validCwd = rawCwd.length > 0 && isAbsolute(rawCwd)

      if (!helpOnly && !validCwd) {
        return jsonRpcResult(id, toolError('cwd is required and must be an absolute path to the workspace root'))
      }

      const root = validCwd ? rawCwd : (homeDir ?? homedir())

      try {
        const engine = await getEngine()
        const outcome = await engine.answer(argv, {
          root,
          pluginsDir,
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
