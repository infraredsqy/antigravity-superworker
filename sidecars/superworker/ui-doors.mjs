import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { nowSeconds } from './registry.mjs'

/**
 * The session-opening doors: the one-click node session and the standing consult entrances
 * (`/sw-route`, `/sw-conduct`, the migration consult, the unassigned-nodes consult).
 *
 * Every door rides the sidecar's own executor — the `agentapi` road the control plane already
 * drives — so a session opened from the panel is an ordinary Antigravity conversation on the named
 * workspace: no chat-window jump is invented, none exists to call. The node door goes through the
 * engine's own `conductor.dispatch` with the executor injected, so the prompt material, the
 * dispatch claim and the session note land exactly the way a DSH dispatch lands them; the consult
 * doors open a session whose first word is the skill invocation itself, with the engine's fixed
 * sentences imported rather than respelled. Sessions this process mints join the registry, where
 * the workspaces list and the wake road already read.
 */
async function engineAt(vendorRoot) {
  return import(pathToFileURL(join(vendorRoot, 'dist', 'index.mjs')).href)
}

/** The consult doors' first words: the two standing skill invocations, verbatim. */
const CONSULT_PROMPTS = {
  route: '/sw-route',
  conduct: '/sw-conduct',
}

export function createSessionDoors({ vendorRoot, executor, registry, homeDir, pluginsDir, prefsOf }) {
  const enginePromise = engineAt(vendorRoot)

  const disabledOf = async () => {
    const prefs = typeof prefsOf === 'function' ? await prefsOf() : null
    const list = prefs?.disabledPlugins
    return Array.isArray(list) ? list.filter((word) => typeof word === 'string' && word !== '') : []
  }

  const track = async (root, result, prompt) => {
    if (registry !== undefined) {
      registry.registerProject(root)
      const session = {
        id: result.sessionId,
        project: root,
        state: 'running',
        createdAt: nowSeconds(),
        updatedAt: nowSeconds(),
        ...(typeof prompt === 'string' && prompt.length > 0 ? { lastPrompt: prompt } : {}),
      }
      registry.putSession(session)
      await registry.saveProjects()
      await registry.saveSessions()
    }
    return result.sessionId
  }

  return {
    /**
     * Open, on this executor, the session that works one node of one line: the engine lands the
     * plan's launch prompt and the `started` claim, opens the session through the executor, and the
     * run note is written the way the host that opened the session writes it. A plan that is not a
     * dispatch is the engine's refusal, carried verbatim as the outcome's detail.
     */
    async openNode(root, { cycle, node, model }) {
      const engine = await enginePromise
      const disabled = await disabledOf()
      const handle = engine.open(root, {
        executor: {
          dispatch: async (request) => {
            if (request.dryRun === true) return {}
            const created = await executor.create({ project: root, prompt: request.prompt, model: request.model })
            if (!created.ok || typeof created.sessionId !== 'string') {
              throw new Error(created.error ?? 'executor_failed')
            }
            return { sessionId: created.sessionId, host: 'antigravity' }
          },
        },
        pluginsDir,
        ...(homeDir !== undefined ? { homeDir } : {}),
        ...(disabled.length > 0 ? { disabledPlugins: disabled } : {}),
      })
      let receipt
      try {
        receipt = await handle.conductor.dispatch({
          ...(typeof cycle === 'string' && cycle.length > 0 ? { cycle } : {}),
          ...(typeof node === 'string' && node.length > 0 ? { node } : {}),
          ...(typeof model === 'string' && model.length > 0 ? { model } : {}),
        })
      } catch (error) {
        return { ok: false, code: 'dispatch-refused', detail: error instanceof Error ? error.message : String(error) }
      }
      const sessionId = receipt.session?.sessionId
      if (typeof sessionId !== 'string' || sessionId.length === 0) {
        return { ok: false, code: 'open-failed', detail: 'the dispatch opened no session' }
      }
      try {
        await handle.sessions.note(receipt.node_id, 'run', sessionId)
      } catch {
        /* The note is the engine's own carry-forward; an open takes no verdict from it. */
      }
      const prompt = typeof receipt.prompt_text === 'string' ? receipt.prompt_text : undefined
      const id = await track(root, { sessionId }, prompt)
      return { ok: true, session: id }
    },

    /** The consult doors: one session whose first word is the entrance's own sentence. */
    async consult(root, kind) {
      const engine = await enginePromise
      const prompt = CONSULT_PROMPTS[kind] ?? (kind === 'migration' ? engine.CONSULT_PROMPT : kind === 'unassigned' ? engine.UNASSIGNED_PROMPT : undefined)
      if (typeof prompt !== 'string' || prompt.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'kind' }
      const result = await executor.create({ project: root, prompt })
      if (!result.ok || typeof result.sessionId !== 'string') {
        return { ok: false, code: 'open-failed', ...(result.error !== undefined ? { detail: String(result.error) } : {}) }
      }
      const id = await track(root, { sessionId: result.sessionId }, prompt)
      return { ok: true, session: id }
    },
  }
}
