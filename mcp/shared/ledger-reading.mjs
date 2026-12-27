import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * The host-independent SuperWorker ledger reader. Maintained in antigravity-superworker/mcp/shared
 * and copied verbatim into codex-superworker; the Antigravity sidecar's `ui-reading.mjs` re-exports
 * this one module, so every host — and any other installation tree that carries the vendored core —
 * reads one implementation.
 *
 * The record reading face the panel draws from, read straight off a workspace's own `.superworker/`
 * tree with plain Node file calls — the same five records, the same session side and the same shape
 * judgements the DSH host serves, so one panel draws identically on both hosts.
 *
 * Everything here is a read; nothing writes. The record schema is the engine's, never respelled:
 * the directory name and the legacy-recognition judgement are read off the vendored engine at the
 * caller-provided `vendorRoot` (`<vendorRoot>/dist/index.mjs`), and the weight table and the
 * instruction scope vocabulary are read off the shipped plugins' own storage modules
 * (`<vendorRoot>/plugins/<name>/tools/storage.mjs`, via `declarationAt`). The collections are
 * copied field-for-field with the one judge `collect` applies.
 *
 * The one cell this face does not read off the disk is `alive`: the sessions with an agent at work
 * on this machine right now arrive through the injected `aliveOf` supplier, the way the DSH host
 * reads its registry — and a host that cannot say answers `null`, which the panel reads as
 * "cannot say", never as "every known session is gone".
 *
 * The version snapshot is the directory-change face of the same read set: a fingerprint over exactly
 * the files the panel reads (the five records, the session notes, the dispatch claims, the handoff
 * tickets), valued by `mtime` and size. A client that polls this one cheap number knows when the
 * next full frame is worth fetching — there is no push channel to fabricate on a plain stdio road,
 * and this stays a short read, never a wait for change.
 *
 * The module statically imports nothing but Node builtins and this file's own code, so it loads
 * detached from the Antigravity sidecar and the development tree: the vendor root is always a
 * runtime argument, never a relative path.
 */

const RECORD_SOURCES = {
  nodes: 'ideas.json',
  cycles: 'state.json',
  instructions: 'instructions.json',
  issues: 'issues/issues.json',
  sparks: 'sparks.json',
}

/** The record layers a frame's session side reads, relative to the record directory. */
const SESSIONS_DIR = 'meta/sessions'
const LAUNCH_DIR = 'meta/launch'
const RELAY_FAULTS_DIR = 'meta/relay-faults'
const SIGNALS_DIR = 'signals'
const NODES_DIR = 'nodes'

/** Load the vendored engine of one vendor root; the module cache makes repeat calls free. */
export async function engineAt(vendorRoot) {
  return import(pathToFileURL(join(vendorRoot, 'dist', 'index.mjs')).href)
}

/** Whether a raw text holds a non-empty JSON object (a real override layer, not `{}` or garbage). */
function hasJsonOverride(raw) {
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return false
  }
  return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && Object.keys(parsed).length > 0
}

/** One plugin's declared constants, read off its own storage module; cached per folder for the process. */
const declarationCaches = new Map()

async function declarationAt(vendorRoot, plugin, judge) {
  const folder = join(vendorRoot, 'plugins')
  const key = `${folder}::${plugin}`
  const known = declarationCaches.get(key)
  if (known !== undefined) return known
  const reading = (async () => {
    try {
      const loaded = await import(pathToFileURL(join(folder, plugin, 'tools', 'storage.mjs')).href)
      return judge(loaded ?? {})
    } catch {
      return null
    }
  })()
  declarationCaches.set(key, reading)
  return reading
}

/**
 * The instruction scope vocabulary, read and judged at the plugin's own storage module — the one
 * loader and the one judge for both faces that consume it: the reader filters retired-scope rows
 * through it and the words face judges `instruction add` scope words against it, so the set the
 * add door admits is the set the reading face filters by, whatever the plugin declares.
 */
export function instructionScopesAt(vendorRoot) {
  return declarationAt(vendorRoot, 'instruction', (declared) => {
    const valid = declared.VALID_SCOPES
    const retired = declared.RETIRED_SCOPES
    if (!isScopeList(valid) || valid.length === 0 || !isScopeList(retired)) return null
    return { valid: [...valid], retired: [...retired] }
  })
}

/** Whether a value is a usable weight table: a non-empty plain object of finite numbers. */
function isWeights(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const entries = Object.values(value)
  return entries.length > 0 && entries.every((entry) => typeof entry === 'number' && Number.isFinite(entry))
}

/** Whether a value is a usable scope list: an array of words, issuing at least one. */
function isScopeList(value) {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string')
}

function isMapLike(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** List every file under a directory, relative to it, sorted; a missing directory answers `null`. */
async function walkFiles(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return null
  }
  const files = []
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      for (const child of (await walkFiles(full)) ?? []) files.push(`${entry.name}/${child}`)
    } else if (entry.isFile()) {
      files.push(entry.name)
    }
  }
  return files
}

/**
 * Collect one record source into its slot: key names as in the records, entries copied
 * field-for-field, ill-shaped pieces sinking only their own source. The instruction rows pass the
 * one door where a retired scope word is judged — the row stays on disk, the reading carries no
 * trace of it.
 */
function collect(key, parsed, instructionScopes, into) {
  if (!isMapLike(parsed)) return false
  if (key === 'cycles' || key === 'instructions') {
    const value = parsed[key]
    if (!Array.isArray(value)) return false
    const items = []
    for (const item of value) {
      if (!isMapLike(item)) return false
      items.push({ ...item })
    }
    if (key === 'cycles') into.cycles.push(...items)
    else {
      for (const instruction of items) {
        const retired = instructionScopes !== null
          && typeof instruction.scope === 'string'
          && instructionScopes.retired.includes(instruction.scope)
        if (!retired) into.instructions.push(instruction)
      }
    }
    return true
  }
  const value = parsed[key]
  if (!isMapLike(value)) return false
  for (const [id, item] of Object.entries(value)) {
    if (key === 'nodes') {
      // One bad cell drops alone; the engine's own node-table reading keeps the table the same way.
      if (!isMapLike(item)) continue
      into.nodes[id] = { ...item }
    } else {
      if (!isMapLike(item)) return false
      into[key][id] = { ...item }
    }
  }
  return true
}

/**
 * The record reader of one vendor root: `reading` (the five records), `sessions` (the session side)
 * and `version` (the cheap change fingerprint) — the three reads a UI frame is made of.
 */
export function createRecordReader({ vendorRoot, aliveOf }) {
  const enginePromise = engineAt(vendorRoot)
  const poolWeightsPromise = declarationAt(vendorRoot, 'issue', (declared) => {
    const table = declared.SEVERITY_WEIGHTS
    return isWeights(table) ? { ...table } : null
  })
  const instructionScopesPromise = instructionScopesAt(vendorRoot)

  /**
   * The alive set the session sides carry, asked through the injected supplier at read time — the
   * roster as of the moment the reading goes out, the same ask the DSH host makes of its registry.
   * A supplier that names nothing usable — absent, throwing, a non-array answer — is a host that
   * cannot say, and reads as `null`, never as "every session is gone".
   */
  const aliveIds = async () => {
    if (typeof aliveOf !== 'function') return null
    try {
      const ids = await aliveOf()
      if (!Array.isArray(ids)) return null
      return ids.filter((id) => typeof id === 'string' && id.length > 0)
    } catch {
      return null
    }
  }

  const emptyReading = (root, state) => ({
    workspaceRoot: root,
    recordPath: '.superworker',
    state,
    sources: { nodes: state === 'legacy' ? 'legacy' : 'missing', cycles: state === 'legacy' ? 'legacy' : 'missing', instructions: state === 'legacy' ? 'legacy' : 'missing', issues: state === 'legacy' ? 'legacy' : 'missing', sparks: state === 'legacy' ? 'legacy' : 'missing' },
    poolWeights: null,
    nodes: Object.create(null),
    cycles: [],
    instructions: [],
    issues: Object.create(null),
    sparks: Object.create(null),
  })

  /** The session side of a workspace that never held a record: the same shape `sessions` answers
   * for a missing record layer, spelled from the same fields without touching the disk. */
  const emptySessions = async (root) => {
    const engine = await enginePromise
    return {
      workspaceRoot: root,
      recordPath: engine.RECORD_DIR_NAME,
      state: 'missing',
      notes: Object.create(null),
      claims: Object.create(null),
      tickets: Object.create(null),
      relayFaults: Object.create(null),
      nodeConfigs: [],
      alive: await aliveIds(),
    }
  }

  return {
    /** The plugin declarations this reader reads, for callers that must spell them (a diagnostic). */
    declarations: {
      poolWeights: () => poolWeightsPromise,
      instructionScopes: () => instructionScopesPromise,
    },

    /** The issue pool's weight table and the instruction scope vocabulary, as the plugins declare them. */
    async declarationsOf() {
      const [poolWeights, instructionScopes] = await Promise.all([poolWeightsPromise, instructionScopesPromise])
      return { poolWeights, instructionScopes }
    },

    /** The frame of no workspace at all: an uninitialized reading beside the session side of a
     * recordless root — the one spelling of the empty frame, produced here instead of a second
     * copy of the schema in the gateway. */
    async emptyFrame(root) {
      return { reading: emptyReading(root, 'uninitialized'), sessions: await emptySessions(root) }
    },

    /** The five records of one workspace, shaped the way the panel draws them. */
    async reading(root) {
      const engine = await enginePromise
      const { poolWeights, instructionScopes } = await this.declarationsOf()
      const recordDir = join(root, engine.RECORD_DIR_NAME)
      if (!existsSync(recordDir)) {
        let legacy = false
        try {
          legacy = engine.isRecognizableLegacyRecord(root)
        } catch {
          legacy = false
        }
        return legacy ? emptyReading(root, 'legacy') : emptyReading(root, 'uninitialized')
      }
      const into = {
        nodes: Object.create(null),
        cycles: [],
        instructions: [],
        issues: Object.create(null),
        sparks: Object.create(null),
      }
      const sources = { nodes: 'missing', cycles: 'missing', instructions: 'missing', issues: 'missing', sparks: 'missing' }
      for (const [key, file] of Object.entries(RECORD_SOURCES)) {
        let text
        try {
          text = await readFile(join(recordDir, ...file.split('/')), 'utf8')
        } catch (error) {
          sources[key] = error?.code === 'ENOENT' ? 'missing' : 'unusable'
          continue
        }
        let parsed
        try {
          parsed = JSON.parse(text)
        } catch {
          sources[key] = 'unusable'
          continue
        }
        sources[key] = collect(key, parsed, instructionScopes, into) ? 'read' : 'unusable'
      }
      return {
        workspaceRoot: root,
        recordPath: engine.RECORD_DIR_NAME,
        state: 'records',
        sources,
        poolWeights,
        nodes: into.nodes,
        cycles: into.cycles,
        instructions: into.instructions,
        issues: into.issues,
        sparks: into.sparks,
      }
    },

    /** The session side of one workspace: per-node notes verbatim, dispatch claims, handoff tickets. */
    async sessions(root) {
      const engine = await enginePromise
      const recordDir = join(root, engine.RECORD_DIR_NAME)
      const notes = Object.create(null)
      const noteFiles = await walkFiles(join(recordDir, ...SESSIONS_DIR.split('/')))
      if (noteFiles !== null) {
        for (const name of noteFiles) {
          if (!name.endsWith('.json')) continue
          try {
            notes[name] = await readFile(join(recordDir, ...SESSIONS_DIR.split('/'), ...name.split('/')), 'utf8')
          } catch {
            /* One unreadable page is skipped; the rest move. */
          }
        }
      }
      const claims = Object.create(null)
      const launchFiles = await walkFiles(join(recordDir, ...LAUNCH_DIR.split('/')))
      if (launchFiles !== null) {
        for (const name of launchFiles) {
          const parts = name.split('/')
          if (parts.length === 3 && parts[2] === 'started') claims[parts[1]] = parts[0]
        }
      }
      const tickets = Object.create(null)
      const ticketFiles = await walkFiles(join(recordDir, ...SIGNALS_DIR.split('/')))
      if (ticketFiles !== null) {
        for (const name of ticketFiles) {
          if (!name.endsWith('.json')) continue
          let raw
          try {
            raw = await readFile(join(recordDir, ...SIGNALS_DIR.split('/'), ...name.split('/')), 'utf8')
          } catch {
            continue
          }
          let parsed
          try {
            parsed = JSON.parse(raw)
          } catch {
            continue
          }
          const status = isMapLike(parsed) ? parsed.status : undefined
          if (typeof status === 'string' && status.length > 0 && status !== 'pending') {
            tickets[name.slice(0, -'.json'.length).split('/').pop()] = status
          }
        }
      }
      const relayFaults = Object.create(null)
      const faultFiles = await walkFiles(join(recordDir, ...RELAY_FAULTS_DIR.split('/')))
      if (faultFiles !== null) {
        for (const name of faultFiles) {
          if (!name.endsWith('.json')) continue
          try {
            relayFaults[name] = await readFile(join(recordDir, ...RELAY_FAULTS_DIR.split('/'), ...name.split('/')), 'utf8')
          } catch {
            /* One unreadable fault file is skipped; the rest move. */
          }
        }
      }
      const nodeConfigs = []
      const nodeFiles = await walkFiles(join(recordDir, NODES_DIR))
      if (nodeFiles !== null) {
        for (const name of nodeFiles) {
          const parts = name.split('/')
          if (parts.length !== 2 || parts[1] !== 'config.json') continue
          let raw
          try {
            raw = await readFile(join(recordDir, NODES_DIR, parts[0], 'config.json'), 'utf8')
          } catch {
            continue
          }
          if (hasJsonOverride(raw)) nodeConfigs.push(parts[0])
        }
        nodeConfigs.sort()
      }
      return {
        workspaceRoot: root,
        recordPath: engine.RECORD_DIR_NAME,
        state: noteFiles === null ? 'missing' : 'read',
        notes,
        claims,
        tickets,
        relayFaults,
        nodeConfigs,
        alive: await aliveIds(),
      }
    },

    /**
     * The directory-change fingerprint over exactly the read set: the five record files, the
     * session notes, the dispatch cells and the handoff tickets, each valued by `mtime` and size,
     * plus the record directory's own presence (the legacy judgement included — a migrated tree
     * must read as changed). Same bytes and moments, same fingerprint.
     */
    async version(root) {
      const engine = await enginePromise
      const recordDir = join(root, engine.RECORD_DIR_NAME)
      const lines = []
      let legacy = false
      try {
        legacy = !existsSync(recordDir) && engine.isRecognizableLegacyRecord(root)
      } catch {
        legacy = false
      }
      lines.push(`record-dir:${existsSync(recordDir) ? 'present' : legacy ? 'legacy' : 'absent'}`)
      const fingerprintFiles = async (relDir) => {
        const files = (await walkFiles(join(recordDir, ...relDir.split('/')))) ?? []
        for (const name of files) {
          let info = null
          try {
            info = await stat(join(recordDir, ...relDir.split('/'), ...name.split('/')))
          } catch {
            info = null
          }
          lines.push(`${relDir}/${name}:${info ? `${Math.round(info.mtimeMs)}:${info.size}` : 'unreadable'}`)
        }
      }
      for (const file of Object.values(RECORD_SOURCES)) {
        const rel = file
        let info = null
        try {
          info = await stat(join(recordDir, ...rel.split('/')))
        } catch {
          info = null
        }
        lines.push(`${rel}:${info ? `${Math.round(info.mtimeMs)}:${info.size}` : 'absent'}`)
      }
      await fingerprintFiles(SESSIONS_DIR)
      await fingerprintFiles(LAUNCH_DIR)
      await fingerprintFiles(RELAY_FAULTS_DIR)
      await fingerprintFiles(SIGNALS_DIR)
      const nodeFiles = (await walkFiles(join(recordDir, NODES_DIR))) ?? []
      for (const name of nodeFiles) {
        const parts = name.split('/')
        if (parts.length !== 2 || parts[1] !== 'config.json') continue
        let info = null
        try {
          info = await stat(join(recordDir, NODES_DIR, parts[0], 'config.json'))
        } catch {
          info = null
        }
        lines.push(`${NODES_DIR}/${name}:${info ? `${Math.round(info.mtimeMs)}:${info.size}` : 'unreadable'}`)
      }
      return createHash('sha256').update(lines.join('\n')).digest('hex')
    },
  }
}
