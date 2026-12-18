import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { open } from '../../sidecars/superworker/vendor/superworker-core/dist/index.mjs'

/**
 * The one project-workspace builder the UI-face tests share: a named directory under the case's
 * temporary root, the engine opened on it with its own machine home beside it, and the ledger
 * inited — the same `{ project, engine }` hand every frame / words / reading case starts from.
 */
export async function workspaceOf(root, name) {
  const project = join(root, name)
  await mkdir(project, { recursive: true })
  const engine = open(project, { homeDir: join(root, `${name}-home`) })
  await engine.ledger.init()
  return { project, engine }
}
