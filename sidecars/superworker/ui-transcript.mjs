import { readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * Antigravity `transcript.jsonl` → Superworker UI `OverviewEvent[]` adapter.
 *
 * Reads the host's documented per-conversation transcript log at
 * `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl`
 * and folds each JSONL entry into the `OverviewEvent` shapes `overview-fold.ts` already consumes
 * (`user/message`, `assistant/message`, `tool/call`, `tool/result`), so the standalone panel's
 * Overview tab renders live steps, errors, and elapsed time with zero changes to the vendored UI.
 *
 * Everything here is read-only and strictly UUID-gated: an id that is not a canonical UUID never
 * touches the filesystem, and a missing or unreadable transcript answers `[]`.
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const USER_REQUEST_RE = /<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/
const MAX_EVENTS = 240
const MAX_TEXT_CHARS = 400
const MAX_CACHE_ENTRIES = 64

function parseEpoch(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string' && raw.length > 0) {
    const ms = Date.parse(raw)
    if (Number.isFinite(ms)) return ms
  }
  return undefined
}

function clip(text, limit = MAX_TEXT_CHARS) {
  if (typeof text !== 'string') return ''
  const trimmed = text.trim()
  return trimmed.length > limit ? `${trimmed.slice(0, limit - 3)}...` : trimmed
}

/** Antigravity transcript tool_calls store each arg value as a JSON-encoded string. */
function unwrapArg(value) {
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  if (trimmed.length === 0) return value
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
    || (trimmed.startsWith('{') && trimmed.endsWith('}'))
    || (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      return JSON.parse(trimmed)
    } catch {
      return value
    }
  }
  return value
}

function unwrapArgs(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out = {}
  for (const [key, value] of Object.entries(raw)) out[key] = unwrapArg(value)
  return out
}

function extractUserText(content) {
  if (typeof content !== 'string') return ''
  const match = USER_REQUEST_RE.exec(content)
  return clip(match ? match[1] : content)
}

function mapToolCall(tc) {
  const rawName = typeof tc?.name === 'string' && tc.name.length > 0
    ? tc.name
    : typeof tc?.tool_name === 'string' && tc.tool_name.length > 0
      ? tc.tool_name
      : ''
  if (!rawName) return null
  const args = unwrapArgs(tc?.args ?? tc?.arguments)
  switch (rawName) {
    case 'update_focus':
    case 'update_steps':
      return null
    case 'read_file':
      return { name: 'read', args: { path: typeof args.Path === 'string' ? args.Path : rawName } }
    case 'write_file':
      return { name: 'write', args: { path: typeof args.Path === 'string' ? args.Path : rawName } }
    case 'edit_file':
      return { name: 'edit', args: { path: typeof args.Path === 'string' ? args.Path : rawName } }
    case 'run_command': {
      const command = typeof args.toolSummary === 'string' && args.toolSummary.trim().length > 0
        ? args.toolSummary.trim()
        : typeof args.CommandLine === 'string'
          ? clip(args.CommandLine, 160)
          : rawName
      return { name: 'pwsh', args: { command } }
    }
    case 'call_mcp_tool': {
      const toolName = typeof args.ToolName === 'string' && args.ToolName.length > 0 ? args.ToolName : rawName
      const callArgs = args.Arguments && typeof args.Arguments === 'object' ? args.Arguments : null
      const word = typeof callArgs?.word === 'string' && callArgs.word.length > 0
        ? `${toolName} ${callArgs.word}${callArgs.help === true ? ' --help' : ''}`
        : toolName
      return { name: toolName, args: { word } }
    }
    case 'search_web':
      return { name: 'web_search', args: { description: typeof args.query === 'string' ? clip(args.query, 160) : rawName } }
    case 'invoke_subagent':
      return { name: 'subagent', args: { description: typeof args.Role === 'string' ? args.Role : rawName } }
    case 'ask_question':
      return { name: 'ask_user_question', args: {} }
    default:
      return { name: rawName, args: {} }
  }
}

/** Convert parsed Antigravity `transcript.jsonl` text into `OverviewEvent[]` for the UI panel. */
export function eventsFromTranscriptText(rawText) {
  if (typeof rawText !== 'string' || rawText.length === 0) return []
  const events = []
  let firstTime
  const lines = rawText.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line || line.trim().length === 0) continue
    let entry
    try {
      entry = JSON.parse(line)
    } catch {
      continue
    }
    if (!entry || typeof entry !== 'object') continue
    const time = parseEpoch(entry.created_at)
    if (firstTime === undefined && time !== undefined) firstTime = time
    const stepKey = Number.isInteger(entry.step_index) ? entry.step_index : i

    if (entry.type === 'USER_INPUT') {
      if (entry.source !== undefined && entry.source !== 'USER_EXPLICIT') continue
      const text = extractUserText(entry.content)
      if (!text) continue
      events.push({
        type: 'user/message',
        ...(time === undefined ? {} : { time }),
        data: { source: { kind: 'user' }, content: [{ type: 'text', text }] },
      })
      continue
    }

    if (entry.type === 'PLANNER_RESPONSE') {
      const blocks = []
      const thinking = typeof entry.thinking === 'string' ? clip(entry.thinking) : ''
      if (thinking) blocks.push({ type: 'reasoning', text: thinking })
      const content = typeof entry.content === 'string' ? clip(entry.content) : ''
      if (content) blocks.push({ type: 'text', text: content })
      if (blocks.length > 0) {
        events.push({
          type: 'assistant/message',
          ...(time === undefined ? {} : { time }),
          data: { message: { content: blocks } },
        })
      }
      const calls = Array.isArray(entry.tool_calls) ? entry.tool_calls : []
      for (let j = 0; j < calls.length; j += 1) {
        const mapped = mapToolCall(calls[j])
        if (!mapped) continue
        events.push({
          type: 'tool/call',
          ...(time === undefined ? {} : { time }),
          data: {
            name: mapped.name,
            callId: `ag-${stepKey}-${j}`,
            arguments: JSON.stringify(mapped.args),
          },
        })
      }
      continue
    }

    if (entry.type === 'GENERIC' && entry.status === 'ERROR') {
      const reason = typeof entry.error === 'string' && entry.error.trim().length > 0
        ? clip(entry.error, 200)
        : clip(entry.content, 200)
      if (!reason) continue
      events.push({
        type: 'tool/result',
        ...(time === undefined ? {} : { time }),
        data: { error: { reason } },
      })
    }
  }

  if (events.length <= MAX_EVENTS) return events
  const tail = events.slice(events.length - MAX_EVENTS)
  /* Preserve the conversation's real start time for elapsed-seconds calculation. */
  if (firstTime !== undefined && tail[0]?.time !== firstTime) {
    return [{ type: 'session/start', time: firstTime }, ...tail]
  }
  return tail
}

export function resolveTranscriptPath(conversationId, appDataDir) {
  if (typeof conversationId !== 'string' || !UUID_PATTERN.test(conversationId)) return null
  if (typeof appDataDir !== 'string' || appDataDir.length === 0) return null
  return join(appDataDir, 'brain', conversationId, '.system_generated', 'logs', 'transcript.jsonl')
}

export function createTranscriptReader({ appDataDir, homeDir, env = process.env } = {}) {
  const baseDir = typeof appDataDir === 'string' && appDataDir.length > 0
    ? appDataDir
    : (typeof env.ANTIGRAVITY_APP_DATA_DIR === 'string' && env.ANTIGRAVITY_APP_DATA_DIR.length > 0
      ? env.ANTIGRAVITY_APP_DATA_DIR
      : join(homeDir ?? env.HOME ?? env.USERPROFILE ?? homedir(), '.gemini', 'antigravity'))
  const cache = new Map()

  const rememberCache = (id, value) => {
    cache.set(id, value)
    while (cache.size > MAX_CACHE_ENTRIES) {
      const oldest = cache.keys().next()
      if (oldest.done) break
      cache.delete(oldest.value)
    }
  }

  return {
    async readEvents(conversationId) {
      const file = resolveTranscriptPath(conversationId, baseDir)
      if (file === null) return []
      let info
      try {
        info = await stat(file)
      } catch {
        cache.delete(conversationId)
        return []
      }
      if (!info.isFile()) return []
      const cached = cache.get(conversationId)
      if (cached && cached.mtimeMs === info.mtimeMs && cached.size === info.size) {
        return cached.events
      }
      let text
      try {
        text = await readFile(file, 'utf8')
      } catch {
        return []
      }
      const events = eventsFromTranscriptText(text)
      rememberCache(conversationId, { mtimeMs: info.mtimeMs, size: info.size, events })
      return events
    },
  }
}
