/**
 * The Antigravity face of the shared ledger reader. The one implementation lives in
 * `mcp/shared/ledger-reading.mjs` — host-independent, copied verbatim into codex-superworker and
 * runnable in any installation tree that carries the vendored core — and this module re-exports
 * it unchanged, so the gateway, the words face and every test keep their exact imports while both
 * hosts read from one copy.
 */
export { createRecordReader, instructionScopesAt } from '../../mcp/shared/ledger-reading.mjs'
