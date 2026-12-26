import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createHostsProbe, createPreflightHostProbe, memoizeHostsProbe } from '../sidecars/superworker/hosts-probe.mjs'

/**
 * The `cycle preflight` host adapter's own pins, judged on a fake probe (no network): an online
 * target answers a reachable check — never `host-probe-unavailable`; an unreachable one blocks
 * with a repair named; a host demanding an explicit model warns when no route is stated; the
 * `/models` catalog is spent only when routes were stated, and an unverifiable catalog never
 * turns into a false "verified".
 */

const DSH_ENTRY = {
  capability: { host: 'dsh', pid: 4321, port: 7890, modelFormat: null, defaultModel: null, capabilities: [], requireExplicitModel: null },
  token: 'catalog-test-token-0123456789',
  address: '127.0.0.1',
  startedAt: '',
}

/** A fake probe: the discovered doors and the catalog reading come from the case. */
function fakeProbeOf({ discovered = [DSH_ENTRY], models = null, discoverThrows = false, requested = [] } = {}) {
  return {
    async discover() {
      if (discoverThrows) throw new Error('discovery exploded')
      requested.push('discover')
      return discovered
    },
    async fetchModels() {
      requested.push('models')
      if (models === null) throw new Error('no catalog case')
      return models
    },
  }
}

const CATALOG = { supported: true, complete: true, models: [{ id: 'm1', label: 'M1' }, { id: 'm2', label: 'M2' }] }

test('an online target host answers one reachable ok check and never host-probe-unavailable', async () => {
  const requested = []
  const preflightHost = createPreflightHostProbe({ probe: fakeProbeOf({ requested }) })
  const checks = await preflightHost({ host: 'dsh', workspaceRoot: 'C:\\w', models: [], nodeIds: ['n1'] })
  assert.equal(requested.filter((r) => r === 'models').length, 0, 'no routes stated: no /models round trip')
  assert.ok(checks.some((c) => c.check === 'host-reachable' && c.severity === 'ok'))
  assert.ok(checks.every((c) => c.check !== 'host-probe-unavailable'))
  assert.ok(checks.every((c) => c.severity !== 'block'))
})

test('an unreachable target host blocks with a remediation named', async () => {
  const preflightHost = createPreflightHostProbe({ probe: fakeProbeOf({ discovered: [] }) })
  const checks = await preflightHost({ host: 'dsh', workspaceRoot: 'C:\\w', models: [], nodeIds: ['n1'] })
  assert.equal(checks.length, 1)
  assert.equal(checks[0].severity, 'block')
  assert.ok(checks[0].remediation, 'the block names the repair')
  assert.match(checks[0].summary, /dsh/)
})

test('a host requiring an explicit model warns when the group states no route', async () => {
  const entry = { ...DSH_ENTRY, capability: { ...DSH_ENTRY.capability, requireExplicitModel: true } }
  const preflightHost = createPreflightHostProbe({ probe: fakeProbeOf({ discovered: [entry] }) })
  const checks = await preflightHost({ host: 'dsh', workspaceRoot: 'C:\\w', models: [], nodeIds: ['n1'] })
  const warn = checks.find((c) => c.check === 'explicit-model-missing')
  assert.ok(warn, 'the missing explicit model is called out')
  assert.equal(warn.severity, 'warn')
  assert.ok(warn.remediation)
  assert.ok(checks.every((c) => c.severity !== 'block'), 'a reminder is not a refusal')
})

test('a host requiring an explicit model stays quiet when a route is stated, and the catalog judges it', async () => {
  const entry = { ...DSH_ENTRY, capability: { ...DSH_ENTRY.capability, requireExplicitModel: true } }
  const requested = []
  const preflightHost = createPreflightHostProbe({ probe: fakeProbeOf({ discovered: [entry], models: CATALOG, requested }) })
  const quiet = await preflightHost({ host: 'dsh', workspaceRoot: 'C:\\w', models: ['m1'], nodeIds: ['n1'] })
  assert.equal(quiet.some((c) => c.check === 'explicit-model-missing'), false, 'a stated route is no missing model')

  const ok = quiet.filter((c) => c.check === 'model-catalog')
  assert.equal(ok.length, 1)
  assert.equal(ok[0].severity, 'ok', 'a served model passes the catalog check')
  assert.ok(requested.filter((r) => r === 'models').length >= 1, 'the catalog was consulted once routes were stated')
})

test('a route the catalog does not serve warns; a provider-prefixed route still matches its model id', async () => {
  const requested = []
  const preflightHost = createPreflightHostProbe({ probe: fakeProbeOf({ models: CATALOG, requested }) })
  const prefixed = await preflightHost({ host: 'dsh', workspaceRoot: 'C:\\w', models: ['provider/m2'], nodeIds: ['n1'] })
  assert.equal(prefixed.some((c) => c.check === 'model-catalog' && c.severity === 'warn'), false, 'provider/m2 names m2')

  const unknown = await preflightHost({ host: 'dsh', workspaceRoot: 'C:\\w', models: ['m1', 'ghost'], nodeIds: ['n1'] })
  const warn = unknown.find((c) => c.check === 'model-catalog')
  assert.equal(warn.severity, 'warn')
  assert.match(warn.summary, /ghost/)
  assert.ok(warn.remediation)
  assert.ok(unknown.every((c) => c.severity !== 'block'))
})

test('no complete catalog never masquerades as verified', async () => {
  const incomplete = await createPreflightHostProbe({ probe: fakeProbeOf({ models: { ...CATALOG, complete: false } }) })({
    host: 'dsh', workspaceRoot: 'C:\\w', models: ['m1'], nodeIds: ['n1'],
  })
  const unsupported = await createPreflightHostProbe({ probe: fakeProbeOf({ models: { ...CATALOG, supported: false, complete: false } }) })({
    host: 'dsh', workspaceRoot: 'C:\\w', models: ['m1'], nodeIds: ['n1'],
  })
  for (const checks of [incomplete, unsupported]) {
    const warn = checks.find((c) => c.check === 'model-catalog')
    assert.equal(warn.severity, 'warn', 'an unverifiable route is said aloud, not waved through')
    assert.match(warn.summary, /could not be verified/)
    assert.ok(checks.every((c) => c.severity !== 'block'))
  }
})

test('the placeholder default host stays static and spends no probe', async () => {
  const requested = []
  const preflightHost = createPreflightHostProbe({ probe: fakeProbeOf({ requested }) })
  const checks = await preflightHost({ host: 'default', workspaceRoot: 'C:\\w', models: [], nodeIds: ['n1'] })
  assert.deepEqual(requested, [], 'nothing was discovered for the placeholder host')
  assert.equal(checks[0].severity, 'ok')
})

test('a discovery failure resolves as a warn the engine can report, never a throw', async () => {
  const preflightHost = createPreflightHostProbe({ probe: fakeProbeOf({ discoverThrows: true }) })
  const checks = await preflightHost({ host: 'dsh', workspaceRoot: 'C:\\w', models: [], nodeIds: ['n1'] })
  assert.equal(checks.length, 1)
  assert.equal(checks[0].severity, 'warn')
  assert.match(checks[0].summary, /discovery exploded/)
})

test('memoizeHostsProbe shares one discover and one fetchModels per target within a call', async () => {
  const requested = []
  const memoized = memoizeHostsProbe(fakeProbeOf({ models: CATALOG, requested }))
  const [first, second] = await Promise.all([memoized.discover('/h'), memoized.discover('/h')])
  assert.deepEqual(first, second)
  const [m1, m2] = await Promise.all([memoized.fetchModels(DSH_ENTRY), memoized.fetchModels(DSH_ENTRY)])
  assert.deepEqual(m1, m2)
  assert.deepEqual(requested, ['discover', 'models'])
})

test('hostsProbe preserves effort metadata on /models and degraded label/defaultEffort from /health', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-probe-efforts-'))
  let serveModels = true
  const server = http.createServer((req, res) => {
    if (req.url === '/models') {
      if (!serveModels) {
        res.writeHead(404, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ok: false }))
        return
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({
        ok: true,
        host: 'dsh',
        defaultModel: { id: 'p/m1', label: 'Model One', efforts: ['low', 'high'], defaultEffort: 'high' },
        models: [{ id: 'p/m1', label: 'Model One', group: 'P', efforts: ['low', 'high'], defaultEffort: 'high' }],
        complete: true,
      }))
      return
    }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({
      ok: true,
      pid: process.pid,
      host: 'dsh',
      defaultModel: { id: 'p/m1', label: 'Model One' },
      defaultEffort: 'medium',
    }))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const doorFile = join(root, 'dsh-door.json')
  const saved = {
    SW_DSH_DOOR_FILE: process.env.SW_DSH_DOOR_FILE,
    SW_DSH_DOORS_DIR: process.env.SW_DSH_DOORS_DIR,
    SW_DOORS_DIR: process.env.SW_DOORS_DIR,
    SW_SIDECAR_DISCOVERY_FILE: process.env.SW_SIDECAR_DISCOVERY_FILE,
  }
  try {
    await writeFile(doorFile, JSON.stringify({
      kind: 'superworker-dsh-door',
      protocolVersion: '1',
      pid: process.pid,
      address: '127.0.0.1',
      port: server.address().port,
      token: 'efforts-door-token-0123456789',
      startedAt: '2026-01-01T00:00:00Z',
    }), 'utf8')
    process.env.SW_DSH_DOOR_FILE = doorFile
    process.env.SW_DSH_DOORS_DIR = join(root, 'none')
    delete process.env.SW_DOORS_DIR
    delete process.env.SW_SIDECAR_DISCOVERY_FILE

    const probe = createHostsProbe()
    const [target] = await probe.discover(join(root, 'home'))
    assert.ok(target)
    const full = await probe.fetchModels(target)
    assert.equal(full.supported, true)
    assert.deepEqual(full.defaultModel, { id: 'p/m1', label: 'Model One', efforts: ['low', 'high'], defaultEffort: 'high' })
    assert.deepEqual(full.models, [{ id: 'p/m1', label: 'Model One', group: 'P', efforts: ['low', 'high'], defaultEffort: 'high' }])

    serveModels = false
    const degraded = await probe.fetchModels(target)
    assert.equal(degraded.supported, false)
    assert.deepEqual(degraded.defaultModel, { id: 'p/m1', label: 'Model One', defaultEffort: 'medium' })
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
    server.close()
    server.closeAllConnections()
    await rm(root, { recursive: true, force: true })
  }
})

test('local drivingHost skips explicit-model block while cross-host target still blocks', async () => {
  const agEntry = { ...DSH_ENTRY, capability: { ...DSH_ENTRY.capability, host: 'antigravity', requireExplicitModel: true } }
  const codexEntry = { ...DSH_ENTRY, capability: { ...DSH_ENTRY.capability, host: 'codex', capabilities: ['auto-start'], requireExplicitModel: true } }
  const preflightHost = createPreflightHostProbe({
    probe: fakeProbeOf({ discovered: [agEntry, codexEntry] }),
    drivingHost: 'antigravity',
  })
  const local = await preflightHost({ host: 'antigravity', workspaceRoot: 'C:\\w', models: [], nodeIds: ['n1'], unselected: ['n1'] })
  assert.equal(local.some((c) => c.check === 'model-unselected' || c.check === 'explicit-model-missing'), false)
  assert.ok(local.every((c) => c.severity !== 'block'))
  const remote = await preflightHost({ host: 'codex', workspaceRoot: 'C:\\w', models: [], nodeIds: ['n2'], unselected: ['n2'] })
  assert.equal(remote.some((c) => c.check === 'model-unselected' && c.severity === 'block'), true)
})
