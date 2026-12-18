/**
 * The sidecar fault word table: the one place that turns the structured refusal codes this
 * repository's dispatch roads actually produce into the relay fault codes the panel classifies by.
 *
 * Two producers exist, and the table is spelled from them and nothing else:
 * - `dsh-adapter.mjs` answers every refused call with `{ ok: false, code, detail }`. Its refusal
 *   words are `dsh-offline`, `dsh-unauthorized`, `dsh-config-invalid`, `dsh-refused`,
 *   `dsh-invalid-response` and `verb-refused`; the conductor's dispatch closure carries the code
 *   on the thrown error, so classification reads the code, never the detail sentence.
 * - `executor-agentapi.mjs` answers a failed verb with `{ ok: false, error }` whose words carry
 *   the {@link AGENTAPI_FAULT_PREFIX} prefix (`agentapi_new_conversation_failed`,
 *   `agentapi_send_message_failed`, `agentapi_no_conversation_id_in_output`). No panel word is
 *   host-level for the CLI road, so those words land on the default, like any unknown code.
 *
 * The targets are the stored fault codes the panel's own table knows — the vendored UI's
 * `RELAY_FAULT_WORDS` keys (a sync product of the sibling repo; this table keeps the same word
 * set and is the conductor-side half of that one mapping). Words the old classifier answered that
 * no producer in this repository spells (`no-hub`, `sidecar-unreachable`, `sidecar-auth`,
 * `project-not-mapped`, `approval-required`) are deliberately absent: a word with no producer is
 * a stale branch, not a mapping.
 */

/** The stored relay fault codes the panel's word table carries — this table's whole vocabulary. */
export const RELAY_FAULT_CODES = Object.freeze([
  'host-offline',
  'host-auth-failed',
  'host-workspace-unregistered',
  'host-approval-required',
  'recovery-spent',
  'dispatch-refused',
])

/** The dsh-adapter refusal words that mean the DSH door is unreachable — the panel's host-offline. */
export const HOST_OFFLINE_CODES = Object.freeze(['dsh-offline'])

/** The dsh-adapter refusal words that mean the DSH door refused admission — the panel's host-auth-failed. */
export const HOST_AUTH_CODES = Object.freeze(['dsh-unauthorized'])

/** The word-family prefix the agentapi executor puts on its own failures. */
export const AGENTAPI_FAULT_PREFIX = 'agentapi_'

/** The fault code every unmatched answer earns — the panel's own default relay fault. */
export const DEFAULT_FAULT_CODE = 'dispatch-refused'

/**
 * One fault's panel word, read off the structured code alone; the detail rides the fault record
 * as its explanation and classifies nothing. A code this table does not name — an executor
 * `agentapi_*` word, the adapter's remaining refusal words, an unknown future word — is the
 * default, never a guessed classification.
 */
export function classifyFaultCode(code) {
  if (typeof code === 'string') {
    if (HOST_OFFLINE_CODES.includes(code)) return 'host-offline'
    if (HOST_AUTH_CODES.includes(code)) return 'host-auth-failed'
  }
  return DEFAULT_FAULT_CODE
}

/** The engine's own word for a dispatch that names no model — spelled here once for every judge. */
export const MODEL_REQUIRED_WORD = 'model_required'

/**
 * Whether one failure names the engine's missing-model word — an Error carrying the word as its
 * code or anywhere in its message, a receipt failure entry carrying the word in its `error` text,
 * or a plain text. One predicate, every judge shares, so an upstream rewording is one change.
 */
export function isModelRequiredFailure(failure) {
  if (typeof failure === 'string') return failure.includes(MODEL_REQUIRED_WORD)
  if (failure === null || typeof failure !== 'object') return false
  if (failure.code === MODEL_REQUIRED_WORD) return true
  if (typeof failure.message === 'string' && failure.message.includes(MODEL_REQUIRED_WORD)) return true
  if (typeof failure.error === 'string' && failure.error.includes(MODEL_REQUIRED_WORD)) return true
  return false
}
