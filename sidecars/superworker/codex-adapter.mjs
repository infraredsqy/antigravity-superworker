import { hostsProbe, supportsCodexSelection } from './hosts-probe.mjs'
import { loopbackRequest } from './loopback-request.mjs'
import { nonEmptyString } from './sidecar-util.mjs'

const refuse = (error, detail) => ({ ok: false, error, detail: `${error}: ${detail}` })

function isReceiptId(value, token) {
  return typeof value === 'string' && value.trim().length > 0 && !value.includes(token)
}

/** Hand one Core claim to the unique live Codex door. Only the receiving host can start the turn. */
export function createCodexAdapter({ homeDir, env = process.env } = {}) {
  return {
    async open({ cwd, cycle, node, prompt, model, effort }) {
      if (nonEmptyString(prompt) === null) return refuse('invalid_prompt', 'Expected a non-empty prompt.')
      const selectedModel = nonEmptyString(model)
      const selectedEffort = nonEmptyString(effort)
      if (selectedEffort !== null && selectedModel === null) {
        return refuse('codex-selection-invalid', 'An effort requires an explicit model.')
      }
      const doors = await hostsProbe.discover(homeDir, env, { codexOnly: true })
      if (!doors.length) return refuse('codex-offline', 'No verified Codex door answered /health.')
      if (doors.length > 1) return refuse('codex-ambiguous', 'Multiple live Codex doors. Select a single shared server.')
      const [door] = doors
      if (!door.capability.capabilities.includes('auto-start')) {
        return refuse('codex-auto-start-required', 'Update the shared Codex desktop to a version that starts the first turn.')
      }
      if (selectedModel === null) {
        if (door.capability.requireExplicitModel === true) {
          return refuse('model_required', 'This Codex door requires an explicit model.')
        }
      } else {
        const catalog = await hostsProbe.fetchModels(door)
        if (catalog.supported && catalog.complete && !supportsCodexSelection(catalog, selectedModel, selectedEffort ?? undefined)) {
          return refuse('codex-selection-invalid', 'Check the live model and effort with hosts --models codex.')
        }
      }

      try {
        const answer = await loopbackRequest(
          { hostname: door.address, port: door.capability.port, path: '/open' },
          {
            method: 'POST',
            timeoutMs: 60_000,
            headers: { authorization: `Bearer ${door.token}`, 'content-type': 'application/json' },
            body: JSON.stringify({
              cwd,
              cycle,
              node,
              prompt,
              ...(selectedModel === null ? {} : { model: selectedModel }),
              ...(selectedEffort === null ? {} : { effort: selectedEffort }),
              startTurn: true,
            }),
          },
        )
        const body = JSON.parse(answer.text)
        if (answer.status >= 400 && answer.status < 500 && body?.ok === false && typeof body.code === 'string' && body.code !== 'outcome_unknown') {
          return refuse(body.code, 'Codex refused the handoff.')
        }
        if (answer.status === 200 && body?.ok === false && typeof body.code === 'string' && body.code !== 'outcome_unknown') {
          return refuse(body.code, 'Codex refused the handoff.')
        }
        if (answer.status !== 200 || body?.ok !== true || !isReceiptId(body.sessionId, door.token)) {
          return refuse('open-failed', 'Codex /open returned an invalid receipt.')
        }
        return { ok: true, sessionId: body.sessionId }
      } catch {
        return refuse('open-failed', 'Codex /open could not complete.')
      }
    },
  }
}
