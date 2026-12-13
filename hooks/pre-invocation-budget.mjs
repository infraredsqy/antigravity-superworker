import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BUDGET_SEGMENTS = ['.superworker', 'meta', 'budget.json']
const STOP_CALLBACK_SEGMENTS = ['.superworker', 'meta', 'stop-callback.json']
const EXPECTED_KIND = 'superworker-invocation-budget'

/**
 * Read and validate `<root>/.superworker/meta/budget.json`.
 * Returns `null` when missing, unreadable, or malformed so the hook fails open.
 */
export async function readBudgetConfig(root) {
  if (typeof root !== 'string' || root.trim().length === 0) return null
  const file = join(root, ...BUDGET_SEGMENTS)
  let raw
  try {
    raw = await readFile(file, 'utf8')
  } catch {
    return null
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null
  const { kind, maxInvocations, sessions, enforceAll } = parsed
  if (kind !== EXPECTED_KIND) return null
  if (typeof maxInvocations !== 'number' || !Number.isInteger(maxInvocations) || maxInvocations <= 0) return null
  const sessionList = Array.isArray(sessions)
    ? sessions.filter((id) => typeof id === 'string' && id.trim().length > 0)
    : null
  return {
    kind,
    maxInvocations,
    sessions: sessionList,
    enforceAll: enforceAll === true,
  }
}

async function hasStopCallback(root) {
  try {
    await readFile(join(root, ...STOP_CALLBACK_SEGMENTS), 'utf8')
    return true
  } catch {
    return false
  }
}

/** Collect unique candidate workspace roots from `workspacePaths` and `cwd`. */
function candidateRoots(payload) {
  const seen = new Set()
  const roots = []
  const add = (value) => {
    if (typeof value !== 'string' || value.trim().length === 0) return
    const key = process.platform === 'win32' ? resolve(value).toLowerCase() : resolve(value)
    if (seen.has(key)) return
    seen.add(key)
    roots.push(value)
  }
  if (Array.isArray(payload?.workspacePaths)) {
    for (const p of payload.workspacePaths) add(p)
  }
  add(payload?.cwd)
  return roots
}

/**
 * Handle one Antigravity `PreInvocation` hook payload.
 * Fails open (`{}`) for all normal/unregistered chats or when `invocationNum < maxInvocations`.
 * When `invocationNum >= maxInvocations` for a scoped superworker session, returns
 * `terminationBehavior: "terminate"` with `injectSteps` (causing `TERMINAL_CUSTOM_HOOK`).
 */
export async function handlePreInvocationPayload(payload) {
  if (!payload || typeof payload !== 'object') return {}
  const invocationNum = payload.invocationNum
  if (typeof invocationNum !== 'number' || !Number.isInteger(invocationNum) || invocationNum < 0) return {}

  const conversationId = typeof payload.conversationId === 'string' ? payload.conversationId.trim() : ''
  const roots = candidateRoots(payload)

  for (const root of roots) {
    const budget = await readBudgetConfig(root)
    if (!budget) continue

    if (budget.sessions !== null) {
      if (conversationId.length === 0 || !budget.sessions.includes(conversationId)) continue
    } else if (!budget.enforceAll && !(await hasStopCallback(root))) {
      continue
    }

    if (invocationNum >= budget.maxInvocations) {
      return {
        terminationBehavior: 'terminate',
        injectSteps: [
          {
            errorMessage: {
              userMessage: `Superworker invocation budget exceeded (${invocationNum}/${budget.maxInvocations}).`,
            },
          },
        ],
      }
    }
    return {}
  }

  return {}
}

async function readStdinText() {
  const chunks = []
  for await (const chunk of process.stdin) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function main() {
  let output = {}
  try {
    const raw = await readStdinText()
    const payload = raw.trim().length > 0 ? JSON.parse(raw) : null
    output = await handlePreInvocationPayload(payload)
  } catch {
    output = {}
  } finally {
    process.stdout.write(`${JSON.stringify(output)}\n`)
  }
}

const isCli =
  typeof process.argv[1] === 'string' &&
  resolve(process.argv[1]).toLowerCase() === resolve(fileURLToPath(import.meta.url)).toLowerCase()

if (isCli) {
  main().then(() => process.exit(0), () => process.exit(0))
}
