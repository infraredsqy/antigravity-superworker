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
const SUBAGENT_CREATED_RE = /Created the following subagent:\s*(\{[\s\S]*?\})/
const SUBAGENT_REPLY_RE = /\[Message\]\s+(?:timestamp=(\S+)\s+)?sender=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi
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
  let pendingSubagentCalls = []
  const knownSubagents = new Set()
  const waitingSubagents = new Set()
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

    if (entry.type === 'SYSTEM_MESSAGE' && typeof entry.content === 'string') {
      SUBAGENT_REPLY_RE.lastIndex = 0
      let match
      while ((match = SUBAGENT_REPLY_RE.exec(entry.content)) !== null) {
        waitingSubagents.delete(match[2])
      }
      continue
    }

    if (entry.type === 'PLANNER_RESPONSE') {
      pendingSubagentCalls = []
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
        const rawCall = calls[j]
        const rawName = typeof rawCall?.name === 'string' && rawCall.name.length > 0
          ? rawCall.name
          : typeof rawCall?.tool_name === 'string' && rawCall.tool_name.length > 0
            ? rawCall.tool_name
            : ''
        if (rawName === 'send_message') {
          const rawArgs = unwrapArgs(rawCall?.args ?? rawCall?.arguments)
          const recipient = typeof rawArgs.Recipient === 'string' ? rawArgs.Recipient.trim() : ''
          if (knownSubagents.has(recipient)) waitingSubagents.add(recipient)
        }
        const mapped = mapToolCall(rawCall)
        if (!mapped) continue
        const callId = `ag-${stepKey}-${j}`
        if (mapped.name === 'subagent') pendingSubagentCalls.push(callId)
        events.push({
          type: 'tool/call',
          ...(time === undefined ? {} : { time }),
          data: {
            name: mapped.name,
            callId,
            arguments: JSON.stringify(mapped.args),
          },
        })
      }
      if (entry.status === 'CANCELED' || entry.status === 'CANCELLED') {
        events.push({
          type: 'turn/end',
          ...(time === undefined ? {} : { time }),
          data: { reason: { kind: 'aborted', reason: { kind: 'user' } } },
        })
      } else if (entry.status === 'ERROR') {
        events.push({
          type: 'turn/end',
          ...(time === undefined ? {} : { time }),
          data: { reason: { kind: 'error' } },
        })
      } else if (entry.status === 'DONE' && calls.length === 0 && waitingSubagents.size === 0) {
        /* A DONE reply while a spawned subagent has not answered yet is a yield, not an early stop. */
        events.push({
          type: 'turn/end',
          ...(time === undefined ? {} : { time }),
          data: { reason: { kind: 'completed' } },
        })
      }
      continue
    }

    if (entry.type === 'GENERIC' && (entry.status === 'CANCELED' || entry.status === 'CANCELLED')) {
      events.push({
        type: 'turn/end',
        ...(time === undefined ? {} : { time }),
        data: { reason: { kind: 'aborted', reason: { kind: 'user' } } },
      })
      continue
    }

    if (entry.type === 'GENERIC' && typeof entry.content === 'string') {
      const subMatch = SUBAGENT_CREATED_RE.exec(entry.content)
      if (subMatch) {
        try {
          const parsed = JSON.parse(subMatch[1])
          const childId = typeof parsed?.conversationId === 'string' ? parsed.conversationId.trim() : ''
          if (UUID_PATTERN.test(childId)) {
            knownSubagents.add(childId)
            waitingSubagents.add(childId)
            const callId = pendingSubagentCalls.length > 0 ? pendingSubagentCalls.shift() : undefined
            /* Emit catalog + activation result so dispatchAnchorsOf links the seat line to the dispatch row. */
            events.push({
              type: 'subagent/catalog',
              ...(time === undefined ? {} : { time }),
              data: { childId, name: childId },
            })
            if (callId !== undefined) {
              events.push({
                type: 'tool/result',
                ...(time === undefined ? {} : { time }),
                data: {
                  message: {
                    toolCallId: callId,
                    content: [{ type: 'text', text: `started subagent ${childId}` }],
                  },
                },
              })
            }
          }
        } catch {
          /* ignore malformed subagent JSON block */
        }
      }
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

/**
 * Extract subagent conversations spawned from a parent `transcript.jsonl`, together with whether
 * the parent is still waiting for each child's reply (`SYSTEM_MESSAGE sender=<uuid>`).
 */
export function subagentsFromTranscriptText(rawText) {
  if (typeof rawText !== 'string' || rawText.length === 0) return []
  const byId = new Map()
  let pendingRoles = []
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
    const timeIso = typeof entry.created_at === 'string' && entry.created_at.length > 0 ? entry.created_at : undefined
    const timeMs = parseEpoch(timeIso)

    if (entry.type === 'PLANNER_RESPONSE') {
      pendingRoles = []
      const calls = Array.isArray(entry.tool_calls) ? entry.tool_calls : []
      for (const tc of calls) {
        const name = typeof tc?.name === 'string' ? tc.name : (typeof tc?.tool_name === 'string' ? tc.tool_name : '')
        const args = unwrapArgs(tc?.args ?? tc?.arguments)
        if (name === 'invoke_subagent') {
          const role = typeof args.Role === 'string' && args.Role.trim().length > 0
            ? args.Role.trim()
            : (typeof args.TypeName === 'string' && args.TypeName.trim().length > 0 ? args.TypeName.trim() : undefined)
          pendingRoles.push({ label: role, timeIso, timeMs })
        } else if (name === 'send_message') {
          const recipient = typeof args.Recipient === 'string' ? args.Recipient.trim() : ''
          if (UUID_PATTERN.test(recipient)) {
            const existing = byId.get(recipient)
            if (existing) {
              if (timeMs !== undefined) existing.lastDispatchMs = timeMs
              if (timeIso !== undefined) existing.updatedAt = timeIso
            }
          }
        }
      }
      continue
    }

    if (entry.type === 'GENERIC' && typeof entry.content === 'string') {
      const match = SUBAGENT_CREATED_RE.exec(entry.content)
      if (!match) continue
      let parsed
      try {
        parsed = JSON.parse(match[1])
      } catch {
        continue
      }
      const childId = typeof parsed?.conversationId === 'string' ? parsed.conversationId.trim() : ''
      if (!UUID_PATTERN.test(childId)) continue
      const pending = pendingRoles.length > 0 ? pendingRoles.shift() : undefined
      const startedAt = pending?.timeIso ?? timeIso
      const startedMs = pending?.timeMs ?? timeMs
      const prev = byId.get(childId)
      byId.set(childId, {
        id: childId,
        ...(pending?.label ?? prev?.label ? { label: pending?.label ?? prev?.label } : {}),
        ...(startedAt ?? prev?.startedAt ? { startedAt: prev?.startedAt ?? startedAt } : {}),
        updatedAt: timeIso ?? prev?.updatedAt ?? startedAt,
        lastDispatchMs: startedMs ?? timeMs ?? prev?.lastDispatchMs,
        lastReplyMs: prev?.lastReplyMs,
      })
      continue
    }

    if (entry.type === 'SYSTEM_MESSAGE' && typeof entry.content === 'string') {
      SUBAGENT_REPLY_RE.lastIndex = 0
      let match
      while ((match = SUBAGENT_REPLY_RE.exec(entry.content)) !== null) {
        const replyTs = match[1]
        const senderId = match[2]
        const existing = byId.get(senderId)
        if (!existing) continue
        const replyMs = parseEpoch(replyTs) ?? timeMs
        if (replyMs !== undefined && (existing.lastReplyMs === undefined || replyMs >= existing.lastReplyMs)) {
          existing.lastReplyMs = replyMs
        }
        if (replyTs !== undefined || timeIso !== undefined) {
          existing.updatedAt = replyTs ?? timeIso
        }
      }
    }
  }

  const out = []
  for (const record of byId.values()) {
    const waitingReply = record.lastReplyMs === undefined
      || (record.lastDispatchMs !== undefined && record.lastReplyMs < record.lastDispatchMs)
    out.push({
      id: record.id,
      ...(record.label ? { label: record.label } : {}),
      ...(record.startedAt ? { startedAt: record.startedAt } : {}),
      ...(record.updatedAt ? { updatedAt: record.updatedAt } : {}),
      waitingReply,
    })
  }
  return out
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

  async function loadParsed(conversationId) {
    const file = resolveTranscriptPath(conversationId, baseDir)
    if (file === null) return null
    let info
    try {
      info = await stat(file)
    } catch {
      cache.delete(conversationId)
      return null
    }
    if (!info.isFile()) return null
    const cached = cache.get(conversationId)
    if (cached && cached.mtimeMs === info.mtimeMs && cached.size === info.size) {
      return cached
    }
    let text
    try {
      text = await readFile(file, 'utf8')
    } catch {
      return null
    }
    const entry = {
      mtimeMs: info.mtimeMs,
      size: info.size,
      events: eventsFromTranscriptText(text),
      subagents: subagentsFromTranscriptText(text),
    }
    rememberCache(conversationId, entry)
    return entry
  }

  return {
    async readEvents(conversationId) {
      const entry = await loadParsed(conversationId)
      return entry ? entry.events : []
    },
    async readSubagents(conversationId) {
      const entry = await loadParsed(conversationId)
      return entry ? entry.subagents : []
    },
    async readTranscriptMtime(conversationId) {
      const file = resolveTranscriptPath(conversationId, baseDir)
      if (file === null) return undefined
      try {
        const info = await stat(file)
        return info.isFile() ? info.mtimeMs : undefined
      } catch {
        return undefined
      }
    },
  }
}
