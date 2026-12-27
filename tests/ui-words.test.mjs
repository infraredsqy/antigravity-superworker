import assert from 'node:assert/strict'
import http from 'node:http'
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createWordsFace } from '../sidecars/superworker/ui-words.mjs'
import { engineAt } from '../sidecars/superworker/ui-engine.mjs'
import { createRecordReader } from '../sidecars/superworker/ui-reading.mjs'
import { workspaceOf } from './helpers/workspace.mjs'

/**
 * The record-write face, driven the way the panel drives it: every write composed here lands through
 * the engine's own words layer (the plugin's own locks and refusals), every settings read comes off
 * the engine's own chain — so the records a sidecar panel writes are byte-for-byte the records a
 * DSH panel writes. Every on-record check reads back through the record reader (`createRecordReader`)
 * — the same face the panel draws from — so nothing here opens `.superworker/` directly, for
 * reading or for writing.
 */

const VENDOR_ROOT = fileURLToPath(new URL('../sidecars/superworker/vendor/superworker-core', import.meta.url))

test('the copied words face works without the Antigravity sidecar', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-portable-words-'))
  try {
    const shared = join(root, 'mcp', 'shared')
    await mkdir(shared, { recursive: true })
    for (const name of ['ledger-reading.mjs', 'ledger-words.mjs']) {
      await copyFile(new URL(`../mcp/shared/${name}`, import.meta.url), join(shared, name))
    }
    const portable = await import(pathToFileURL(join(shared, 'ledger-words.mjs')).href)
    let disabled = ['test-audit']
    const words = portable.createWordsFace({
      vendorRoot: VENDOR_ROOT,
      homeDir: join(root, 'home'),
      disabled: async () => disabled,
    })

    assert.equal((await words.declaredKnobs()).test_audit, undefined)
    const refused = await words.setConfig('', 'global', undefined, 'test_seconds_limit', '42')
    assert.equal(refused.ok, false)
    disabled = []
    const written = await words.setConfig('', 'global', undefined, 'test_seconds_limit', '42')
    assert.equal(written.ok, true, written.detail)
    assert.equal((await words.readGlobalConfig('')).entries.test_seconds_limit.value, '42')
    const applied = await words.applyGlobalPreset('', 'code')
    assert.equal(applied.ok, true, applied.detail)
    assert.equal((await words.readGlobalConfig('')).presetMode, 'code')

    assert.equal((await words.setRosterEntry('codex', 'luna', 'portable route')).ok, true)
    assert.deepEqual((await words.readRoster()).entries, [{ host: 'codex', model: 'luna', note: 'portable route' }])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('plugin events read and dismiss the same workspace slots as Core', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-plugin-events-'))
  try {
    const { project } = await workspaceOf(root, 'events')
    const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
    const engine = await words.engine()
    await engine.recordPluginEvent(project, {
      kind: 'skipped', cycle: 'cycle-1', plugin: 'review', targetHost: 'dsh', node: 'node-1',
    })

    const events = await engine.readPluginEvents(project)
    assert.equal(events.length, 1)
    assert.deepEqual(await words.readPluginEvents(project), events)
    assert.deepEqual(await words.dismissPluginEvent(project, 'cycle-1', 'review'), { ok: true, text: '' })
    assert.deepEqual(await engine.readPluginEvents(project), [])
    assert.deepEqual(await words.dismissPluginEvent(project, 'cycle-1', 'review'), { ok: true, text: '' })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('instruction add/archive/revive/remove ride the words layer with the plugin judging the scope', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-instr-'))
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
  const reader = createRecordReader({ vendorRoot: VENDOR_ROOT })
  try {
    const { project } = await workspaceOf(root, 'notes')
    const said = await words.instructionAdd(project, { text: 'keep the record whole', scope: 'global' })
    assert.equal(said.ok, true, `the add lands: ${said.detail ?? ''}`)
    assert.ok(said.text.length > 0, 'the words layer says what landed')

    const refused = await words.instructionAdd(project, { text: 'no such scope', scope: 'never-declared' })
    assert.equal(refused.ok, false)
    assert.equal(refused.code, 'scope-unknown')
    const empty = await words.instructionAdd(project, { text: '   ', scope: 'global' })
    assert.equal(empty.ok, false)
    assert.equal(empty.code, 'empty-text')

    const instructionsOf = async () => (await reader.reading(project)).instructions
    const added = (await instructionsOf()).find((entry) => entry.text === 'keep the record whole')
    assert.ok(added, 'the sentence is on the record')
    assert.equal(added.scope, 'global')

    const archived = await words.instructionWrite(project, 'archive', added.id)
    assert.equal(archived.ok, true)
    const archivedEntry = (await instructionsOf()).find((entry) => entry.id === added.id)
    assert.equal(archivedEntry.state, 'withdrawn', 'the panel archive is the record resolve')

    const revived = await words.instructionWrite(project, 'revive', added.id)
    assert.equal(revived.ok, true)
    const revivedEntry = (await instructionsOf()).find((entry) => entry.id === added.id)
    assert.notEqual(revivedEntry.state, 'withdrawn')

    const removed = await words.instructionWrite(project, 'remove', added.id)
    assert.equal(removed.ok, true)
    assert.equal((await instructionsOf()).some((entry) => entry.id === added.id), false, 'the removal takes the sentence with it')

    const unknownVerb = await words.instructionWrite(project, 'explode', added.id)
    assert.equal(unknownVerb.ok, false)
    assert.equal(unknownVerb.code, 'arg-not-allowed')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('spark add/drop round-trip through the pool with its note and its refusals', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-spark-'))
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
  const reader = createRecordReader({ vendorRoot: VENDOR_ROOT })
  try {
    const { project } = await workspaceOf(root, 'pool')
    const noTitle = await words.sparkAdd(project, { title: '  ' })
    assert.equal(noTitle.ok, false)
    assert.equal(noTitle.code, 'arg-not-allowed')

    const said = await words.sparkAdd(project, { title: '--dash-opening idea', note: 'from the panel' })
    assert.equal(said.ok, true, `the park lands: ${said.detail ?? ''}`)

    const sparksOf = async () => (await reader.reading(project)).sparks
    const spark = Object.values(await sparksOf())[0]
    assert.equal(spark.title, '--dash-opening idea', 'a dash-opening title is still the positional argument')
    assert.equal(spark.note, 'from the panel')

    const dropped = await words.sparkDrop(project, spark.id)
    assert.equal(dropped.ok, true)
    assert.equal((await sparksOf())[spark.id].status, 'dropped')

    const unknown = await words.sparkDrop(project, 'no-such-id')
    assert.equal(unknown.ok, false)
    assert.equal(unknown.code, 'tool-refused', 'the pool refuses with its own words, carried as the words layer gives them')

    const second = await words.sparkAdd(project, { title: 'finished outside the pipeline' })
    assert.equal(second.ok, true)
    const secondSpark = Object.values(await sparksOf()).find((entry) => entry.title === 'finished outside the pipeline')
    const done = await words.sparkDone(project, secondSpark.id)
    assert.equal(done.ok, true)
    assert.equal((await sparksOf())[secondSpark.id].status, 'done')
    const unknownDone = await words.sparkDone(project, 'no-such-id')
    assert.equal(unknownDone.ok, false)
    assert.equal(unknownDone.code, 'tool-refused')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('settings read off the engine chain and write through the words layer, layer by layer', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-cfg-'))
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
  try {
    const { project, engine } = await workspaceOf(root, 'settings')

    const wide = await words.readConfig(project)
    assert.equal(wide.ok, true)
    assert.equal(wide.entries.code.layer, 'project', 'init lands the preset fields on the project layer')
    assert.equal(wide.entries.model.value, '-', 'unset model reports "-" so the UI draws the unset placeholder instead of "null"')
    assert.equal(wide.entries.host, undefined, 'host has no project layer')
    assert.ok(Array.isArray(wide.entries.code.layers) && wide.entries.code.layers.includes('global'), 'the declaration rides the entry')
    assert.ok(wide.preset, 'the preset standing rides the project door')

    const recordless = await words.readConfig(join(root, 'never-inited'))
    assert.equal(recordless.ok, false)
    assert.equal(recordless.refusal.code, 'tool-refused')

    const set = await words.setConfig(project, 'project', undefined, 'max_agents', '5')
    assert.equal(set.ok, true)
    const reread = await words.readConfig(project)
    assert.equal(reread.entries.max_agents.value, '5')
    assert.equal(reread.entries.max_agents.layer, 'project')
    const unset = await words.unsetConfig(project, 'project', undefined, 'max_agents')
    assert.equal(unset.ok, true)
    const afterUnset = await words.readConfig(project)
    assert.equal(afterUnset.entries.max_agents.layer, 'default', 'the factory default shows through again')

    // One line's own layer: the chain named at the line, its policies included.
    const node = await engine.ledger.dag.add({ title: 'line knob probe' })
    await engine.ledger.cycles.start({ id: 'demo', title: 'Demo', nodes: [node.id] })
    const lineSet = await words.setConfig(project, 'cycle', 'demo', 'parallel', '3')
    assert.equal(lineSet.ok, true, `the line policy lands: ${lineSet.detail ?? ''}`)
    const lineRead = await words.readLineConfig(project, 'demo')
    assert.equal(lineRead.ok, true)
    assert.equal(lineRead.entries.parallel.layer, 'cycle')
    assert.equal(lineRead.entries.host.value, '-', 'unset line host reports "-"')

    // Host-keyed model routes: layered per host, returned as an object with per-host sources, and unset per host.
    const setProjModel = await words.setConfig(project, 'project', undefined, 'model', JSON.stringify({ dsh: 'provider/m1', antigravity: 'hydrogen' }))
    assert.equal(setProjModel.ok, true)
    const setLineModel = await words.setConfig(project, 'cycle', 'demo', 'model', JSON.stringify({ antigravity: 'gemini' }))
    assert.equal(setLineModel.ok, true)
    const lineModelRead = await words.readLineConfig(project, 'demo')
    assert.deepEqual(lineModelRead.entries.model.value, { dsh: 'provider/m1', antigravity: 'gemini' })
    assert.deepEqual(lineModelRead.entries.model.sources, { dsh: 'project', antigravity: 'cycle' })
    const unsetLineAg = await words.unsetConfig(project, 'cycle', 'demo', 'model', 'antigravity')
    assert.equal(unsetLineAg.ok, true)
    const afterUnsetLineAg = await words.readLineConfig(project, 'demo')
    assert.deepEqual(afterUnsetLineAg.entries.model.value, { dsh: 'provider/m1', antigravity: 'hydrogen' })
    assert.deepEqual(afterUnsetLineAg.entries.model.sources, { dsh: 'project', antigravity: 'project' })
    const unknownLine = await words.readLineConfig(project, 'no-such-line')
    assert.equal(unknownLine.ok, false, "a line that is not on the record is the engine's refusal")

    // The machine layer: written beside no project at all, read with its own preset answer.
    const globalSet = await words.setConfig(project, 'global', undefined, 'starter_preset', 'code')
    assert.equal(globalSet.ok, true)
    const globalRead = await words.readGlobalConfig(project)
    assert.equal(globalRead.ok, true)
    assert.equal(globalRead.presetMode, 'code')
    const globalUnset = await words.unsetConfig(project, 'global', undefined, 'starter_preset')
    assert.equal(globalUnset.ok, true)
    const globalReset = await words.readGlobalConfig(project)
    assert.equal(globalReset.presetMode, 'general', 'the factory default answers again')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the three preset gates land whole or name what refused', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-preset-'))
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
  try {
    const { project } = await workspaceOf(root, 'presets')

    const unknownPreset = await words.applyGlobalPreset(project, 'no-such-preset')
    assert.equal(unknownPreset.ok, false)
    assert.equal(unknownPreset.code, 'arg-not-allowed')

    const applied = await words.applyGlobalPreset(project, 'general')
    assert.equal(applied.ok, true, `the preset lands: ${applied.detail ?? ''}`)
    const standing = await words.readGlobalConfig(project)
    assert.equal(standing.presetMode, 'general')

    const appliedCode = await words.applyGlobalPreset(project, 'code')
    assert.equal(appliedCode.ok, true)
    const codeStanding = await words.readGlobalConfig(project)
    assert.equal(codeStanding.presetMode, 'code')
    const machineLayer = codeStanding.entries.worktree_mode
    assert.ok(machineLayer === undefined || machineLayer.layer !== 'global', 'switching to code unsets the machine worktree_mode')

    const reset = await words.resetGlobalConfig(project)
    assert.equal(reset.ok, true)
    const resetStanding = await words.readGlobalConfig(project)
    assert.equal(resetStanding.presetMode, 'general', 'every machine override is back to factory')

    const backfilled = await words.backfillProjectPreset(project, 'general')
    assert.equal(backfilled.ok, true)
    const projectReading = await words.readConfig(project)
    assert.ok(projectReading.preset.projectPreset === 'general', 'the project states the preset whole again')

    const custom = await words.backfillProjectPreset(project, 'custom')
    assert.equal(custom.ok, true, "the machine's own effective fields land verbatim")
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the knob declaration table carries options, layers and the declaring plugin', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-knobs-'))
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
  try {
    const knobs = await words.declaredKnobs()
    assert.ok(knobs.worktree_mode, 'the built-in worktree knob is declared')
    assert.deepEqual(knobs.worktree_mode.options, ['off', 'fork', 'reuse'])
    const declared = Object.entries(knobs).filter(([, cell]) => cell.plugin !== undefined)
    assert.ok(declared.length > 0, 'plugin-declared knobs carry their folder')
    for (const [key, cell] of declared) {
      assert.ok(Array.isArray(cell.layers), `${key} names its layers`)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('knob owner attribution agrees with the engine merge: the first folder claims, a built-in shadows', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-knob-owners-'))
  try {
    // A vendor root of our own: the engine dist byte-for-byte, plus two fake plugins declaring the
    // same knob and one declaring a name a built-in already owns.
    await mkdir(join(root, 'dist'), { recursive: true })
    for (const name of ['index.mjs', 'merge-ledger.mjs']) {
      await copyFile(join(VENDOR_ROOT, 'dist', name), join(root, 'dist', name))
    }
    const pluginsDir = join(root, 'plugins')
    await mkdir(join(pluginsDir, 'alpha'), { recursive: true })
    await mkdir(join(pluginsDir, 'beta'), { recursive: true })
    await writeFile(join(pluginsDir, 'alpha', 'plugin.json'), JSON.stringify({
      name: 'alpha',
      knobs: {
        shared_probe: { kind: 'word', default: null, values: ['a', 'b'], summary: 'alpha claims it first' },
        worktree_mode: { kind: 'switch', default: 'off', summary: 'a declared name a built-in already owns' },
      },
    }), 'utf8')
    await writeFile(join(pluginsDir, 'beta', 'plugin.json'), JSON.stringify({
      name: 'beta',
      knobs: {
        shared_probe: { kind: 'word', default: null, values: ['x', 'y'], summary: 'beta arrives second' },
      },
    }), 'utf8')

    // The engine's own merge of the same folder set — the behavior the owner map must mirror.
    const engine = await engineAt(root)
    const scan = await engine.loadPlugins(pluginsDir, [])
    const specs = engine.knobSpecs(engine.declaredKnobSpecs(scan.folders))
    assert.deepEqual(specs.shared_probe.values, ['a', 'b'], 'the engine keeps the first folder on a name collision')
    assert.deepEqual(specs.worktree_mode.values, ['off', 'fork', 'reuse'], 'a built-in name keeps the built-in cell')

    const words = createWordsFace({ vendorRoot: root, homeDir: join(root, 'home') })
    const knobs = await words.declaredKnobs([])
    assert.equal(knobs.shared_probe.plugin, 'alpha', 'the owner is the folder the engine kept')
    assert.deepEqual(knobs.shared_probe.options, ['a', 'b'], 'the winning cell travels with its owner')
    assert.equal(knobs.worktree_mode.plugin, undefined, 'a shadowed declaration claims no owner')
    assert.deepEqual(knobs.worktree_mode.options, ['off', 'fork', 'reuse'], 'the built-in cell stays in force')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the scope vocabulary is one loader: the words face and the record reader read the same declaration', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-scopes-one-'))
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
  const reader = createRecordReader({ vendorRoot: VENDOR_ROOT })
  try {
    const { project } = await workspaceOf(root, 'scoped')
    const fromWords = await words.instructionScopes()
    const fromReader = await reader.declarations.instructionScopes()
    assert.equal(fromWords, fromReader, 'both faces consume the one cached reading of the plugin storage')
    assert.ok(fromWords !== null, 'the plugin declares a usable vocabulary')
    assert.ok(fromWords.valid.length > 0)
    const said = await words.instructionAdd(project, { text: 'one vocabulary both ends', scope: fromWords.valid[0] })
    assert.equal(said.ok, true, `the add door admits a scope of the shared set: ${said.detail ?? ''}`)
    const retired = fromWords.retired[0]
    const refused = await words.instructionAdd(project, { text: 'word', scope: retired })
    assert.equal(refused.code, 'scope-unknown', 'the retired word the reader filters out is no scope the add door admits')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("the disabled-plugin switch moves the engine's view without a restart", async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-disable-'))
  try {
    const { project } = await workspaceOf(root, 'disabled')
    let disabled = []
    const prefsOf = async () => ({ disabledPlugins: disabled })
    const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home'), prefsOf })
    const withPlugin = await words.declaredKnobs()
    const fileSplitKnobs = Object.entries(withPlugin).filter(([, cell]) => cell.plugin === 'file-split').map(([key]) => key)
    assert.ok(fileSplitKnobs.length > 0, 'file-split declares a knob here')
    disabled = ['file-split']
    const narrowed = await words.declaredKnobs()
    const fileSplitGone = fileSplitKnobs.every((key) => narrowed[key] === undefined)
    assert.equal(fileSplitGone, true, "the disabled plugin's knobs leave the table")
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('hosts and cycle preflight through the words face ride the one live door probe', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-preflight-'))
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
  const doorServer = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ ok: true, pid: process.pid, host: 'dsh' }))
  })
  await new Promise((resolve) => doorServer.listen(0, '127.0.0.1', resolve))
  const doorFile = join(root, 'dsh-door.json')

  const savedEnv = {
    SW_DOORS_DIR: process.env.SW_DOORS_DIR,
    SW_DSH_DOOR_FILE: process.env.SW_DSH_DOOR_FILE,
    SW_DSH_DOORS_DIR: process.env.SW_DSH_DOORS_DIR,
    SW_SIDECAR_DISCOVERY_FILE: process.env.SW_SIDECAR_DISCOVERY_FILE,
  }
  try {
    const { project, engine } = await workspaceOf(root, 'preflight')
    const node = await engine.ledger.dag.add({ title: 'dsh work' })
    await engine.config.set('host', 'dsh', { node: node.id })
    await engine.ledger.cycles.start({ id: 'c1', title: 'C1', nodes: [node.id] })

    await writeFile(doorFile, JSON.stringify({
      kind: 'superworker-dsh-door',
      protocolVersion: '1',
      pid: process.pid,
      address: '127.0.0.1',
      port: doorServer.address().port,
      token: 'words-face-door-token-0123456789',
      startedAt: '2026-01-01T00:00:00Z',
    }), 'utf8')
    /* Only the explicit door file exists: discovery is pinned, whatever this machine runs. */
    process.env.SW_DSH_DOOR_FILE = doorFile
    process.env.SW_DSH_DOORS_DIR = join(root, 'no-dsh-doors')
    delete process.env.SW_DOORS_DIR
    delete process.env.SW_SIDECAR_DISCOVERY_FILE

    const hosts = await words.run(project, ['hosts', '--json'])
    assert.equal(hosts.ok, true, hosts.detail ?? '')
    assert.deepEqual(JSON.parse(hosts.text).hosts.map((h) => h.host), ['dsh'])

    const preflight = await words.run(project, ['cycle', 'preflight', 'c1', '--json'])
    assert.equal(preflight.ok, true, preflight.detail ?? '')
    const report = JSON.parse(preflight.text)
    assert.equal(report.hosts[0].host, 'dsh')
    const checks = report.hosts[0].checks
    assert.ok(checks.some((c) => c.check === 'host-reachable' && c.severity === 'ok'))
    assert.equal(checks.some((c) => c.check === 'host-probe-unavailable'), false)

    /* The door gone: the same face now reads the target host as offline and blocks. */
    await rm(doorFile, { force: true })
    const offline = await words.run(project, ['cycle', 'preflight', 'c1', '--json'])
    assert.equal(offline.ok, false)
    const offlineReport = JSON.parse(offline.detail)
    assert.equal(offlineReport.status, 'block')
    const blocked = offlineReport.hosts[0].checks.find((c) => c.severity === 'block')
    assert.ok(blocked?.remediation, 'the block names the repair')
  } finally {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    doorServer.close()
    doorServer.closeAllConnections()
    await rm(root, { recursive: true, force: true })
  }
})

test('machine-layer config and presets succeed when workspaceRoot is empty', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-empty-global-'))
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
  try {
    const initial = await words.readGlobalConfig('')
    assert.equal(initial.ok, true, `readGlobalConfig("") succeeds: ${initial.refusal?.detail ?? ''}`)
    assert.equal(initial.workspaceRoot, '')
    assert.equal(initial.presetMode, 'general')

    const applied = await words.applyGlobalPreset('', 'code')
    assert.equal(applied.ok, true, `applyGlobalPreset("", "code") succeeds: ${applied.detail ?? ''}`)
    const afterCode = await words.readGlobalConfig('')
    assert.equal(afterCode.ok, true)
    assert.equal(afterCode.presetMode, 'code')

    const setGlobal = await words.setConfig('', 'global', undefined, 'max_agents', '6')
    assert.equal(setGlobal.ok, true, `setConfig("", "global") succeeds: ${setGlobal.detail ?? ''}`)
    const afterSet = await words.readGlobalConfig('')
    assert.equal(afterSet.entries.max_agents.value, '6')
    assert.equal(afterSet.entries.max_agents.layer, 'global')

    const unsetGlobal = await words.unsetConfig('', 'global', undefined, 'max_agents')
    assert.equal(unsetGlobal.ok, true)
    const reset = await words.resetGlobalConfig('')
    assert.equal(reset.ok, true)
    const afterReset = await words.readGlobalConfig('')
    assert.equal(afterReset.presetMode, 'general')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('disabledPlugins defaults match DSH factory defaults and resetGlobalConfig clears disabled plugin global overrides', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-disabled-defaults-'))
  let prefs = {}
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home'), prefsOf: async () => prefs })
  try {
    // When ui-prefs.json omits disabledPlugins, review / file-split / test-audit stay disabled by default.
    const defaultKnobs = await words.declaredKnobs()
    assert.equal(defaultKnobs.review_auto, undefined, 'review starts disabled by default')
    assert.equal(defaultKnobs.file_split, undefined, 'file-split starts disabled by default')
    assert.equal(defaultKnobs.test_audit, undefined, 'test-audit starts disabled by default')
    assert.ok(defaultKnobs.issue_pool, 'issue stays enabled by default')

    // Enable test-audit, write a global override for one of its knobs, then disable test-audit again.
    prefs = { disabledPlugins: [] }
    const enabledKnobs = await words.declaredKnobs()
    assert.ok(enabledKnobs.test_audit, 'explicit empty disabledPlugins enables all plugins')
    const setGlobal = await words.setConfig('', 'global', undefined, 'test_seconds_limit', '42')
    assert.equal(setGlobal.ok, true)

    prefs = { disabledPlugins: ['review', 'file-split', 'test-audit'] }
    const reset = await words.resetGlobalConfig('')
    assert.equal(reset.ok, true)

    // Re-enabling test-audit must show the factory default rather than the historical global override.
    prefs = { disabledPlugins: [] }
    const afterReset = await words.readGlobalConfig('')
    assert.equal(afterReset.ok, true)
    assert.notEqual(afterReset.entries.test_seconds_limit?.layer, 'global', 'resetGlobalConfig clears disabled plugins global overrides')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('resetGlobalConfig clears host-keyed global model overrides', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-ui-reset-model-'))
  const words = createWordsFace({ vendorRoot: VENDOR_ROOT, homeDir: join(root, 'home') })
  try {
    const setDsh = await words.setConfig('', 'global', undefined, 'model', '{"dsh":{"model":"p/m1","effort":"high"},"antigravity":"flash"}')
    assert.equal(setDsh.ok, true, setDsh.detail ?? '')
    const before = await words.readGlobalConfig('')
    assert.equal(before.entries.model?.sources?.dsh, 'global')
    assert.equal(before.entries.model?.sources?.antigravity, 'global')

    const reset = await words.resetGlobalConfig('')
    assert.equal(reset.ok, true, reset.detail ?? '')
    const after = await words.readGlobalConfig('')
    assert.equal(after.ok, true)
    assert.notEqual(after.entries.model?.layer, 'global')
    assert.equal(after.entries.model?.sources?.dsh, undefined)
    assert.equal(after.entries.model?.sources?.antigravity, undefined)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
