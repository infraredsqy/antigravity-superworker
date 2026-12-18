import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { open } from '../sidecars/superworker/vendor/superworker-core/dist/index.mjs'
import { createConductor } from '../sidecars/superworker/conductor.mjs'
import { SidecarRegistry } from '../sidecars/superworker/registry.mjs'
import { createRecordReader } from '../sidecars/superworker/ui-reading.mjs'

const VENDOR_ROOT = join(import.meta.dirname, '..', 'sidecars', 'superworker', 'vendor', 'superworker-core')

test('conductor persists recovery-spent fault and ui-reading surfaces it + moves version', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-relay-fault-'))
  const dataDir = await mkdtemp(join(tmpdir(), 'ag-relay-data-'))
  let conductor = null
  try {
    const sw = open(root, { homeDir: dataDir })
    await sw.ledger.init()
    const added = await sw.ledger.dag.add({ title: 'Recoverable node', description: 'Check recovery-spent fault' })
    await sw.ledger.cycles.start({ id: 'c1', title: 'Cycle 1', nodes: [added.id] })

    const registry = new SidecarRegistry(dataDir)
    await registry.load()

    let sessionsOpened = 0
    conductor = await createConductor({
      vendorRoot: VENDOR_ROOT,
      dataDir,
      registry,
      homeDir: dataDir,
      retryLimit: 1,
      backoffMs: 0,
      delay: async () => {},
      executor: {
        async create() {
          sessionsOpened += 1
          return { ok: true, sessionId: `sess-${sessionsOpened}`, state: 'running' }
        },
        async wake() {
          return { ok: true, state: 'running' }
        },
        async status() {
          return { ok: true, state: 'unknown' }
        },
        async stop() {
          return { ok: true, supported: true, state: 'stopped' }
        },
      },
    })

    const adv = await conductor.advance({ root, cycle: 'c1', host: 'antigravity' })
    assert.equal(adv.ok, true)
    assert.equal(adv.sessions.length, 1)

    const reader = createRecordReader({ vendorRoot: VENDOR_ROOT })
    const vBefore = await reader.version(root)

    // First ERROR triggers retry (attempt 1 of 1)
    const firstStop = await conductor.stopNotice({
      sessionId: 'sess-1',
      fullyIdle: true,
      terminationReason: 'ERROR',
      error: 'transient failure 1',
    })
    assert.equal(firstStop.reason, 'retry')

    // Second ERROR exhausts retryLimit and persists recovery-spent
    const secondStop = await conductor.stopNotice({
      sessionId: 'sess-1',
      fullyIdle: true,
      terminationReason: 'ERROR',
      error: 'transient failure 2',
    })
    assert.equal(secondStop.reason, 'recovery-spent')

    const vAfter = await reader.version(root)
    assert.notEqual(vAfter, vBefore)

    const sessions = await reader.sessions(root)
    const rawFault = sessions.relayFaults[`${added.id}.json`]
    assert.ok(rawFault, 'relayFaults should contain the node fault file')
    const parsed = JSON.parse(rawFault)
    assert.equal(parsed.code, 'recovery-spent')
    assert.equal(parsed.source, 'recovery')
    assert.equal(parsed.detail, 'transient failure 2')
  } finally {
    if (conductor) await conductor.dispose()
    await rm(root, { recursive: true, force: true })
    await rm(dataDir, { recursive: true, force: true })
  }
})
