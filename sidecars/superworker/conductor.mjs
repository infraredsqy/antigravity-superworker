import { readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createDshAdapter } from './dsh-adapter.mjs'
import { createCodexAdapter } from './codex-adapter.mjs'
import { classifyFaultCode, isModelRequiredFailure } from './sidecar-faults.mjs'
import { nowSeconds, projectKeyOf } from './registry.mjs'
import { atomicWriteJson } from './atomic-write.mjs'

/**
 * The sidecar's own Conductor: the autonomous road a machine without DSH runs one work line on.
 *
 * It is not a second state machine. Every fact it acts on is read off the inlined engine and the
 * project's `.superworker/` record tree — `conductor.next` says what the next step is, `standing`
 * says whether the cell in hand already handed its verdict in, `cycles.pause` is the line's own
 * parked bit — and the process keeps only what no record can hold: which sessions *this process*
 * opened, which cell each one works, how many rounds each one finished, and how many retries one
 * cell has already spent. Losing that memory loses no pipeline state: the records still say where
 * the line stands, and the next `advance` reads them again.
 *
 * The loop has two ends and one judge.
 *
 * - **The start.** `advance` is the engine's own one-shot word (claim the free slots, land the
 *   material, open one session per cell); the executor handed to the engine is built here, so a
 *   session the engine opens is registered in this table the moment it exists — at the mint, not at
 *   the caller's return, the way the DSH relay registers one.
 * - **The stop.** `stopNotice` is what the sidecar's `POST /conduct/stop` answers: `fullyIdle !== true`
 *   is the middle of a round and is ignored with its watch kept; an unregistered session is ignored;
 *   a registered, fully idle knock reaches the judge. The judge settles first — and only when the
 *   worker really filed a verdict (`standing` says the claim is still in hand and a non-pending
 *   ticket is on disk), through `handle.conductor.close`, the engine's own settle — then reads the
 *   plan (`conductor.next`) and carries the line with `advance` when the plan asks for a step.
 *   Settling before the read is what makes the read true: the plan is read off the record tree, so a
 *   cell closed first is the one the next read sees as walked; reading the plan first would hand it a
 *   cell still in hand and park the line at a leg this very knock had already closed.
 * - **The three ways a round can end badly.** `TERMINAL_CUSTOM_HOOK` is the budget gate: terminal,
 *   never retried, never settled — the line is paused (`cycles.pause`) and one readable line says
 *   why. `ERROR` is the one transient word: a bounded chain of re-dispatches, each preceded by a
 *   backoff wait, with the dead cell's claim brought down first through the engine's own retry verb
 *   (`cycles.retry --drop`) exactly the order `relay.ts:recoverCell` walks. Every other word —
 *   `MAX_INVOCATIONS`, `NO_TOOL_CALL`, an unknown newer word — is judged plainly and never retried.
 *   A round that ends without closing its node is a `wait`, never a forced settle.
 *
 * Rework reuses the session. A cell this process already ran a full round on keeps its conversation:
 * the re-dispatch hands the new instruction to that same session (`wake` / `send-message`) instead of
 * paying for a new one. The one hard rule is the probe's own (roadmap B3): a session that has never
 * run a round is empty and nothing may be sent to it — the re-dispatch opens a fresh session instead.
 *
 * Machine-local discovery: when this process owns at least one session it publishes
 * `<dataDir>/conduct-stop.json` — the callback endpoint and the ownership table — atomically, and
 * removes it when the last one leaves. `hooks/stop-bridge.mjs` reads this record and routes `Stop`
 * hooks by session ownership.
 *
 * Host selection: one knob, the engine's own word pair. `antigravity` (the factory) opens the session
 * through the sidecar's executor (`executor-agentapi.mjs`); `dsh` opens it through the DSH inbound
 * door, and `codex` creates a chat awaiting visible confirmation. `SW_CONDUCT_HOST` wins over
 * `<dataDir>/conductor.json` (`{ "host": "dsh" }`), and one call's own `host` wins over both.
 *
 * Session notes ride the dispatch: the moment the engine lands a session on a node, that node's
 * `meta/sessions/<node>.json` gains the run entry with the session's real host word (`antigravity`
 * here, the target host's own word on a cross-host road) — the same note the host that minted a
 * session writes — so the panel can walk from a node to the conversation that runs it. Beside the
 * first line this process drives on a workspace it also lands `meta/host.json`, this host's honest
 * capability statement (`fork: false`, `compact: false`), so the preflight and the review plugins
 * read a statement instead of guessing from an absence; a statement another host wrote stays on
 * disk, and nothing this side writes ever claims a fork it cannot run.
 */

export const CONDUCT_HOSTS = ['antigravity', 'dsh', 'codex']

/** The factory: a machine without DSH runs its lines on Antigravity. */
export const CONDUCT_DEFAULT_HOST = 'antigravity'

/**
 * The host capability record this sidecar lands beside a line it drives (`<record>/meta/host.json`):
 * the Antigravity host half runs a dispatch but cannot fork a review session from the routing
 * conversation and has no compaction seam, and it says so instead of staying silent.
 */
export const HOST_CAPABILITY_RECORD = { v: 1, host: CONDUCT_DEFAULT_HOST, fork: false, compact: false }

/** The capability record's file name inside the record tree's `meta/` directory. */
export const HOST_CAPABILITY_FILE = 'host.json'

/** The one path the callback door answers. */
export const CONDUCT_PATH = '/conduct/stop'

/** The callback record this process publishes into its own data directory (never a workspace). */
export const CONDUCT_DISCOVERY_FILE = 'conduct-stop.json'

/** The record's kind word: `hooks/stop-bridge.mjs` refuses anything else. */
export const CONDUCT_DISCOVERY_KIND = 'superworker-conduct-callback'

/** The settings file one data directory may carry (`{ "host": "dsh" }`). */
export const CONDUCT_SETTINGS_FILE = 'conductor.json'

/** The budget gate's own word: terminal, never retried, never settled. */
export const TERMINAL_CUSTOM_HOOK = 'TERMINAL_CUSTOM_HOOK'

/** The one upstream reason treated as transient — the cross-harness probes' reading (roadmap B5). */
export const RETRYABLE_TERMINATION_REASON = 'ERROR'

/** The factory bound on one cell's same-model re-dispatches (DSH's `antigravityErrorRetryLimit`). */
export const DEFAULT_RETRY_LIMIT = 2

/** The factory wait ahead of each re-dispatch, kept well inside the hook's five-second knock window. */
export const DEFAULT_BACKOFF_MS = 1_000

/** Whether one word names a conductor host. */
export function isConductHost(value) {
  return typeof value === 'string' && CONDUCT_HOSTS.includes(value)
}

/**
 * The host one call runs on: the call's own word, then `SW_CONDUCT_HOST`, then the data directory's
 * settings record, then the factory. A word this build does not spell is no word at all — the next
 * layer answers, never a guess.
 */
export function resolveConductHost({ env = process.env, record = null, override = null } = {}) {
  if (isConductHost(override)) return override
  if (isConductHost(env.SW_CONDUCT_HOST)) return env.SW_CONDUCT_HOST
  if (record !== null && typeof record === 'object' && isConductHost(record.host)) return record.host
  return CONDUCT_DEFAULT_HOST
}

/** Where the callback record lives: machine-local, inside the sidecar's data directory. */
export function conductDiscoveryPath(dataDir) {
  return join(dataDir, CONDUCT_DISCOVERY_FILE)
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

/** One non-negative integer off an environment word, else the factory's answer. */
function countOr(value, fallback) {
  const parsed = typeof value === 'string' && value.trim().length > 0 ? Number(value) : value
  return typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : fallback
}

/** The factory wait: one real timer, unref'd, so a backoff in flight never holds the process up. */
function realDelay(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    timer.unref()
  })
}

/** One cell's identity across the process's own tables: the root, the line and the node. */
function cellKeyOf(rootKey, cycle, node) {
  return `${rootKey}\0${typeof cycle === 'string' ? cycle : ''}\0${typeof node === 'string' ? node : ''}`
}

/**
 * The bound on the three bookkeeping tables (`cellSessions`, `rounds`, `retriesSpent`), on the same
 * reasoning the DSH half's per-root tables carry: a long-lived host keeps meeting new sessions, and
 * losing the oldest seat only makes the next question more conservative (a dropped round count makes
 * a session look empty, so a rework opens a new session instead of waking it; a dropped retry count
 * gives one cell a fresh chain; a dropped cell→session mapping makes a rework open a new session
 * instead of reusing the old one — a fresh conversation, never a wrong one). The ownership table is
 * deliberately *not* bounded — dropping a live seat would make its knock unrecognisable and stall
 * the line, so its bound is the number of sessions this process actually opened, which shrinks as
 * every notice is consumed.
 */
const BOOKKEEPING_CAP = 128

function remember(map, key, value) {
  map.set(key, value)
  while (map.size > BOOKKEEPING_CAP) {
    const oldest = map.keys().next()
    if (oldest.done === true) break
    map.delete(oldest.value)
  }
}

/** Whether a read capability record is another host's explicit statement (a host word this side does not spell). */
function isForeignCapability(record) {
  return record !== null && typeof record === 'object' && !Array.isArray(record)
    && typeof record.host === 'string' && record.host.length > 0 && record.host !== CONDUCT_DEFAULT_HOST
}

/** Whether a read capability record already states exactly what this side would land. */
function isSameCapability(record) {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) return false
  const cells = Object.keys(HOST_CAPABILITY_RECORD)
  return cells.length === Object.keys(record).length && cells.every((key) => record[key] === HOST_CAPABILITY_RECORD[key])
}

/** The refusal shape every verb answers with when it cannot act. */
function refused(code, detail) {
  return { ok: false, code, ...(detail === undefined ? {} : { detail }) }
}

/**
 * Build one sidecar Conductor.
 *
 * `vendorRoot` is the inlined engine package, `dataDir` where this process keeps its own discovery
 * record, `executor` the Antigravity executor (`create / wake / status / stop`) and `token` the
 * control plane's own bearer token — the callback door is the control plane's, so the record
 * publishes the credential the door already demands. `dsh` is the AG → DSH adapter; absent, the
 * machine's own door client is built (discovery is that adapter's on-demand scan).
 *
 * `delay` is the backoff seam: a test hands one in and counts the waits instead of sleeping them,
 * the way DSH's relay suite swaps its recovery seat.
 */
export async function createConductor(options = {}) {
  const vendorRoot = options.vendorRoot
  if (typeof vendorRoot !== 'string' || vendorRoot.length === 0) throw new Error('createConductor needs vendorRoot')
  const dataDir = options.dataDir
  if (typeof dataDir !== 'string' || dataDir.length === 0) throw new Error('createConductor needs dataDir')
  const env = options.env ?? process.env
  const registry = options.registry
  const executor = options.executor
  const dsh = options.dsh ?? createDshAdapter(undefined, { env })
  const token = options.token
  const homeDir = options.homeDir ?? (typeof env.SW_CONDUCTOR_HOME_DIR === 'string' && env.SW_CONDUCTOR_HOME_DIR.length > 0
    ? env.SW_CONDUCTOR_HOME_DIR
    : undefined)
  const codex = createCodexAdapter({ homeDir, env })
  const pluginsDir = options.pluginsDir ?? join(vendorRoot, 'plugins')
  const disabledPluginsOf = options.disabledPluginsOf
  const delay = options.delay ?? realDelay
  const retryLimit = countOr(options.retryLimit ?? env.SW_CONDUCT_RETRY_LIMIT, DEFAULT_RETRY_LIMIT)
  const backoffMs = countOr(options.backoffMs ?? env.SW_CONDUCT_BACKOFF_MS, DEFAULT_BACKOFF_MS)
  const log = options.log ?? ((line) => process.stderr.write(`${JSON.stringify(line)}\n`))

  /** The sessions this process opened: id → the cell each one works. Process memory, never a record. */
  const ownership = new Map()
  /** Which session works one cell: `${root}\0${cycle}\0${node}` → `{ sessionId, host }`. */
  const cellSessions = new Map()
  /** How many fully idle rounds one session finished; below one the session is empty (roadmap B3). */
  const rounds = new Map()
  /** What one cell's recovery chain has spent; bounded by construction, per cell and per process. */
  const retriesSpent = new Map()
  /** The latest structured fault captured inside `dispatch` per cell, so an outer `advance`
   * whose engine-level `noteDispatchFault` overwrote the slot with `dispatch-failed` can restore
   * the classified code, host, and source. */
  const dispatchFaults = new Map()
  /** What the control plane published once it was listening: `{ host, port, token }`. */
  let door = null
  /**
   * Restore any structured dispatch faults that `engine.conductor.advance()` overwrote with its
   * untyped `noteDispatchFault` (`code: 'dispatch-failed'`, `source: 'advance'`) because
   * `RecordError` is not exported on the engine's package surface.
   */
  async function restoreDispatchFaults(rootKey, cycle, failures) {
    if (!Array.isArray(failures) || failures.length === 0) return
    for (const failure of failures) {
      const nodeId = failure?.node_id ?? failure?.node
      if (typeof nodeId !== 'string' || nodeId.length === 0) continue
      const key = cellKeyOf(rootKey, cycle, nodeId)
      const fault = dispatchFaults.get(key)
      if (fault === undefined) continue
      dispatchFaults.delete(key)
      await persistFault(fault)
    }
  }

  /** One engine-touching step at a time, process-wide — a refusal in front never poisons the line. */
  let chain = Promise.resolve()
  /** The discovery record's writer, serialized so two dispatches never interleave its bytes. */
  let discoveryQueue = Promise.resolve()
  let disposed = false
  let settingsRecord = null
  let settingsRead = false
  let engineModule = null

  const engineOf = async () => {
    if (engineModule === null) engineModule = await import(pathToFileURL(join(vendorRoot, 'dist', 'index.mjs')).href)
    return engineModule
  }

  /**
   * State this host's capability beside the line it drives (`<record>/meta/host.json`): the preflight
   * and the review plugins read a statement instead of guessing from an absence. A readable record
   * another host wrote stays on disk — this side never overwrites a word it did not spell — and a
   * forged `fork: true` under this host's own word (or a deleted file) is restored to what this host
   * can really do. A failed write is noted and retried on the next dispatch; the statement never
   * gates one.
   */
  async function stateHostCapability(root) {
    try {
      const engine = await engineOf()
      const file = join(root, engine.RECORD_DIR_NAME, 'meta', HOST_CAPABILITY_FILE)
      let current = null
      try {
        current = JSON.parse(await readFile(file, 'utf8'))
      } catch {
        current = null
      }
      if (!isForeignCapability(current) && !isSameCapability(current)) {
        await atomicWriteJson(file, HOST_CAPABILITY_RECORD)
      }
    } catch (error) {
      note({ action: 'host-capability-unstated', root, error: messageOf(error) })
    }
  }

  /**
   * Note one landed dispatch under its node's run list (`meta/sessions/<node>.json`) with the
   * session's real host word, the same note the host that minted the session writes. The note is
   * corroboration, never a gate: a refused write is logged and leaves the dispatch's own answer
   * standing, and a session already noted lands nothing (the engine dedupes by session id).
   */
  async function noteRunSession(handle, nodeId, session) {
    const sessionId = session?.sessionId
    if (typeof nodeId !== 'string' || nodeId.length === 0) return
    if (typeof sessionId !== 'string' || sessionId.length === 0) return
    const host = typeof session?.host === 'string' && session.host.length > 0 ? session.host : CONDUCT_DEFAULT_HOST
    try {
      await handle.sessions.note(nodeId, 'run', sessionId, host)
    } catch (error) {
      note({ action: 'run-note-unwritten', node: nodeId, session: sessionId, error: messageOf(error) })
    }
  }

  /** Note every dispatch one engine receipt landed: an advance answers a cell list, a dispatch one cell. */
  async function noteReceiptSessions(handle, receipt) {
    const cells = Array.isArray(receipt?.dispatches)
      ? receipt.dispatches
      : receipt?.node_id !== undefined
        ? [{ node_id: receipt.node_id, receipt: { session: receipt.session } }]
        : []
    for (const cell of cells) await noteRunSession(handle, cell?.node_id, cell?.receipt?.session)
  }

  async function persistFault({ root, node, cycle, code, detail, source, host }) {
    if (typeof root !== 'string' || root.length === 0 || typeof node !== 'string' || node.length === 0 || typeof cycle !== 'string' || cycle.length === 0) return
    try {
      const engine = await engineOf()
      if (typeof engine.recordRelayFault === 'function') {
        await engine.recordRelayFault(root, {
          node,
          cycle,
          code,
          ...(typeof detail === 'string' && detail.length > 0 ? { detail } : {}),
          source,
          ...(typeof host === 'string' && host.length > 0 ? { host } : {}),
        })
      }
    } catch {
      /* Fault persistence never breaks stop or recovery handling. */
    }
  }

  async function settingsOf() {
    if (settingsRead) return settingsRecord
    settingsRead = true
    try {
      settingsRecord = JSON.parse(await readFile(join(dataDir, CONDUCT_SETTINGS_FILE), 'utf8'))
    } catch {
      settingsRecord = null
    }
    return settingsRecord
  }

  const hostOf = async (override) => resolveConductHost({ env, record: await settingsOf(), override })

  function chained(step) {
    const mine = chain.then(step, step)
    chain = mine.then(() => undefined, () => undefined)
    return mine
  }

  /** The one no_cycle sentence the carrying verbs answer when the workspace runs no line. */
  const NO_LINE_DETAIL = 'no line is in service on this workspace'

  /** That sentence as the shaped refusal the four carrying verbs hand back. */
  function noLineRefused() {
    return { ok: false, code: 'no_cycle', detail: NO_LINE_DETAIL }
  }

  /** Keep missing selection and uncertain delivery distinguishable through the control plane. */
  function carryingRefusalOf(word) {
    return (error) => {
      const name = typeof error?.code === 'string' ? error.code : ''
      const code = name === 'outcome_unknown' || name === 'effort_required' || name.startsWith('codex-') ? name : word
      return refused(isModelRequiredFailure(error) ? 'model_required' : code, messageOf(error))
    }
  }

  /**
   * The conduct verbs' shared prelude: validate the root (and the verb's own required words, in
   * order), resolve the host, take the process chain, open the engine handle and read the line in
   * service — then hand the verb its own engine call and answer shaping. `step` gets the handle,
   * the line id and the chosen host; a workspace running no line answers `noLineOf(chosen)` (the
   * four carrying verbs share the one no_cycle refusal; `plan` shapes the plan reading instead),
   * and a throw inside the chain answers `refuseOf(error)`.
   */
  async function withLineHandle({ root, cycle, host, fields = [], refuseOf, noLineOf = noLineRefused }, step) {
    if (typeof root !== 'string' || root.length === 0) return refused('invalid_root')
    if (host != null && !isConductHost(host)) return refused('invalid_host')
    for (const [value, word] of fields) {
      if (typeof value !== 'string' || value.length === 0) return refused(word)
    }
    const chosen = await hostOf(host)
    const rootKey = projectKeyOf(root)
    return chained(async () => {
      try {
        const handle = await handleOf(root, rootKey, chosen)
        const line = await lineOf(handle, cycle)
        if (line === null) return noLineOf(chosen)
        return await step(handle, line, chosen)
      } catch (error) {
        return refuseOf(error)
      }
    })
  }

  /** One note in the sidecar's log: readable, one line, the fields a person needs to see what happened. */
  function note(event) {
    log({ event: 'conduct', at: nowSeconds(), pid: process.pid, ...event })
  }

  async function disabledOf() {
    if (typeof disabledPluginsOf !== 'function') return []
    try {
      const list = await disabledPluginsOf()
      return Array.isArray(list) ? list.filter((word) => typeof word === 'string' && word.length > 0) : []
    } catch {
      return []
    }
  }

  /**
   * One engine handle for one root, on one host: the executor injection is this module's whole
   * interest in it, and it registers every session at the mint — with the cell it works, so a knock
   * that arrives before any caller returns still has a table to land in.
   */
  async function handleOf(root, rootKey, host) {
    const engine = await engineOf()
    const disabled = await disabledOf()
    const handle = engine.open(root, {
      drivingHost: 'antigravity',
      executor: {
        dispatch: async (request) => {
          if (request.dryRun === true) return {}
          /* Every dispatch refusal lands its fault here, where the structured code is still in hand
           * — the engine keeps only the message when it turns a throw into a receipt failure, so
           * the closure is the one spot a fault record can carry its real classification. */
          const landFault = async (detail, code) => {
            const fault = {
              root,
              node: request.node,
              cycle: request.cycle,
              code,
              detail,
              source: 'dispatch',
              host: typeof request.host === 'string' && request.host.length > 0 ? request.host : host,
            }
            remember(dispatchFaults, cellKeyOf(rootKey, request.cycle, request.node), fault)
            await persistFault(fault)
            return new Error(detail)
          }
          let targetHost = host
          if (typeof request.host === 'string' && request.host.length > 0) {
            if (!isConductHost(request.host)) {
              throw await landFault(`unsupported conduct host "${request.host}" (this host supports ${CONDUCT_HOSTS.join(', ')})`, classifyFaultCode(undefined))
            }
            targetHost = request.host
          }
          if (targetHost === CONDUCT_DEFAULT_HOST) await stateHostCapability(root)
          const cell = cellKeyOf(rootKey, request.cycle, request.node)
          const woken = await reuseSession(root, cell, request, targetHost)
          if (woken !== null) return woken
          const opened = targetHost === 'codex'
            ? await codex.open({ ...request, cwd: root })
            : await openSession(root, request.prompt, request.model, request.effort, targetHost)
          if (!opened.ok) {
            const detail = opened.detail ?? opened.error ?? 'executor_failed'
            const err = await landFault(detail, classifyFaultCode(typeof opened.error === 'string' ? opened.error : undefined))
            if (typeof opened.error === 'string' && opened.error.length > 0) err.code = opened.error
            if (targetHost === 'codex' && opened.error === 'outcome_unknown') {
              // Core withdraws its claim on throw. Park the shared line before that happens.
              await handle.ledger.cycles.pause(request.cycle)
              note({ action: 'paused', cycle: request.cycle, node: request.node, host: targetHost, reason: opened.error })
            }
            throw err
          }
          if (targetHost === 'codex') return { sessionId: opened.sessionId, host: targetHost, pendingVisible: true }
          remember(cellSessions, cell, { sessionId: opened.sessionId, host: targetHost })
          await adopt(opened.sessionId, { root, cycle: request.cycle, node: request.node, host: targetHost, prompt: request.prompt, model: request.model, effort: request.effort })
          return { sessionId: opened.sessionId, host: targetHost }
        },
      },
      pluginsDir,
      ...(homeDir === undefined ? {} : { homeDir }),
      ...(disabled.length > 0 ? { disabledPlugins: disabled } : {}),
    })
    return handle
  }

  /**
   * The rework road's one reuse rule: a cell that already ran a full round keeps its session and
   * receives the new instruction there. A cell whose session never ran a round is empty — the probe's
   * hard boundary — so it answers `null` and the caller opens a fresh session instead.
   */
  async function reuseSession(root, cell, request, host) {
    if (host !== CONDUCT_DEFAULT_HOST) return null
    const known = cellSessions.get(cell)
    if (known === undefined) return null
    if (known.host !== host) return null
    if ((rounds.get(known.sessionId) ?? 0) < 1) return null
    const woken = await wakeSession(known.sessionId, request.prompt, host)
    if (!woken.ok) {
      note({ action: 'wake-refused', session: known.sessionId, cycle: request.cycle, node: request.node, error: woken.error ?? null })
      return null
    }
    await adopt(known.sessionId, { root, cycle: request.cycle, node: request.node, host, model: request.model, effort: request.effort, reused: true })
    note({ action: 'reused', session: known.sessionId, cycle: request.cycle, node: request.node, host })
    return { sessionId: known.sessionId, host }
  }

  /** Open one session on the chosen host; both roads answer the same `{ ok, sessionId | error }`. */
  async function openSession(root, prompt, model, effort, host) {
    const hasModel = typeof model === 'string' && model.length > 0
    const hasEffort = hasModel && typeof effort === 'string' && effort.trim().length > 0
    if (host === 'dsh') {
      const answer = await dsh.open({
        cwd: root,
        prompt,
        ...(hasModel ? { model } : {}),
        ...(hasEffort ? { effort: effort.trim() } : {}),
      })
      return answer.ok ? { ok: true, sessionId: answer.sessionId } : { ok: false, error: answer.code, detail: answer.detail }
    }
    if (executor === undefined) return { ok: false, error: 'executor_unavailable' }
    const answer = await executor.create({ project: root, prompt, model })
    return answer.ok && typeof answer.sessionId === 'string' && answer.sessionId.length > 0
      ? { ok: true, sessionId: answer.sessionId }
      : { ok: false, error: answer.error ?? 'executor_failed' }
  }

  /** Hand one already-running AG session its next instruction (local rework only). */
  async function wakeSession(sessionId, prompt, host) {
    if (host === 'dsh') return { ok: false, error: 'dsh_wake_removed' }
    if (executor === undefined) return { ok: false, error: 'executor_unavailable' }
    const answer = await executor.wake({ sessionId, prompt })
    return answer.ok ? { ok: true } : { ok: false, error: answer.error ?? 'wake_failed' }
  }

  /** Register one session: AG sessions join ownership/conduct-stop.json; DSH sessions are one-way baton-pass dispatches. */
  async function adopt(sessionId, { root, cycle, node, host, prompt, model, effort, reused }) {
    if (disposed) {
      note({ action: 'adopt-refused', session: sessionId, note: 'the sidecar is stopping: no session joins a table the callback record would have to name' })
      return
    }
    if (host === 'dsh') {
      if (!reused && registry !== undefined) {
        registry.registerProject(root)
        await registry.saveProjects()
      }
      return
    }
    ownership.set(sessionId, {
      root,
      ...(typeof cycle === 'string' && cycle.length > 0 ? { cycle } : {}),
      ...(typeof node === 'string' && node.length > 0 ? { node } : {}),
      ...(typeof model === 'string' && model.length > 0 ? { model } : {}),
      ...(typeof model === 'string' && model.length > 0 && typeof effort === 'string' && effort.trim().length > 0 ? { effort: effort.trim() } : {}),
      host,
    })
    if (!reused && registry !== undefined) {
      registry.registerProject(root)
      await registry.saveProjects()
      if (host === 'antigravity') {
        const session = {
          id: sessionId,
          project: root,
          state: 'running',
          createdAt: nowSeconds(),
          updatedAt: nowSeconds(),
          ...(typeof prompt === 'string' && prompt.length > 0 ? { lastPrompt: prompt } : {}),
        }
        registry.putSession(session)
        await registry.saveSessions()
      }
    }
    await publishDiscovery()
  }

  /**
   * Publish (or withdraw) the machine-local callback record. Written only while this process owns at
   * least one session — a record naming none would be noise the hook has to filter — and removed once
   * the last one leaves, so a machine that stopped driving publishes nothing.
   */
  async function publishDiscovery() {
    if (disposed || door === null) return
    const file = conductDiscoveryPath(dataDir)
    const sessions = [...ownership.keys()].sort()
    const previous = discoveryQueue
    const task = previous.catch(() => {}).then(async () => {
      if (disposed) return
      if (sessions.length === 0) {
        try {
          await unlink(file)
        } catch {
          /* already withdrawn */
        }
        return
      }
      const record = {
        kind: CONDUCT_DISCOVERY_KIND,
        protocolVersion: '1',
        pid: process.pid,
        host: door.host,
        port: door.port,
        path: CONDUCT_PATH,
        auth: 'bearer',
        token: door.token,
        sessions,
        startedAt: nowSeconds(),
      }
      await atomicWriteJson(file, record)
    })
    discoveryQueue = task
    try {
      await task
    } catch (error) {
      note({ action: 'discovery-not-written', error: messageOf(error) })
    }
  }

  /** The engine's own reading of one cell: in hand, walked, or nothing — plus the ticket on disk. */
  async function standingOf(handle, cycle, node) {
    try {
      return await handle.ledger.cycles.standing(cycle, node)
    } catch {
      return null
    }
  }

  /**
   * Settle the reported node when, and only when, the worker really handed a verdict in: the claim is
   * still in hand and a non-pending ticket is on disk. `conductor.close` is the engine's own settle
   * plus its applier steps with no session opened — the same call DSH's panel makes. Anything else
   * (no ticket, a `pending` one, a node already walked) settles nothing.
   */
  async function settleVerdict(handle, cycle, node) {
    if (typeof node !== 'string' || node.length === 0) return null
    const standing = await standingOf(handle, cycle, node)
    if (standing === null || standing.standing !== 'holding' || standing.signal === null) return null
    if (standing.signal.status === 'pending') return null
    try {
      await handle.conductor.close({ cycle, node })
      return standing.signal.status
    } catch (error) {
      note({ action: 'settle-refused', cycle, node, error: messageOf(error) })
      return null
    }
  }

  /** One optional bound selection (`model` + optional `effort` only beside `model`). */
  function boundSelectionFields(model, effort) {
    if (typeof model !== 'string' || model.length === 0) return {}
    const trimmedEffort = typeof effort === 'string' ? effort.trim() : ''
    return { model, ...(trimmedEffort.length > 0 ? { effort: trimmedEffort } : {}) }
  }

  function advanceSessions(receipt) {
    const sessions = []
    const pendingVisible = []
    for (const cell of receipt.dispatches) {
      const session = cell.receipt.session
      if (typeof session?.sessionId !== 'string' || !session.sessionId) continue
      sessions.push(session.sessionId)
      if (session.pendingVisible) pendingVisible.push({ node: cell.node_id, sessionId: session.sessionId })
    }
    return {
      sessions,
      ...(pendingVisible.length ? { pendingVisible } : {}),
      ...(receipt.failures?.length ? { failures: receipt.failures } : {}),
    }
  }

  /** Resolve each successor's own route. A finished session's selection belongs only to its retries. */
  async function carryLine(handle, cycle, rootKey) {
    const plan = await handle.conductor.next({ cycle })
    if (plan.action !== 'dispatch' && plan.action !== 'open_node') {
      return { carried: false, plan: plan.action }
    }
    const receipt = await handle.conductor.advance({ cycle })
    await restoreDispatchFaults(rootKey, cycle, receipt.failures)
    await noteReceiptSessions(handle, receipt)
    return { carried: true, plan: receipt.plan.action, ...advanceSessions(receipt) }
  }

  /**
   * One cell's bounded recovery: bring the dead session's claim down through the engine's own retry
   * verb, wait the backoff, then hand the same cell out again — the order `relay.ts:recoverCell`
   * walks, and the reason it is that order: a claim still on disk would answer `already_open`.
   */
  async function recoverCell({ root, rootKey, cycle, node, model, effort, host, summary }) {
    if (typeof node !== 'string' || node.length === 0) return { ok: true, action: 'wait', reason: 'no-cell' }
    const key = cellKeyOf(rootKey, cycle, node)
    const spent = retriesSpent.get(key) ?? 0
    if (spent >= retryLimit) {
      await persistFault({
        root,
        node,
        cycle,
        code: 'recovery-spent',
        detail: summary,
        source: 'recovery',
        host,
      })
      note({
        action: 'recovery-spent',
        cycle,
        node,
        attempts: spent,
        terminationReason: RETRYABLE_TERMINATION_REASON,
        error: summary,
        note: 'the cell gives up on this host after a bounded chain; nothing more is opened',
      })
      return { ok: true, action: 'refused', reason: 'recovery-spent', plan: 'dispatch' }
    }
    remember(retriesSpent, key, spent + 1)
    if (backoffMs > 0) await delay(backoffMs)
    /* One leaf step on the process chain: the claim comes down and the cell goes out again as one
     * act, so no other caller's `advance` can slip between the two and re-claim what this one handed
     * out. The wait above sits *outside* the chain on purpose — a backoff holds nothing else up. */
    return chained(async () => {
      const handle = await handleOf(root, rootKey, host)
      try {
        await handle.ledger.cycles.retry(cycle, node, { drop: true })
        const receipt = await handle.conductor.dispatch({ cycle, node, ...boundSelectionFields(model, effort) })
        await noteReceiptSessions(handle, receipt)
        note({
          action: 'recovered',
          cycle,
          node,
          attempt: spent + 1,
          limit: retryLimit,
          taken: receipt.action,
          session: receipt.session?.sessionId ?? null,
          terminationReason: RETRYABLE_TERMINATION_REASON,
        })
        return { ok: true, action: 'settled', reason: 'retry', attempt: spent + 1, session: receipt.session?.sessionId ?? null }
      } catch (error) {
        const detail = messageOf(error)
        await persistFault({
          root,
          node,
          cycle,
          code: classifyFaultCode(typeof error?.code === 'string' ? error.code : undefined),
          detail,
          source: 'recovery',
          host,
        })
        note({ action: 'recovery-refused', cycle, node, attempt: spent + 1, error: detail })
        return { ok: true, action: 'refused', reason: 'retry-refused', detail }
      }
    })
  }

  /**
   * Judge 1, the budget gate: terminal — the round was cut by a gate, so nothing settles and
   * nothing is retried (retrying would drive the cell straight back into that gate). The line
   * itself is parked, the engine's own bit for "claims and opens nothing new", and one readable
   * line says what happened.
   */
  async function haltJudge({ handle, cycle, sessionId, entry, reason, consume }) {
    await chained(async () => {
      try {
        await handle.ledger.cycles.pause(cycle)
      } catch (error) {
        note({ action: 'halt-pause-refused', cycle, error: messageOf(error) })
      }
    })
    await consume()
    note({
      action: 'halted',
      cycle,
      node: entry.node ?? null,
      session: sessionId,
      terminationReason: reason,
      note: 'the budget gate cut this round: the line is paused, the node is not settled, and no next leg opens',
    })
    return { ok: true, action: 'halted', reason: 'budget-gate', cycle, node: entry.node ?? null, plan: 'stop_pipeline' }
  }

  /**
   * Judge 2, the verdict: the ticket the worker filed is the round's result — settle it, then let
   * the plan say where the line goes. This is the one place the sidecar settles, and only on a
   * real ticket; the settle lands before the plan is read (reading first would hand the plan a
   * cell still in hand), and the settle and the step it earns are one chained act, so no other
   * caller's advance can slip between them and claim what this one just closed. Answers
   * `{ answer }` when this knock ends here; `{ settled, carried }` when the line still waits on
   * this cell and the wait or recovery judge takes over.
   */
  async function verdictJudge({ handle, cycle, sessionId, entry, consume }) {
    const { settled, carried } = await chained(async () => {
      const verdict = await settleVerdict(handle, cycle, entry.node)
      const step = await carryLine(handle, cycle, projectKeyOf(entry.root))
      return { settled: verdict, carried: step }
    })
    if (carried.carried) {
      await consume()
      const { sessions, pendingVisible, failures } = carried
      if (sessions.length === 0) {
        if (failures) return { answer: { ok: true, action: 'wait', plan: carried.plan, cycle, settled, failures } }
        note({ action: 'carried', cycle, session: sessionId, note: 'the plan moved and opened no session (a cell already out)' })
        return { answer: { ok: true, action: 'wait', plan: carried.plan, cycle, settled } }
      }
      return { answer: { ok: true, action: 'settled', plan: carried.plan, cycle, settled, sessions,
        ...(pendingVisible ? { pendingVisible } : {}), ...(failures ? { failures } : {}) } }
    }
    if (carried.plan === 'stop_pipeline' || carried.plan === 'ask_user' || carried.plan === 'no_cycle') {
      await consume()
      note({ action: 'parked', cycle, session: sessionId, plan: carried.plan })
      return { answer: { ok: true, action: 'settled', reason: carried.plan, plan: carried.plan, cycle, settled } }
    }
    return { settled, carried }
  }

  /**
   * Judge 3, the wait: the line still waits on this cell (a held cell without a verdict, a
   * `pending` ticket, a checkpoint gate) and the round ended without closing its node — the knock
   * is a wait, never a forced settle.
   */
  async function waitJudge({ cycle, reason, plan, settled, consume }) {
    await consume()
    return { ok: true, action: 'wait', plan, cycle, settled, reason: reason.length > 0 ? reason : 'no-verdict' }
  }

  /**
   * Judge 4, the recovery: `ERROR` is the one word that walks the bounded recovery chain here —
   * and only here, because a plan that asked for a step already closed the cell.
   */
  async function recoveryJudge({ cycle, entry, rootKey, summary, plan, settled, consume }) {
    const recovered = await recoverCell({
      root: entry.root,
      rootKey,
      cycle,
      node: entry.node,
      model: entry.model ?? null,
      effort: entry.effort ?? null,
      host: entry.host,
      summary,
    })
    /* A refused re-dispatch keeps the watch (a later knock judges again); a spent chain is the
     * cell's own end on this host, and nothing more arrives for that session. */
    if (recovered.reason !== 'retry-refused') await consume()
    return { ...recovered, cycle, plan, settled }
  }

  /** Read one line's id: the caller's own word, else the engine's "line in service" reading. */
  async function lineOf(handle, cycle) {
    if (typeof cycle === 'string' && cycle.length > 0) return cycle
    try {
      const current = await handle.ledger.cycles.current()
      return current === null ? null : String(current.id)
    } catch {
      return null
    }
  }

  return {
    /** The host a call runs on, read the one way every call reads it. */
    host: () => hostOf(null),

    /** Where this machine keeps the callback record (the hook's own reader points at the same file). */
    discoveryFile: () => conductDiscoveryPath(dataDir),

    /** The control plane's listen address and token: called once the port is known. */
    async publish({ port, host, token: doorToken }) {
      if (!Number.isInteger(port) || port < 1) return
      door = { port, host: typeof host === 'string' && host.length > 0 ? host : '127.0.0.1', token: doorToken ?? token ?? '' }
      await publishDiscovery()
    },

    /** The sessions this process owns, sorted — the ownership table the record publishes. */
    sessions: () => [...ownership.keys()].sort(),

    /** One session's cell, as the callback door reads it. */
    ownershipOf: (sessionId) => ownership.get(sessionId),

    /** Read the next step of one line: the engine's plan, nothing written. */
    async plan({ root, cycle, host } = {}) {
      return withLineHandle(
        {
          root,
          cycle,
          host,
          refuseOf: (error) => refused('plan-refused', messageOf(error)),
          noLineOf: (chosen) => ({ ok: true, word: 'plan', host: chosen, plan: { action: 'no_cycle' } }),
        },
        async (handle, line, chosen) => ({
          ok: true,
          word: 'plan',
          host: chosen,
          cycle: line,
          plan: await handle.conductor.next({ cycle: line }),
        }),
      )
    },

    /**
     * Carry one line one step — the start and the continue are this one word, because they are the
     * same act: claim the free slots, land the material, open one session per cell.
     */
    async advance({ root, cycle, model, effort, host } = {}) {
      return withLineHandle({ root, cycle, host, refuseOf: carryingRefusalOf('advance-refused') }, async (handle, line, chosen) => {
        const receipt = await handle.conductor.advance({
          cycle: line,
          ...boundSelectionFields(model, effort),
          ...(isConductHost(host) ? { host } : {}),
        })
        await restoreDispatchFaults(projectKeyOf(root), line, receipt.failures)
        await noteReceiptSessions(handle, receipt)
        const result = advanceSessions(receipt)
        const { sessions, failures = [] } = result
        if (!sessions.length && failures.length) {
          const details = failures.map((entry) => entry.error).filter((text) => typeof text === 'string' && text.length > 0)
          if (details.some((text) => text.startsWith('outcome_unknown:'))) return refused('outcome_unknown', details.join('; '))
          if (details.some(isModelRequiredFailure)) return refused('model_required', details.join('; '))
          if (details.some((text) => text.startsWith('effort_required:'))) return refused('effort_required', details.join('; '))
        }
        const hosts = new Set(receipt.dispatches.map((cell) => cell.receipt.session?.host).filter(isConductHost))
        return {
          ok: true,
          word: 'advance',
          host: hosts.size === 1 ? [...hosts][0] : chosen,
          cycle: receipt.cycle,
          pinned: [...receipt.pinned],
          ...result,
          plan: receipt.plan.action,
        }
      })
    },

    /**
     * Hand one cell out — the panel's own door for a single node, and the rework road: `rework: true`
     * puts the claim down first through the engine's retry verb (`cycles.retry --drop`), which is what
     * a cell whose session died needs before it can be handed out again.
     */
    async dispatchCell({ root, cycle, node, model, effort, host, rework } = {}) {
      return withLineHandle(
        { root, cycle, host, fields: [[node, 'invalid_node']], refuseOf: carryingRefusalOf('dispatch-refused') },
        async (handle, line, chosen) => {
          if (rework === true) await handle.ledger.cycles.retry(line, node, { drop: true })
          const receipt = await handle.conductor.dispatch({
            cycle: line,
            node,
            ...boundSelectionFields(model, effort),
            ...(isConductHost(host) ? { host } : {}),
          })
          await noteReceiptSessions(handle, receipt)
          return {
            ok: true,
            word: 'dispatch',
            host: receipt.session?.host ?? chosen,
            ...(receipt.session?.pendingVisible ? { pendingVisible: true } : {}),
            cycle: line,
            node: receipt.node_id,
            action: receipt.action,
            session: receipt.session?.sessionId ?? null,
          }
        },
      )
    },

    /** Park one line: the engine's explicit pause bit — it claims and opens nothing new, its holds settle. */
    async pause({ root, cycle } = {}) {
      return withLineHandle({ root, cycle, host: null, refuseOf: (error) => refused('pause-refused', messageOf(error)) }, async (handle, line, chosen) => {
        await handle.ledger.cycles.pause(line)
        note({ action: 'paused', cycle: line, root })
        return { ok: true, word: 'pause', cycle: line, host: chosen }
      })
    },

    /** Take one line off pause. */
    async resume({ root, cycle } = {}) {
      return withLineHandle({ root, cycle, host: null, refuseOf: (error) => refused('resume-refused', messageOf(error)) }, async (handle, line, chosen) => {
        await handle.ledger.cycles.resume(line)
        return { ok: true, word: 'resume', cycle: line, host: chosen }
      })
    },

    /**
     * Judge one `Stop` knock. The two gates come first and neither is loosened: a session this process
     * never opened is `ignored` (the strict filter), and a stop with background work still out
     * (`fullyIdle !== true`) is `ignored` too, with the watch kept — the round's true end is the fully
     * idle stop that follows it.
     */
    async stopNotice(notice = {}) {
      const sessionId = typeof notice.sessionId === 'string' ? notice.sessionId : ''
      if (sessionId.length === 0) return { ok: false, action: 'ignored', reason: 'bad-request' }
      const entry = ownership.get(sessionId)
      if (entry === undefined) {
        note({ action: 'stop-ignored', session: sessionId, reason: 'session-not-registered' })
        return { ok: true, action: 'ignored', reason: 'session-not-registered' }
      }
      if (notice.fullyIdle !== true) {
        note({ action: 'stop-ignored', session: sessionId, cycle: entry.cycle ?? null, reason: 'not-fully-idle' })
        return { ok: true, action: 'ignored', reason: 'not-fully-idle' }
      }
      /* A registered, fully idle knock is a finished round: the rework reuse rule counts it here, and
       * nowhere else — a session that never reached this line is empty and stays unusable. */
      remember(rounds, sessionId, (rounds.get(sessionId) ?? 0) + 1)
      const reason = typeof notice.terminationReason === 'string' ? notice.terminationReason : ''
      const summary = typeof notice.error === 'string' ? notice.error.slice(0, 400) : ''
      if (reason.length > 0) {
        note({
          action: 'stop',
          session: sessionId,
          cycle: entry.cycle ?? null,
          node: entry.node ?? null,
          terminationReason: reason,
          retriable: reason === RETRYABLE_TERMINATION_REASON ? 'yes' : 'no',
          error: summary,
        })
      }
      const rootKey = projectKeyOf(entry.root)
      /* The notice is consumed unless the judge refused: `adopt` may write a fresh entry for the very
       * same session id (a rework that reuses it), and that entry is the live watch — so the seat this
       * knock judged is dropped by identity, never by id, and the callback record is rewritten in the
       * same breath so the hook never routes to a session this process has let go. */
      const consume = async () => {
        if (ownership.get(sessionId) === entry) ownership.delete(sessionId)
        await publishDiscovery()
      }
      try {
        const handle = await handleOf(entry.root, rootKey, entry.host)
        const cycle = await lineOf(handle, entry.cycle)
        if (cycle === null) {
          await consume()
          return { ok: true, action: 'ignored', reason: 'no-line' }
        }
        const judging = { handle, cycle, sessionId, entry, rootKey, reason, summary, consume }
        /* The gates stay in order: the budget gate is terminal and comes first, then the verdict
         * (settle first, then the plan read), then — only when the line still waits on this cell —
         * the recovery word or the plain wait. */
        if (reason === TERMINAL_CUSTOM_HOOK) return await haltJudge(judging)
        const judged = await verdictJudge(judging)
        if (judged.answer !== undefined) return judged.answer
        if (reason === RETRYABLE_TERMINATION_REASON) {
          return await recoveryJudge({ ...judged, cycle, entry, rootKey, summary, plan: judged.carried.plan, consume })
        }
        return await waitJudge({ cycle, reason, plan: judged.carried.plan, settled: judged.settled, consume })
      } catch (error) {
        const detail = messageOf(error)
        await persistFault({
          root: entry.root,
          node: entry.node,
          cycle: entry.cycle,
          code: classifyFaultCode(typeof error?.code === 'string' ? error.code : undefined),
          detail,
          source: 'stop-bridge',
          host: entry.host,
        })
        note({ action: 'stop-failed', session: sessionId, cycle: entry.cycle ?? null, error: detail })
        return { ok: true, action: 'refused', reason: 'judge-failed', detail }
      }
    },

    /** Withdraw the callback record and forget the table: the sidecar's clean stop. */
    async dispose() {
      if (disposed) return
      /* One chained act may still be landing — a stopNotice judge settling and carrying, a dispatch
       * adopting its session. Let the queue drain before the tables drop, so a landing verdict can
       * neither re-adopt a session into a table this process is forgetting nor open a session the
       * record no longer names; `adopt` still refuses any latecomer, and this drain is the common
       * case. The chain never rejects (every step is wrapped), so the await is safe. */
      await chain
      disposed = true
      ownership.clear()
      cellSessions.clear()
      rounds.clear()
      retriesSpent.clear()
      /* A write already queued still lands before the unlink, so the record is never resurrected by
       * a dispatch that finished while the process was stopping. */
      try {
        await discoveryQueue
      } catch {
        /* a failed write has already been noted */
      }
      try {
        await unlink(conductDiscoveryPath(dataDir))
      } catch {
        /* nothing was published */
      }
    },
  }
}
