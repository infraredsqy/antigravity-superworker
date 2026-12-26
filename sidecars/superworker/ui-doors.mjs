import { engineAt } from './ui-engine.mjs'
import { nowSeconds } from './registry.mjs'

/**
 * The session-opening doors: the one-click node session and the standing consult entrances
 * (`/sw-route`, `/sw-conduct`, the migration consult, the unassigned-nodes consult).
 *
 * Consultations start locally. Node dispatch goes through the same conductor as advance so
 * ownership, routing, session notes and visible confirmation agree across entry points.
 */
/** The consult doors' first words: the two standing skill invocations, verbatim. */
const CONSULT_PROMPTS = {
  route: '/sw-route',
  conduct: '/sw-conduct',
  init: '/sw-route',
}

export function createSessionDoors({ vendorRoot, executor, registry, conduct }) {
  const enginePromise = engineAt(vendorRoot)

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
    async openNode(root, { cycle, node, model, effort, host }) {
      if (conduct === undefined) return { ok: false, code: 'conduct_not_installed' }
      const receipt = await conduct.dispatchCell({ root, cycle, node, model, effort, host })
      if (!receipt.ok) return receipt
      if (!receipt.session) {
        return { ok: false, code: 'open-failed', detail: 'the dispatch opened no session' }
      }
      return receipt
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
