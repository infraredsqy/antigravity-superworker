import { spawn } from 'node:child_process'

/**
 * The default executor: the `agentapi` CLI the Antigravity host puts on a sidecar's PATH.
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
const CONVERSATION_ID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

function runProcess(command, args, timeoutMs) {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, { windowsHide: true })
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
    }, timeoutMs)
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

export function createAgentApiExecutor(options = {}) {
  const bin = options.agentApiPath ?? 'agentapi'
  const timeoutMs = options.timeoutMs ?? SPAWN_TIMEOUT_MS
  const promptOf = (value) => (typeof value === 'string' && value.length > 0 ? value : ' ')
  return {
    name: 'agentapi',
    async create({ prompt, model }) {
      const args = ['new-conversation']
      if (typeof model === 'string' && model.length > 0) args.push('--model', model)
      args.push(promptOf(prompt))
      const run = await runProcess(bin, args, timeoutMs)
      if (!run.ok) return { ok: false, error: `agentapi_new_conversation_failed${firstWords(run)}` }
      const match = CONVERSATION_ID_PATTERN.exec(run.stdout)
      if (!match) return { ok: false, error: 'agentapi_no_conversation_id_in_output' }
      return { ok: true, sessionId: match[0], state: 'idle' }
    },
    async wake({ sessionId, prompt }) {
      const run = await runProcess(bin, ['send-message', sessionId, promptOf(prompt)], timeoutMs)
      if (!run.ok) return { ok: false, error: `agentapi_send_message_failed${firstWords(run)}` }
      return { ok: true, state: 'running' }
    },
    async status() {
      // The CLI exposes no status word yet; the control plane's own registry state answers.
      return { ok: true, state: 'unknown' }
    },
    async stop() {
      return { ok: false, error: 'stop_unsupported', supported: false }
    },
  }
}

export function createExecutor(env = process.env) {
  return createAgentApiExecutor({ agentApiPath: env.SW_AGENTAPI_BIN })
}
