import { createWordsFace as createLedgerWordsFace } from '../../mcp/shared/ledger-words.mjs'
import { disabledOf, engineAt, engineIoOf, engineOpenOptions } from './ui-engine.mjs'

export function createWordsFace({ vendorRoot, packageRoot, homeDir, prefsOf }) {
  return createLedgerWordsFace({
    vendorRoot,
    packageRoot,
    homeDir,
    disabled: disabledOf(prefsOf),
    engineAt,
    engineIoOf,
    engineOpenOptions,
  })
}
