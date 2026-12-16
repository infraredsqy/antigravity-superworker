import { existsSync, readdirSync, realpathSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { defaultAntigravityDeps, projectIdForRoot } from '../../dsh-superworker/src/host/antigravity-adapter.ts'
import { dispatchCell, installRelay } from '../../dsh-superworker/src/host/relay.ts'
import { installStopBridge } from '../../dsh-superworker/src/host/stop-bridge.ts'
import { fakeAgents } from '../../dsh-superworker/tests/helpers/agents-registry.mjs'
import { fakeContext } from '../../dsh-superworker/tests/helpers/host-context.mjs'
import { until } from '../../dsh-superworker/tests/helpers/wait.mjs'

async function waitForLong(check, what, timeoutMs = 120_000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (check()) return
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`did not arrive within ${timeoutMs}ms: ${what}`)
}

const SANDBOX_ROOT = process.env.SW_E2E_SANDBOX || join(homedir(), 'sw-e2e-sandbox')

function fsPort(root) {
  const absent = (path) => Object.assign(new Error(`absent: ${path}`), { code: 'workspace-file/not-found' })
  return {
    async list(scope, dir) {
      let entries
      try {
        entries = readdirSync(join(scope?.workspaceRoot ?? root, dir), { withFileTypes: true })
      } catch {
        throw absent(dir)
      }
      return {
        path: dir,
        entries: entries.map((entry) => ({
          name: entry.name,
          type: entry.isFile() ? 'file' : entry.isDirectory() ? 'directory' : 'other',
        })),
        truncated: false,
      }
    },
    async read(scope, path, range) {
      let text
      try {
        text = await readFile(join(scope?.workspaceRoot ?? root, path), 'utf8')
      } catch {
        throw absent(path)
      }
      return { path, text: text.split('\r\n').join('\n'), range, truncated: false }
    },
  }
}

async function main() {
  const realRoot = realpathSync(SANDBOX_ROOT)
  const deps = defaultAntigravityDeps()
  const mapped = await projectIdForRoot(deps, realRoot)
  if (!mapped.ok) {
    console.log(`[PREFLIGHT] ${mapped.code}: ${mapped.detail}`)
    console.log(`[ACTION] Open ${realRoot} once in Antigravity (and ensure antigravity-superworker plugin is loaded), then re-run: node scripts/live-e2e.mjs`)
    process.exit(0)
  }

  console.log(`[PREFLIGHT] Mapped ${realRoot} -> projectId=${mapped.projectId}`)
  const config = { dispatchHost: 'antigravity' }
  const entities = new Map()
  const agents = fakeAgents()
  const ctx = fakeContext({
    port: fsPort(realRoot),
    sessionCwd: realRoot,
    sandboxRoot: realRoot,
    config,
    bus: true,
    logger: true,
    services: {
      sessions: {},
      agents: agents.registry,
      workspaceRegistry: {
        create: async (path) => {
          let entity = entities.get(path)
          if (entity === undefined) {
            entity = { attachSession: async () => {} }
            entities.set(path, entity)
          }
          return entity
        },
      },
    },
  })

  const bridge = installStopBridge(ctx, config, { antigravityDeps: deps, pollIntervalMs: 10_000 })
  const relayOff = installRelay(ctx, config, bridge)

  try {
    await until(() => bridge.portOf() !== undefined, 'stop-bridge listener ready')
    console.log(`[BRIDGE] Listening on 127.0.0.1:${bridge.portOf()}`)
    const opened = await dispatchCell(ctx, 'e2e-caller', realRoot, 'e2e-smoke', 'n-1')
    console.log('[DISPATCH n-1]', JSON.stringify(opened))
    if (!opened.ok) process.exit(1)

    const n2Claim = join(realRoot, '.superworker', 'meta', 'launch', 'e2e-smoke', 'n-2', 'started')
    await waitForLong(() => existsSync(n2Claim), 'n-2 dispatched after AG Stop hook callback', 120_000)
    console.log('[E2E PASS] n-1 settled via AG Stop hook and n-2 was dispatched!')
  } finally {
    relayOff()
    bridge.dispose()
  }
}

main().catch((err) => {
  console.error('[E2E ERROR]', err)
  process.exit(1)
})
