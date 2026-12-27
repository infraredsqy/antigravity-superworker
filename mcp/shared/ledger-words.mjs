import { homedir } from 'node:os'
import { join } from 'node:path'
import { engineAt as vendoredEngineAt, instructionScopesAt } from './ledger-reading.mjs'

/**
 * The record-write face and the settings doors, all answered by the vendored engine — the words
 * layer for every write (one road, the plugin's own locks and refusals, the same argv the DSH host
 * spells), the settings namespace for every read (structured values and sources, no printed line to
 * parse a second time). No JSON is assembled here and nothing under `.superworker/` is touched
 * directly.
 *
 * The lines the panel spells for the instruction and spark verbs are composed here, beside the
 * write path, instead of being taken raw from a browser: `instruction add` checks the scope word
 * against the plugin's own vocabulary first, `spark add` carries the title after `--` so a
 * dash-opening sentence is still the positional argument. Key and value of a settings write pass
 * through as-is — the words layer's value parser is the only judge, and its refusal travels back
 * verbatim as the outcome's detail.
 *
 * Instruction scopes and configuration knobs come from the vendored plugins' storage modules
 * and Core's declaration merge.
 */

/** Which plugin each declared knob belongs to, keyed by knob name: the folder the engine's own
 * gate-fold folds for it (`declaredKnobSpecs([folder])` is exactly the set that folder really
 * contributes), so a cell the gate turns away claims no name — the same first-claim rule the
 * merged table folds by. */
function knobOwnersOf(engine, folders) {
  const out = new Map()
  const builtins = engine.BUILTIN_KNOBS ?? {}
  for (const folder of folders) {
    if (folder.decl === null) continue
    const requires = Array.isArray(folder.decl.requires)
      ? folder.decl.requires.filter((word) => typeof word === 'string' && word !== '')
      : []
    for (const key of Object.keys(engine.declaredKnobSpecs([folder]))) {
      if (Object.hasOwn(builtins, key)) continue
      if (out.has(key)) continue
      out.set(key, { plugin: folder.name, requires })
    }
  }
  return out
}

function defaultOpenOptions({ disabled = [], ...parts }) {
  return {
    ...parts,
    ...(disabled.length > 0 ? { disabledPlugins: disabled } : {}),
  }
}

/**
 * The words face of a vendored Core. `homeDir` selects the machine layer and `disabled` is a list
 * of plugin names or a sync/async supplier read at call time. Hosts inject their Core adapters
 * to provide a driving host, host probes, or an executor.
 */
export function createWordsFace({
  vendorRoot,
  packageRoot,
  homeDir,
  disabled = [],
  engineAt = vendoredEngineAt,
  engineOpenOptions = defaultOpenOptions,
  engineIoOf = (root, parts) => ({ root, ...engineOpenOptions(parts) }),
}) {
  const enginePromise = engineAt(vendorRoot)
  const pluginsDir = join(vendorRoot, 'plugins')

  const disabledNow = typeof disabled === 'function' ? disabled : () => disabled

  const globalRootOf = (root) => (typeof root === 'string' && root.length > 0 ? root : (homeDir ?? homedir()))

  const ioOf = (root, disabledPlugins) => engineIoOf(root, { pluginsDir, homeDir, packageRoot, disabled: disabledPlugins })

  const openOf = async (root, disabledOverride) => {
    const engine = await enginePromise
    const list = disabledOverride !== undefined ? disabledOverride : await disabledNow()
    return engine.open(root, engineOpenOptions({ pluginsDir, homeDir, disabled: list }))
  }

  const handle = {
    engine: () => enginePromise,
    pluginsDir,

    /** Run one word line: the engine answers in-process, a non-zero answer is a refusal with its own words. */
    async run(root, argv, disabledOverride) {
      const engine = await enginePromise
      const list = disabledOverride !== undefined ? disabledOverride : await disabledNow()
      const settled = await engine.answer(argv, ioOf(root, list))
      if (settled.code === 0) return { ok: true, text: settled.stdout.trim() }
      const detail = [settled.stderr, settled.stdout].join('\n').trim()
      return { ok: false, code: 'tool-refused', ...(detail.length > 0 ? { detail } : {}) }
    },

    /** The instruction account's scope vocabulary, read off the plugin's own storage layer. */
    async instructionScopes() {
      return instructionScopesAt(vendorRoot)
    },

    /**
     * The `instruction add` line for one sentence: the scope word judged by the plugin's own
     * vocabulary (`null` filters nothing — a degraded installation hands the word through and the
     * words layer refuses it at the record), `--text` last so a dash-opening sentence is a sentence.
     */
    async instructionAdd(root, { text, scope, cycle }) {
      const scopes = await this.instructionScopes()
      const word = typeof scope === 'string' ? scope : ''
      if (word.length === 0 || (scopes !== null && !scopes.valid.includes(word))) {
        return { ok: false, code: 'scope-unknown', detail: word }
      }
      const said = typeof text === 'string' ? text : ''
      if (said.trim().length === 0) return { ok: false, code: 'empty-text', detail: '' }
      const argv = ['instruction', 'add', '--scope', word]
      if (word === 'cycle' && typeof cycle === 'string' && cycle.length > 0) argv.push('--cycle', cycle)
      argv.push('--text', said)
      return this.run(root, argv)
    },

    /** Archive / revive / remove one instruction by the id the record gave it. */
    async instructionWrite(root, verb, id) {
      const named = typeof id === 'string' ? id : ''
      if (named.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'id' }
      const lines = {
        archive: ['instruction', 'resolve', named, '--state', 'withdrawn'],
        revive: ['instruction', 'revive', named],
        remove: ['instruction', 'rm', named],
      }
      const argv = lines[verb]
      if (argv === undefined) return { ok: false, code: 'arg-not-allowed', detail: 'verb' }
      return this.run(root, argv)
    },

    /** Park one idea in the spark pool: the user's words verbatim, the note only when one was written. */
    async sparkAdd(root, { title, note }) {
      const said = typeof title === 'string' ? title : ''
      if (said.trim().length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'title' }
      const argv = ['spark', 'add']
      if (typeof note === 'string' && note.length > 0) argv.push('--note', note)
      argv.push('--', said)
      return this.run(root, argv)
    },

    /** Set one parked idea aside, by the id the pool gave it. */
    async sparkDrop(root, id) {
      const named = typeof id === 'string' ? id : ''
      if (named.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'id' }
      return this.run(root, ['spark', 'drop', '--', named])
    },

    /** Mark one parked idea finished outside the pipeline, by the id the pool gave it. */
    async sparkDone(root, id) {
      const named = typeof id === 'string' ? id : ''
      if (named.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'id' }
      return this.run(root, ['spark', 'done', '--', named])
    },

    /**
     * The knob declaration table, read off the engine's one merge of the built-ins and the shipped
     * plugins' declarations: candidate words, accepted layers, and the declaring plugin's own
     * identity with the parents it names. A key absent from this table is one nothing declared here.
     */
    async declaredKnobs(disabledOverride) {
      const engine = await enginePromise
      const list = disabledOverride !== undefined ? disabledOverride : await disabledNow()
      const scan = await engine.loadPlugins(pluginsDir, list)
      const specs = engine.knobSpecs(engine.declaredKnobSpecs(scan.folders))
      const owners = knobOwnersOf(engine, scan.folders)
      const out = {}
      for (const [key, spec] of Object.entries(specs)) {
        const cell = { layers: [...engine.acceptedLayers(spec)] }
        const withWords = spec.values !== undefined && spec.values.length > 0 ? { ...cell, options: [...spec.values] } : cell
        const owner = owners.get(key)
        out[key] = owner === undefined
          ? withWords
          : {
              ...withWords,
              plugin: owner.plugin,
              ...(owner.requires.length > 0 ? { requires: [...owner.requires] } : {}),
            }
      }
      return out
    },

    /**
     * One settings reading: the values in force and the layer each came from, read off the engine's
     * own chain (`config.list`), each entry laid onto its key's declaration. A recordless root (or
     * a line that is not on the record) is the engine's refusal, carried on the same reading shape
     * as every other failed read.
     */
    async configReading(root, at, disabledOverride) {
      const base = { workspaceRoot: root, ok: false, text: '', refusal: null, entries: {} }
      try {
        const handle = await openOf(root, disabledOverride)
        const listed = await handle.config.list(at ?? undefined, root)
        const declared = await this.declaredKnobs(disabledOverride)
        const entries = {}
        for (const [key, reading] of Object.entries(listed)) {
          const normalizeLayer = (src) => (src === 'builtin' ? 'default' : src)
          const rawValue = reading.value
          const value = rawValue === null || rawValue === undefined
            ? '-'
            : typeof rawValue === 'object' && !Array.isArray(rawValue)
              ? rawValue
              : String(rawValue)
          let sources
          if (reading.sources !== undefined && reading.sources !== null && typeof reading.sources === 'object') {
            sources = {}
            for (const [host, src] of Object.entries(reading.sources)) {
              const mapped = normalizeLayer(src)
              if (mapped !== null) sources[host] = mapped
            }
          }
          const entry = {
            value,
            layer: normalizeLayer(reading.source),
            ...(sources !== undefined ? { sources } : {}),
          }
          const knob = declared[key]
          entries[key] = knob === undefined
            ? entry
            : {
                ...entry,
                ...(knob.options === undefined ? {} : { options: knob.options }),
                ...(knob.plugin === undefined ? {} : { plugin: knob.plugin }),
                ...(knob.requires === undefined ? {} : { requires: knob.requires }),
                layers: knob.layers,
              }
        }
        return { ...base, ok: true, entries }
      } catch (error) {
        return { ...base, refusal: { code: 'tool-refused', detail: error instanceof Error ? error.message : String(error) } }
      }
    },

    /** The project settings: the wide chain, the machine layer beside it, and the preset standing. */
    async readConfig(root) {
      const engine = await enginePromise
      const [reading, globalReading, preset] = await Promise.all([
        this.configReading(root),
        this.configReading(root, { global: true }),
        engine.starterPresetStanding(root, homeDir !== undefined ? { homeDir } : undefined),
      ])
      return {
        ...reading,
        ...(globalReading.ok ? { globalEntries: globalReading.entries } : {}),
        preset,
      }
    },

    /** What one line can see: the chain named at that line, its own policies included. */
    async readLineConfig(root, cycle) {
      return this.configReading(root, typeof cycle === 'string' && cycle.length > 0 ? { cycle } : undefined)
    },

    /** What one node can see: the chain named at that node, its own overrides included. */
    async readNodeConfig(root, node) {
      if (typeof node !== 'string' || node.length === 0) {
        return { workspaceRoot: root, ok: false, text: '', refusal: { code: 'arg-not-allowed', detail: 'node' }, entries: {} }
      }
      return this.configReading(root, { node })
    },

    /** Every plugin degradation event this workspace holds, verbatim off the engine's store. */
    async readPluginEvents(root) {
      const engine = await enginePromise
      return engine.readPluginEvents(root)
    },

    /** Wash out one (cycle, plugin) degradation slot; idempotent when the slot is absent. */
    async dismissPluginEvent(root, cycle, plugin) {
      if (typeof cycle !== 'string' || cycle.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'cycle' }
      if (typeof plugin !== 'string' || plugin.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'plugin' }
      const engine = await enginePromise
      await engine.dismissPluginEvent(root, cycle, plugin)
      return { ok: true, text: '' }
    },

    /** The machine layer alone: the person's own defaults, before any project states anything. */
    async readGlobalConfig(root) {
      const engine = await enginePromise
      const effectiveRoot = globalRootOf(root)
      const [reading, standing] = await Promise.all([
        this.configReading(effectiveRoot, { global: true }),
        engine.starterPresetStanding(effectiveRoot, homeDir !== undefined ? { homeDir } : undefined),
      ])
      return {
        ...reading,
        workspaceRoot: typeof root === 'string' ? root : '',
        presetMode: standing.globalPreset,
      }
    },

    /** Write one setting onto exactly the named layer; the words layer judges key, value and layer. */
    async setConfig(root, layer, scope, key, value) {
      const named = typeof key === 'string' ? key : ''
      if (named.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'key' }
      if (typeof value !== 'string') return { ok: false, code: 'arg-not-allowed', detail: 'value' }
      if (layer === 'global') return this.run(globalRootOf(root), ['config', 'set', named, value, '--global'])
      if (layer === 'cycle') {
        if (typeof scope !== 'string' || scope.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'cycle' }
        return this.run(root, ['config', 'set', named, value, '--cycle', scope])
      }
      if (layer === 'node') {
        if (typeof scope !== 'string' || scope.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'node' }
        return this.run(root, ['config', 'set', named, value, '--node', scope])
      }
      return this.run(root, ['config', 'set', named, value])
    },

    /** Take one setting off exactly the named layer, so the next layer shows through. */
    async unsetConfig(root, layer, scope, key, host) {
      const named = typeof key === 'string' ? key : ''
      if (named.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'key' }
      const hostArgs = typeof host === 'string' && host.length > 0 ? ['--host', host] : []
      if (layer === 'global') return this.run(globalRootOf(root), ['config', 'unset', named, '--global', ...hostArgs])
      if (layer === 'cycle') {
        if (typeof scope !== 'string' || scope.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'cycle' }
        return this.run(root, ['config', 'unset', named, '--cycle', scope, ...hostArgs])
      }
      if (layer === 'node') {
        if (typeof scope !== 'string' || scope.length === 0) return { ok: false, code: 'arg-not-allowed', detail: 'node' }
        return this.run(root, ['config', 'unset', named, '--node', scope, ...hostArgs])
      }
      return this.run(root, ['config', 'unset', named, ...hostArgs])
    },

    /**
     * One stretch of settings lines, landed and read whole: every line is attempted, and the answer
     * names both halves — the keys that landed and the keys the words layer refused, with its own
     * words — so a refusal never strands a silent half state.
     */
    async landAll(root, lines, disabledOverride) {
      const said = []
      const landed = []
      const refused = []
      for (const line of lines) {
        const outcome = await this.run(root, line, disabledOverride)
        const key = line[2] ?? ''
        if (outcome.ok) {
          if (outcome.text.length > 0) said.push(outcome.text)
          landed.push(key)
        } else {
          refused.push({ key, detail: outcome.detail ?? '(the words layer said nothing)' })
        }
      }
      return { said: said.join('\n'), landed, refused }
    },

    /** The refusal a partially landed stretch answers with: which keys landed, and what the words layer said about the rest. */
    landingRefused(landed, refused) {
      const said = [
        landed.length === 0 ? 'nothing landed' : `landed: ${landed.join(', ')}`,
        `refused: ${refused.map((one) => `${one.key} — ${one.detail}`).join(', ')}`,
      ]
      return { ok: false, code: 'tool-refused', detail: said.join('; ') }
    },

    /**
     * Apply a starter preset onto the machine layer: every field line is attempted, and the preset
     * cell is the stretch's last word — it lands only when every field did. Switching to `code`
     * unsets the machine's `worktree_mode`, the way the field table itself states.
     */
    async applyGlobalPreset(root, preset) {
      const engine = await enginePromise
      if (typeof preset !== 'string' || !(engine.STARTER_PRESET_NAMES ?? []).includes(preset)) {
        return { ok: false, code: 'arg-not-allowed', detail: 'preset' }
      }
      const effectiveRoot = globalRootOf(root)
      const fields = Object.entries(engine.STARTER_PRESETS[preset]).map(([key, value]) => ['config', 'set', key, String(value), '--global'])
      const fieldsLanding = await this.landAll(effectiveRoot, fields, [])
      if (fieldsLanding.refused.length > 0) return this.landingRefused(fieldsLanding.landed, fieldsLanding.refused)
      const tail = [
        ['config', 'set', 'starter_preset', preset, '--global'],
        ...(preset === 'code' ? [['config', 'unset', 'worktree_mode', '--global']] : []),
      ]
      const tailLanding = await this.landAll(effectiveRoot, tail, [])
      if (tailLanding.refused.length > 0) return this.landingRefused([...fieldsLanding.landed, ...tailLanding.landed], tailLanding.refused)
      const said = [fieldsLanding.said, tailLanding.said].filter((text) => text.length > 0)
      return { ok: true, text: said.join('\n') }
    },

    /**
     * Reset every machine-layer override back to factory defaults, one key at a time.
     * Reads unfiltered global entries so historical overrides of currently disabled plugins are also cleared.
     */
    async resetGlobalConfig(root) {
      const effectiveRoot = globalRootOf(root)
      const keys = new Set(['starter_preset'])
      const listed = await this.configReading(effectiveRoot, { global: true }, [])
      if (listed.ok) {
        for (const [key, entry] of Object.entries(listed.entries)) {
          if (entry.layer === 'global' || (entry.sources !== undefined && Object.values(entry.sources).includes('global'))) {
            keys.add(key)
          }
        }
      }
      const lines = [...keys].map((key) => ['config', 'unset', key, '--global'])
      const landing = await this.landAll(effectiveRoot, lines, [])
      if (landing.refused.length > 0) return this.landingRefused(landing.landed, landing.refused)
      return { ok: true, text: landing.said }
    },

    /**
     * Land a starter preset's fields onto the project layer — the one-click backfill for a workspace
     * whose config states no explicit preset. `custom` lands the machine's own effective starter
     * fields, read off the engine.
     */
    async backfillProjectPreset(root, preset) {
      const engine = await enginePromise
      const known = (engine.STARTER_PRESET_NAMES ?? []).includes(preset)
      if (preset !== 'custom' && !known) return { ok: false, code: 'arg-not-allowed', detail: 'preset' }
      const table = preset === 'custom'
        ? await engine.effectiveGlobalStarterFields(homeDir)
        : engine.STARTER_PRESETS[preset]
      const lines = Object.entries(table).map(([key, value]) => ['config', 'set', key, String(value)])
      const landing = await this.landAll(root, lines, [])
      if (landing.refused.length > 0) return this.landingRefused(landing.landed, landing.refused)
      return { ok: true, text: landing.said }
    },

    /** Read the shared machine-level model routing roster (`~/.superworker/roster.json`). */
    async readRoster() {
      const engine = await enginePromise
      const roster = await engine.readRoster(homeDir)
      return {
        maxEntries: engine.ROSTER_MAX_ENTRIES,
        maxWidth: engine.ROSTER_MAX_WIDTH,
        policy: roster.policy,
        entries: roster.entries,
      }
    },

    /** Add or replace one `(host, model)` entry in the machine-level roster. */
    async setRosterEntry(host, model, note) {
      const engine = await enginePromise
      try {
        await engine.setRosterEntry({ host, model, note }, homeDir)
        return { ok: true, text: '' }
      } catch (error) {
        return { ok: false, code: 'tool-refused', detail: error instanceof Error ? error.message : String(error) }
      }
    },

    /** Remove one `(host, model)` entry from the machine-level roster. */
    async removeRosterEntry(host, model) {
      const engine = await enginePromise
      try {
        await engine.removeRosterEntry({ host, model }, homeDir)
        return { ok: true, text: '' }
      } catch (error) {
        return { ok: false, code: 'tool-refused', detail: error instanceof Error ? error.message : String(error) }
      }
    },

    /** Set, replace, or clear the optional one-line machine-level routing policy. */
    async setRosterPolicy(policy) {
      if (typeof policy !== 'string') {
        return { ok: false, code: 'tool-refused', detail: 'roster policy must be a string' }
      }
      const engine = await enginePromise
      try {
        await engine.setRosterPolicy(policy, homeDir)
        return { ok: true, text: '' }
      } catch (error) {
        return { ok: false, code: 'tool-refused', detail: error instanceof Error ? error.message : String(error) }
      }
    },
  }
  return handle
}
