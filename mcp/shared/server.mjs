/**
 * Shared SuperWorker stdio transport. Maintained in antigravity-superworker/mcp/shared
 * and copied verbatim into codex-superworker. Host execution stays in each entrypoint.
 *
 * The base face is the one `superworker` tool, unchanged. An entrypoint may hand `extensions`
 * to `createToolHandler` — extra app-facing tool declarations and calls, plus a resource list
 * and read — and the base tool, help, word splitting, errors, notifications, request ids and
 * the stdio framing keep their exact default behavior when it does not. Extension reads are
 * short requests: the server adds no wait-for-change method and no hanging read.
 */
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

const PROTOCOL_VERSION = '2025-03-26'
const TOOL_NAME = 'superworker'
const HELP_WORDS = new Set(['help', '--help', '-h'])
const CWD_FREE_WORDS = new Set(['hosts', 'roster', 'version'])

export function toolDescriptionOf(engine) {
  const what = engine.describe().shape.split('\n')[0].trim()
  return what + '. Use cwd for the workspace. Pass only the first word in word, and put the subcommand and each argument in args. ' +
    'Example: {"word":"config","args":["describe","code","test_tier","doc_sync"]}. ' +
    'Use help:true for the index or help on the supplied command. Omit help to run it.'
}

const INPUT_SCHEMA = {
  type: 'object',
  properties: {
    word: {
      type: 'string',
      description: 'First command name only, e.g. "config" or "instruction". Use "help" for the index.',
    },
    args: {
      type: 'array',
      items: { type: 'string' },
      description: 'Subcommand first, then one string per argument, e.g. ["describe","--node","<id>","test_tier"]. Keep text values intact.',
    },
    help: {
      type: 'boolean',
      description: 'Show help instead of running the command. Omit word for the index.',
    },
    cwd: {
      type: 'string',
      description: 'Absolute path to the active workspace root, required for workspace-scoped commands.',
    },
  },
  additionalProperties: false,
}

function objectOf(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

/**
 * The host-supplied extension surface, judged once per handler: `tools` are the extra tool
 * declarations (app-visible `_meta` included, listed verbatim beside the base tool), `callTool`
 * receives the extension tool calls, `resources` answers the resource methods. An absent or
 * partial surface only ever shrinks back toward the default face.
 */
function extensionSurfaceOf(extensions) {
  if (!objectOf(extensions)) return { tools: [], names: new Set(), callTool: null, resources: null }
  const tools = Array.isArray(extensions.tools) ? extensions.tools : []
  const names = new Set(tools.map((tool) => tool?.name).filter((name) => typeof name === 'string' && name.length > 0))
  return {
    tools,
    names,
    callTool: typeof extensions.callTool === 'function' ? extensions.callTool : null,
    resources: objectOf(extensions.resources),
  }
}

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result }
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } }
}

export function toolError(text) {
  return { content: [{ type: 'text', text }], isError: true }
}

export function validateToolArguments(raw) {
  if (raw === undefined || raw === null) return { ok: true, value: {} }
  const value = objectOf(raw)
  if (value === null) return { ok: false, error: 'superworker arguments must be a JSON object' }
  for (const key of Object.keys(value)) {
    if (!Object.hasOwn(INPUT_SCHEMA.properties, key)) {
      return { ok: false, error: `unknown superworker argument "${key}" (allowed: word, args, help, cwd)` }
    }
  }
  if (value.word !== undefined && (typeof value.word !== 'string' || !value.word.trim())) {
    return { ok: false, error: 'word must be a non-empty string' }
  }
  if (value.args !== undefined && (!Array.isArray(value.args) || value.args.some(item => typeof item !== 'string'))) {
    return { ok: false, error: 'args must be an array of strings' }
  }
  if (value.args?.length && !value.word) return { ok: false, error: 'args were given without word' }
  if (value.help !== undefined && typeof value.help !== 'boolean') return { ok: false, error: 'help must be true or false' }
  if (value.cwd !== undefined && typeof value.cwd !== 'string') return { ok: false, error: 'cwd must be a string containing an absolute directory path' }
  return { ok: true, value }
}

export function argvOf(args = {}, commands = {}) {
  if (!args.word) return ['help']
  const word = args.word.trim()
  // Some clients send a group and subcommand as one name. Core resolves plugin
  // settings against argv[0]. Never split argument values or parse a shell line.
  const pair = /^([a-z][\w-]*)[ \t]+([a-z][\w-]*)$/i.exec(word)
  // Standalone verbs take positional arguments in args (e.g. dispatch), never in word.
  const head = pair && !Object.hasOwn(commands, pair[1]) ? pair.slice(1) : [word]
  const argv = [...head, ...(args.args ?? [])]
  if (args.help === true && !isHelpOnly({}, argv)) argv.push('--help')
  return argv
}

export function isHelpOnly(args = {}, argv = []) {
  return args.help === true || !argv.length || HELP_WORDS.has(argv[0]) ||
    argv.at(-1) === '--help' || argv.at(-1) === '-h'
}

export function engineResult(outcome, engine, argv) {
  let stdout = outcome.stdout ?? ''
  if (typeof engine?.longResultPointerOf === 'function') {
    const wordKey = argv.length >= 2 ? `${argv[0]} ${argv[1]}` : (argv[0] ?? '')
    const pointer = engine.longResultPointerOf(stdout, wordKey)
    if (pointer !== null && pointer !== undefined) stdout = `${stdout}\n(${pointer})\n`
  }
  const stderr = outcome.stderr ?? ''
  const text = `${stdout}${stderr}${outcome.code === 0 ? '' : `\n(exit code ${outcome.code})`}`
  return {
    content: [{ type: 'text', text }],
    ...(outcome.code === 0 ? {} : { isError: true }),
  }
}

/** Call the host with one canonical argument vector, including for help and dry runs. */
export function createToolHandler({ serverInfo, vendorRoot, callTool, extensions }) {
  let enginePromise
  const getEngine = () => enginePromise ??= import(pathToFileURL(join(vendorRoot, 'dist', 'index.mjs')).href)
  const surface = extensionSurfaceOf(extensions)
  return async function handleMessage(message) {
    if (!objectOf(message)) return jsonRpcError(null, -32600, 'Invalid Request')
    if (!Object.hasOwn(message, 'id')) return null
    const { id, method } = message
    const params = objectOf(message.params) ?? {}
    if (method === 'initialize') {
      return jsonRpcResult(id, {
        protocolVersion: typeof params.protocolVersion === 'string' && params.protocolVersion ? params.protocolVersion : PROTOCOL_VERSION,
        capabilities: { tools: {}, ...(surface.resources !== null ? { resources: {} } : {}) },
        serverInfo,
      })
    }
    if (method === 'ping') return jsonRpcResult(id, {})
    if (method === 'tools/list') {
      const description = toolDescriptionOf(await getEngine())
      return jsonRpcResult(id, { tools: [{ name: TOOL_NAME, description, inputSchema: INPUT_SCHEMA }, ...surface.tools] })
    }
    if (method === 'tools/call') {
      if (params.name !== TOOL_NAME) {
        if (surface.callTool !== null && surface.names.has(params.name)) {
          // The call origin travels to the host exactly as the request envelope carried it —
          // `_meta.threadId` included. Tool arguments are payload data and never become origin,
          // so a caller cannot impersonate another thread (or the app) through them.
          try {
            return jsonRpcResult(id, await surface.callTool({ name: params.name, arguments: params.arguments ?? {}, meta: params._meta }))
          } catch (error) {
            return jsonRpcResult(id, toolError(error instanceof Error ? error.message : String(error)))
          }
        }
        return jsonRpcResult(id, toolError('Unknown tool: ' + String(params.name ?? '')))
      }
      try {
        const parsed = validateToolArguments(params.arguments)
        if (!parsed.ok) return jsonRpcResult(id, toolError(parsed.error))
        const args = parsed.value
        const engine = await getEngine()
        const argv = argvOf(args, engine.COMMANDS)
        const helpOnly = isHelpOnly(args, argv)
        const noCwdNeeded = helpOnly || CWD_FREE_WORDS.has(argv[0])
        return jsonRpcResult(id, await callTool({ engine, argv, cwd: args.cwd, helpOnly, noCwdNeeded, meta: params._meta }))
      } catch (error) {
        return jsonRpcResult(id, toolError(error instanceof Error ? error.message : String(error)))
      }
    }
    if (method === 'resources/list' && surface.resources !== null) {
      try {
        const listed = typeof surface.resources.list === 'function' ? await surface.resources.list() : []
        return jsonRpcResult(id, { resources: Array.isArray(listed) ? listed : [] })
      } catch (error) {
        return jsonRpcError(id, -32603, error instanceof Error ? error.message : String(error))
      }
    }
    if (method === 'resources/templates/list' && surface.resources !== null) {
      return jsonRpcResult(id, { resourceTemplates: [] })
    }
    if (method === 'resources/read' && surface.resources !== null) {
      try {
        const read = typeof surface.resources.read === 'function'
          ? await surface.resources.read({ uri: params.uri, meta: params._meta })
          : null
        if (read === null || read === undefined) return jsonRpcError(id, -32602, 'Unknown resource')
        return jsonRpcResult(id, read)
      } catch (error) {
        return jsonRpcError(id, -32603, error instanceof Error ? error.message : String(error))
      }
    }
    return jsonRpcError(id, -32601, 'Method not found: ' + String(method))
  }
}

export function runStdio(handle) {
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity })
  let queue = Promise.resolve()
  const write = (payload) => {
    try { process.stdout.write(`${JSON.stringify(payload)}\n`) } catch { /* closed pipe */ }
  }
  rl.on('line', (line) => {
    const trimmed = line.trim()
    if (trimmed.length === 0) return
    queue = queue.then(async () => {
      let message
      try {
        message = JSON.parse(trimmed)
      } catch {
        write(jsonRpcError(null, -32700, 'Parse error'))
        return
      }
      const response = await handle(message)
      if (response !== null) write(response)
    }).catch((error) => {
      process.stderr.write(`[superworker-mcp] ${error instanceof Error ? error.stack || error.message : String(error)}\n`)
    })
  })
}
