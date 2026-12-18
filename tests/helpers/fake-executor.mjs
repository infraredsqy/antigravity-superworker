/**
 * The one scripted stand-in for `agentapi` every sidecar test shares. The sessionId 口径 (a counted
 * `prefix-N` or one fixed word), the state a create answers, the status word and the stop behavior
 * are the knobs; every variant answers the same verb shapes the executor contract spells.
 * `fakeExecutor` is the in-process fake the conductor / ui-gateway tests hand straight to the
 * factories — it records the create and wake calls the assertions read. `fakeExecutorSource` is
 * the very same contract rendered as the module a sidecar child loads through
 * `SW_SIDECAR_EXECUTOR_SCRIPT`.
 */

const DEFAULTS = {
  sessionIdPrefix: 'fake',
  fixedSessionId: null,
  createState: 'running',
  statusState: 'unknown',
  stopSupported: true,
}

function stopAnswer(stopSupported) {
  return stopSupported
    ? { ok: true, supported: true, state: 'stopped' }
    : { ok: false, error: 'stop_unsupported', supported: false }
}

/** The in-process fake: records the create and wake calls, answers the pinned verb shapes. */
export function fakeExecutor(options = {}) {
  const { sessionIdPrefix, fixedSessionId, createState, statusState, stopSupported } = { ...DEFAULTS, ...options }
  const created = []
  const woken = []
  return {
    created,
    woken,
    name: 'fake',
    async create({ project, prompt, model } = {}) {
      created.push({ project, prompt, model })
      return { ok: true, sessionId: fixedSessionId ?? `${sessionIdPrefix}-${created.length}`, state: createState }
    },
    async wake({ sessionId, prompt } = {}) {
      woken.push({ sessionId, prompt })
      return { ok: true, state: 'running' }
    },
    async status() {
      return { ok: true, state: statusState }
    },
    async stop() {
      return stopAnswer(stopSupported)
    },
  }
}

/** The same contract as the module source a sidecar child loads through `SW_SIDECAR_EXECUTOR_SCRIPT`. */
export function fakeExecutorSource(options = {}) {
  const { sessionIdPrefix, fixedSessionId, createState, statusState, stopSupported } = { ...DEFAULTS, ...options }
  const idExpression = fixedSessionId != null ? JSON.stringify(fixedSessionId) : `'${sessionIdPrefix}-' + created`
  return `export function createExecutor() {
  let created = 0
  return {
    name: 'fake',
    async create() { created += 1; return { ok: true, sessionId: ${idExpression}, state: ${JSON.stringify(createState)} } },
    async wake() { return { ok: true, state: 'running' } },
    async status() { return { ok: true, state: ${JSON.stringify(statusState)} } },
    async stop() { return ${JSON.stringify(stopAnswer(stopSupported))} },
  }
}
`
}
