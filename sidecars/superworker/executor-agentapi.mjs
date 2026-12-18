import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { AGENTAPI_FAULT_PREFIX } from './sidecar-faults.mjs'

/**
 * The default executor: the `agentapi` CLI the Antigravity host puts on a sidecar's PATH or
 * under `~/.gemini/antigravity/bin/`.
 *
 * One executor, four verbs, every result an `{ ok, ... }` answer (never a throw):
 * - `create({ project, prompt, model })` -> `{ ok, sessionId, state }`
 * - `wake({ sessionId, prompt })`        -> `{ ok, state }`
 * - `status({ sessionId })`              -> `{ ok, state }` — `unknown` when the CLI has no word
 * - `stop({ sessionId })`                -> `{ ok, supported }` — no cancel RPC captured yet
 *   (roadmap B3), so stop reports honestly instead of pretending the session ended
 *
 * Tests inject their own executor through `SW_SIDECAR_EXECUTOR_SCRIPT`, which must export
 * `createExecutor(env)` with the same four verbs.
 */

const SPAWN_TIMEOUT_MS = 20_000
const UUID_EXACT_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const UUID_GLOBAL_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const LABELED_CONVERSATION_ID_PATTERN =
  /(?:"(?:conversationId|conversation_id|sessionId|session_id)"|conversation[_ ]?id|session[_ ]?id)\s*[:=]\s*"?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"?/i

/**
 * Extract the minted conversation UUID from `agentapi new-conversation` stdout without confusing it
 * with any UUID (such as a node UUID) echoed from the prompt.
 */
export function extractConversationId(stdout, prompt = '') {
  if (typeof stdout !== 'string' || stdout.length === 0) return null
  const trimmed = stdout.trim()
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed)
      const candidates = [
        parsed?.response?.conversationId,
        parsed?.response?.conversation_id,
        parsed?.response?.id,
        parsed?.response?.conversationMetadata?.metadata?.rootConversationId,
        parsed?.conversationId,
        parsed?.conversation_id,
        parsed?.id,
      ]
      for (const candidate of candidates) {
        if (typeof candidate === 'string' && UUID_EXACT_PATTERN.test(candidate)) {
          return candidate
        }
      }
    } catch {
      /* Not a single JSON object; fall through to labeled/positional matching. */
    }
  }
  const labeled = LABELED_CONVERSATION_ID_PATTERN.exec(stdout)
  if (labeled?.[1]) return labeled[1]

  const stdoutUuids = stdout.match(UUID_GLOBAL_PATTERN) ?? []
  if (stdoutUuids.length === 0) return null
  const promptUuids = new Set(
    (typeof prompt === 'string' ? (prompt.match(UUID_GLOBAL_PATTERN) ?? []) : []).map((id) => id.toLowerCase()),
  )
  for (const candidate of stdoutUuids) {
    if (!promptUuids.has(candidate.toLowerCase())) return candidate
  }
  return null
}

/**
 * Resolve the `agentapi` CLI path: an explicit override wins, then Antigravity's installed bin
 * directory (`~/.gemini/antigravity/bin/agentapi(.bat)`), else the bare binary name on `PATH`.
 */
export function resolveAgentApiBin(explicitPath, env = process.env) {
  if (typeof explicitPath === 'string' && explicitPath.length > 0) return explicitPath
  const home = env.HOME ?? env.USERPROFILE ?? homedir()
  const binName = process.platform === 'win32' ? 'agentapi.bat' : 'agentapi'
  const candidate = join(home, '.gemini', 'antigravity', 'bin', binName)
  return existsSync(candidate) ? candidate : binName
}

/**
 * One batch wrapper's target, read off its own text: the first live line's quoted executable, with
 * the fixed words it carries in front of `%*` — `undefined` when the text is not that shape.
 */
export function batchTargetOfText(text) {
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line.length === 0 || line.startsWith('@') || line.toLowerCase().startsWith('rem ')) continue
    const quoted = /^"([^"]+)"/.exec(line)
    if (quoted === null) continue
    const fixed = line.slice(quoted[0].length).trim().replace(/%\*$/, '').trim()
    return { file: quoted[1], fixedArgs: argvWordsOf(fixed) }
  }
  return undefined
}

/**
 * One command-line row split the way the line means it: runs inside double quotes keep their
 * spaces (the quotes come off), whitespace outside quotes separates words. The lightweight
 * character scan is what keeps a quoted path with spaces one argument instead of two.
 */
function argvWordsOf(text) {
  const words = []
  let word = ''
  let inQuotes = false
  let quoted = false
  const flush = () => {
    if (word.length > 0 || quoted) words.push(word)
    word = ''
    quoted = false
  }
  for (const ch of text) {
    if (ch === '"') {
      inQuotes = !inQuotes
      quoted = true
    } else if (!inQuotes && /\s/.test(ch)) {
      flush()
    } else {
      word += ch
    }
  }
  flush()
  return words
}

/**
 * Unwrap Windows `.bat`/`.cmd` wrappers cleanly (avoiding Node's `EINVAL` on direct batch spawn and
 * avoiding shell interpolation when the wrapper just forwards `%*` to a quoted executable).
 */
export function childRoadOf(command, args, platform = process.platform) {
  if (platform !== 'win32' || !/\.(bat|cmd)$/i.test(command)) return { file: command, argv: [...args] }
  let target
  try {
    target = batchTargetOfText(readFileSync(command, 'utf8'))
  } catch {
    target = undefined
  }
  if (target !== undefined) return { file: target.file, argv: [...target.fixedArgs, ...args] }
  return {
    file: process.env.comspec ?? 'cmd.exe',
    argv: ['/d', '/s', '/c', [command, ...args].map((arg) => `"${arg.replaceAll('"', '""')}"`).join(' ')],
  }
}

function runProcess(command, args, { cwd, env, timeoutMs } = {}) {
  return new Promise((resolvePromise) => {
    const road = childRoadOf(command, args)
    const child = spawn(road.file, road.argv, {
      windowsHide: true,
      ...(typeof cwd === 'string' && cwd.length > 0 ? { cwd } : {}),
      ...(env !== undefined ? { env } : {}),
    })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill()
    }, timeoutMs ?? SPAWN_TIMEOUT_MS)
    child.on('error', (error) => {
      clearTimeout(timer)
      resolvePromise({ ok: false, code: -1, stdout, stderr, error })
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (timedOut) resolvePromise({ ok: false, code: code ?? -1, stdout, stderr, error: new Error('timeout') })
      else resolvePromise({ ok: code === 0, code: code ?? -1, stdout, stderr, error: null })
    })
  })
}

function firstWords(result) {
  return result.error ? `: ${result.error.message}` : ''
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

/**
 * The one argv hazard a prompt can carry: a leading dash turns the prompt into a CLI flag on the
 * `agentapi` command line. The CLI documents the prompt only as a positional argument — its help
 * names no `--` separator and no stdin or file channel, and the machine probe could not get past
 * argument validation to test one (every verb answers `ANTIGRAVITY_LS_ADDRESS is not set` before
 * parsing) — so such a prompt is refused instead of handed to the command line to be misparsed.
 */
export function promptArgvHazardOf(promptText) {
  return typeof promptText === 'string' && promptText.startsWith('-')
    ? `${AGENTAPI_FAULT_PREFIX}prompt_unsafe_for_argv: the prompt begins with "-" and the CLI takes the prompt as a positional argument with no -- separator, so it would be parsed as a command-line flag; pass an instruction that does not start with a dash`
    : null
}

function folderKey(value) {
  let text = value.trim()
  if (text.toLowerCase().startsWith('file://')) text = text.slice('file://'.length)
  try {
    text = decodeURIComponent(text)
  } catch {
    /* Keep malformed percent escapes as written so plain paths still resolve. */
  }
  const driveForm = /^\/([A-Za-z]:\/)/.exec(text)
  if (driveForm !== null) text = text.slice(1)
  const resolved = resolve(text)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

function folderHolds(folder, root) {
  return root === folder || root.startsWith(folder + sep)
}

/**
 * Resolve the Antigravity project ID owning `workspaceRoot` from `~/.gemini/config/projects/*.json`
 * (deepest `gitFolder.folderUri` containing `workspaceRoot`). Returns `null` when no project matches.
 * The directory is read asynchronously — the control plane's event loop answers /health and Stop
 * callbacks while a session opens — and once per directory mtime: the claim list is cached in
 * process memory until the directory's mtime moves (a project file added or removed), so repeated
 * session creations do not rescan it.
 */
export async function resolveProjectIdForRoot(
  workspaceRoot,
  projectsDir = process.env.SW_AG_PROJECTS_DIR ?? join(homedir(), '.gemini', 'config', 'projects'),
) {
  if (typeof workspaceRoot !== 'string' || workspaceRoot.trim().length === 0) return null
  const rootKey = folderKey(workspaceRoot)
  const hit = (await projectClaimsOf(projectsDir)).find((entry) => folderHolds(entry.folder, rootKey))
  return hit?.projectId ?? null
}

/** The claim list cache: projectsDir → `{ mtimeMs, claimed }`, valid until the directory's mtime moves. */
const projectClaimsCache = new Map()

/** One projects directory's claims, deepest folder first — read once per directory mtime, not per session. */
async function projectClaimsOf(projectsDir) {
  let mtimeMs = null
  try {
    mtimeMs = (await stat(projectsDir)).mtimeMs
  } catch {
    /* no stamp: the scan below answers an unreadable directory with an empty claim list */
  }
  const cached = mtimeMs === null ? undefined : projectClaimsCache.get(projectsDir)
  if (cached !== undefined && cached.mtimeMs === mtimeMs) return cached.claimed
  let claimed
  try {
    claimed = await scanProjectClaims(projectsDir)
  } catch {
    return []
  }
  if (mtimeMs !== null) projectClaimsCache.set(projectsDir, { mtimeMs, claimed })
  return claimed
}

/** Read and sort one projects directory's claims: deepest `gitFolder.folderUri` first. */
async function scanProjectClaims(projectsDir) {
  const names = await readdir(projectsDir)
  const claimed = []
  for (const name of names) {
    if (!name.endsWith('.json')) continue
    let parsed
    try {
      parsed = JSON.parse(await readFile(join(projectsDir, name), 'utf8'))
    } catch {
      continue
    }
    const id = nonEmptyString(parsed?.id) ?? name.slice(0, -'.json'.length)
    const resources = parsed?.projectResources?.resources
    if (!Array.isArray(resources)) continue
    for (const resource of resources) {
      const folderUri = nonEmptyString(resource?.gitFolder?.folderUri)
      if (folderUri === null) continue
      const folder = folderKey(folderUri)
      if (folder.length > 0) claimed.push({ projectId: id, folder })
    }
  }
  claimed.sort((first, second) => second.folder.length - first.folder.length || first.projectId.localeCompare(second.projectId))
  return claimed
}

export function createAgentApiExecutor(options = {}) {
  const bin = resolveAgentApiBin(options.agentApiPath)
  const timeoutMs = options.timeoutMs ?? SPAWN_TIMEOUT_MS
  const projectsDir = options.projectsDir
  const promptOf = (value) => (typeof value === 'string' && value.length > 0 ? value : ' ')
  const resolveDefaultModel = () =>
    (typeof options.defaultModelOf === 'function' ? nonEmptyString(options.defaultModelOf()) : null)
    ?? nonEmptyString(options.defaultModel)
  return {
    name: 'agentapi',
    async create({ project, prompt, model }) {
      const args = ['new-conversation']
      const rawModel = nonEmptyString(model) ?? resolveDefaultModel()
      const slash = rawModel !== null ? rawModel.indexOf('/') : -1
      const effectiveModel = slash > 0 && slash < rawModel.length - 1 ? rawModel.slice(slash + 1) : rawModel
      if (effectiveModel !== null) args.push(`--model=${effectiveModel}`)
      const promptText = promptOf(prompt)
      const hazard = promptArgvHazardOf(promptText)
      if (hazard !== null) return { ok: false, error: hazard }
      args.push(promptText)
      const cwd = typeof project === 'string' && project.length > 0 ? project : undefined
      const projectId = cwd !== undefined ? await resolveProjectIdForRoot(cwd, projectsDir) : null
      const env = projectId !== null ? { ...process.env, ANTIGRAVITY_PROJECT_ID: projectId } : undefined
      const run = await runProcess(bin, args, { cwd, env, timeoutMs })
      if (!run.ok) return { ok: false, error: `agentapi_new_conversation_failed${firstWords(run)}` }
      const sessionId = extractConversationId(run.stdout, promptText)
      if (!sessionId) return { ok: false, error: 'agentapi_no_conversation_id_in_output' }
      return { ok: true, sessionId, state: 'running' }
    },
    async wake({ sessionId, prompt }) {
      const promptText = promptOf(prompt)
      const hazard = promptArgvHazardOf(promptText)
      if (hazard !== null) return { ok: false, error: hazard }
      const run = await runProcess(bin, ['send-message', sessionId, promptText], { timeoutMs })
      if (!run.ok) return { ok: false, error: `agentapi_send_message_failed${firstWords(run)}` }
      return { ok: true, state: 'running' }
    },
    async status() {
      // `agentapi` only exposes static `get-conversation-metadata` and no live run-state verb, so
      // `unknown` preserves the control plane's registry state.
      return { ok: true, state: 'unknown' }
    },
    async stop() {
      return { ok: false, error: 'stop_unsupported', supported: false }
    },
  }
}

export function createExecutor(env = process.env) {
  return createAgentApiExecutor({
    agentApiPath: env.SW_AGENTAPI_BIN,
    defaultModel: env.SW_AG_DEFAULT_MODEL,
    projectsDir: env.SW_AG_PROJECTS_DIR,
  })
}
