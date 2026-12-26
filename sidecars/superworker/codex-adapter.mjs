import { hostsProbe, supportsCodexSelection } from './hosts-probe.mjs'
import { loopbackRequest } from './loopback-request.mjs'
import { nonEmptyString } from './sidecar-util.mjs'

const refuse = (error, detail) => ({ ok: false, error, detail: `${error}: ${detail}` })
const unknown = () => refuse('outcome_unknown', 'Check the Codex chat and shared node before resuming. Do not resend.')

/** Hand one Core claim to the unique live Codex door. Only the receiving host can start the turn. */
export function createCodexAdapter({ homeDir, env = process.env } = {}) {
  return {
    async open({ cwd, cycle, node, prompt, model, effort }) {
      if (nonEmptyString(model) === null) return refuse('model_required', 'Codex requires an explicit model and effort.')
      if (nonEmptyString(effort) === null) return refuse('effort_required', 'Codex requires an explicit effort.')
      if (prompt !== `/sw-conduct ${node} [pipeline]\n`) return refuse('invalid_prompt', 'Expected a Core pipeline prompt.')
      const doors = await hostsProbe.discover(homeDir, env, { codexOnly: true })
      if (!doors.length) return refuse('codex-offline', 'No verified Codex door answered /health.')
      if (doors.length > 1) return refuse('codex-ambiguous', 'Multiple live Codex doors. Select a single shared server.')
      const [door] = doors
      const catalog = await hostsProbe.fetchModels(door)
      if (!supportsCodexSelection(catalog, model, effort)) {
        return refuse('codex-selection-invalid', 'Check the live model and effort with hosts --models codex.')
      }

      // Never echo response text, remote detail, headers or transport errors into the relay log.
      try {
        const answer = await loopbackRequest(
          { hostname: door.address, port: door.capability.port, path: '/open' },
          {
            method: 'POST',
            timeoutMs: 60_000,
            headers: { authorization: `Bearer ${door.token}`, 'content-type': 'application/json' },
            body: JSON.stringify({ cwd, cycle, node, prompt, model, effort }),
          },
        )
        const body = JSON.parse(answer.text)
        if (body?.protocolVersion !== '1' || (body.host !== undefined && body.host !== 'codex')) return unknown()
        if ([200, 401, 413].includes(answer.status) && body.ok === false &&
            typeof body.code === 'string' && /^[a-z][a-z_0-9-]{0,63}$/.test(body.code) &&
            !body.code.includes(door.token) && body.code !== 'outcome_unknown' && typeof body.detail === 'string') {
          return refuse(body.code, 'Codex refused the handoff.')
        }
        if (answer.status !== 200 || body.ok !== true || body.host !== 'codex' || body.pendingVisible !== true ||
            body.broadcastObserved !== true ||
            typeof body.sessionId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(body.sessionId) ||
            body.sessionId.includes(door.token)) return unknown()
        return { ok: true, sessionId: body.sessionId, pendingVisible: true }
      } catch {
        return unknown()
      }
    },
  }
}
