import assert from 'node:assert/strict'
import test from 'node:test'
import { createPreflightHostProbe } from '../sidecars/superworker/hosts-probe.mjs'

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
