import { existsSync, watch as watchFs } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { resolveTranscriptPath } from './ui-transcript.mjs'

/**
 * Reactive change hub for the Antigravity sidecar UI face.
 *
 * Mirrors `dsh-superworker/src/host/pump.ts` on the backend:
 * - `.superworker/` is watched with `fs.watch(..., { recursive: true })`
 * - watched `transcript.jsonl` files (and active/recent parent transcripts for subagent discovery)
 *   are watched via their parent `logs/` directories (safe for create/truncate/atomic replace)
 * - `~/.gemini/config/projects/` is watched with `fs.watch`
 * - sidecar writes and `Stop` hooks call `stir*()` directly
 *
 * Transport to the webview uses bounded long-polling (`waitForChanges`): `sidecar_sdk` buffers full
 * `Response` objects and does not expose `req`/`res`/`AbortSignal`, so SSE/WS are unavailable, while
 * our probe confirmed the host gateway forwards 35s+ holds concurrently with zero blocking.
 *
 * The one genuine host constraint is `ListConversations` (`runState` of main sessions): Antigravity
 * exposes no session-state push event, so the hub polls LS conservatively (`LS_POLL_MS = 3_000`)
 * ONLY while at least one long-poll waiter is active, and stops the timer the instant the last
 * waiter finishes.
 */

export const COALESCE_MS = 120
export const DEFAULT_HOLD_TIMEOUT_MS = 25_000
export const MAX_HOLD_TIMEOUT_MS = 30_000
export const LS_POLL_MS = 3_000
export const IDLE_WATCHER_TTL_MS = 60_000
const MAX_PARENT_WATCHERS = 32
const RECORD_DIR_NAME = '.superworker'

function clampTimeoutMs(raw) {
  const value = Number(raw)
  if (!Number.isFinite(value)) return DEFAULT_HOLD_TIMEOUT_MS
  return Math.max(0, Math.min(MAX_HOLD_TIMEOUT_MS, Math.floor(value)))
}

function parseSeq(raw) {
  if (raw === undefined || raw === null || raw === '') return null
  const value = Number(raw)
  return Number.isInteger(value) && value >= 0 ? value : null
}

function parseWatchedIds(raw) {
  if (Array.isArray(raw)) {
    return [...new Set(raw.filter((id) => typeof id === 'string' && id.length > 0))]
  }
  if (typeof raw !== 'string' || raw.length === 0) return []
  return [...new Set(raw.split(',').map((id) => id.trim()).filter((id) => id.length > 0))]
}

function parseEventsCursor(raw) {
  const out = Object.create(null)
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      const seq = parseSeq(value)
      if (key.length > 0 && seq !== null) out[key] = seq
    }
    return out
  }
  if (typeof raw !== 'string' || raw.length === 0) return out
  for (const part of raw.split(',')) {
    const colon = part.lastIndexOf(':')
    if (colon <= 0) continue
    const id = part.slice(0, colon).trim()
    const seq = parseSeq(part.slice(colon + 1).trim())
    if (id.length > 0 && seq !== null) out[id] = seq
  }
  return out
}

function safeCloseWatcher(watcher) {
  if (!watcher) return
  try {
    watcher.close()
  } catch {
    /* best-effort close */
  }
}

export function createUiChanges({
  projectsDir,
  appDataDir,
  homeDir,
  env = process.env,
  readSessionsSnapshot,
  coalesceMs = COALESCE_MS,
  lsPollMs = LS_POLL_MS,
  idleTtlMs = IDLE_WATCHER_TTL_MS,
  watchImpl = watchFs,
} = {}) {
  const resolvedAppDataDir = typeof appDataDir === 'string' && appDataDir.length > 0
    ? appDataDir
    : (typeof env.ANTIGRAVITY_APP_DATA_DIR === 'string' && env.ANTIGRAVITY_APP_DATA_DIR.length > 0
      ? env.ANTIGRAVITY_APP_DATA_DIR
      : join(homeDir ?? env.HOME ?? env.USERPROFILE ?? homedir(), '.gemini', 'antigravity'))

  let disposed = false
  let workspacesSeq = 0
  let sessionsSeq = 0
  let lastSessionsSig = null
  let lastSessionsPayload = null
  let sessionsInFlight = null
  let sessionsQueued = false
  let lsTimer = null
  let parentCandidateIds = new Set()

  const waiters = new Set()
  const rootEntries = new Map()       // root -> { seq, watcher, watcherMode, timer, idleTimer }
  const transcriptEntries = new Map() // id   -> { seq, watcher, watcherMode, timer, idleTimer, isParent }
  let projectsWatcher = null
  let projectsTimer = null

  function clearTimer(timer) {
    if (timer !== null && timer !== undefined) clearTimeout(timer)
  }

  function wakeAll() {
    if (waiters.size === 0) return
    for (const waiter of [...waiters]) waiter.check()
  }

  function scheduleCoalesced(getTimer, setTimer, fn) {
    if (disposed || getTimer() !== null) return
    const timer = setTimeout(() => {
      setTimer(null)
      if (!disposed) fn()
    }, coalesceMs)
    timer.unref?.()
    setTimer(timer)
  }

  /* ---- projects directory (~/.gemini/config/projects) ---- */

  function armProjectsWatcher() {
    if (disposed || projectsWatcher !== null || typeof projectsDir !== 'string' || projectsDir.length === 0) return
    try {
      if (!existsSync(projectsDir)) return
      const watcher = watchImpl(projectsDir, () => {
        scheduleCoalesced(() => projectsTimer, (t) => { projectsTimer = t }, () => {
          workspacesSeq += 1
          wakeAll()
        })
      })
      watcher.on?.('error', () => {
        safeCloseWatcher(projectsWatcher)
        projectsWatcher = null
      })
      watcher.unref?.()
      projectsWatcher = watcher
    } catch {
      projectsWatcher = null
    }
  }

  function disarmProjectsWatcher() {
    safeCloseWatcher(projectsWatcher)
    projectsWatcher = null
    clearTimer(projectsTimer)
    projectsTimer = null
  }

  function stirWorkspaces() {
    if (disposed) return
    if (waiters.size > 0) armProjectsWatcher()
    workspacesSeq += 1
    wakeAll()
  }

  /* ---- workspace record tree (<root>/.superworker) ---- */

  function hasActiveRootWaiter(root) {
    for (const waiter of waiters) {
      if (waiter.root === root) return true
    }
    return false
  }

  function disarmRootWatcher(entry) {
    safeCloseWatcher(entry.watcher)
    entry.watcher = null
    entry.watcherMode = null
    clearTimer(entry.timer)
    entry.timer = null
  }

  function armRootWatcher(root, entry) {
    if (disposed || typeof root !== 'string' || root.length === 0) return
    const recordDir = join(root, RECORD_DIR_NAME)
    const desiredMode = existsSync(recordDir) ? 'records' : (existsSync(root) ? 'root' : null)
    if (desiredMode === null) {
      disarmRootWatcher(entry)
      return
    }
    if (entry.watcher !== null && entry.watcherMode === desiredMode) return
    disarmRootWatcher(entry)
    try {
      const target = desiredMode === 'records' ? recordDir : root
      const options = desiredMode === 'records' ? { recursive: true } : {}
      const watcher = watchImpl(target, options, (_eventType, filename) => {
        if (desiredMode === 'root' && typeof filename === 'string' && filename.length > 0 && filename !== RECORD_DIR_NAME) {
          return
        }
        scheduleCoalesced(() => entry.timer, (t) => { entry.timer = t }, () => {
          if (desiredMode === 'root' && existsSync(recordDir)) armRootWatcher(root, entry)
          entry.seq += 1
          wakeAll()
        })
      })
      watcher.on?.('error', () => {
        disarmRootWatcher(entry)
      })
      watcher.unref?.()
      entry.watcher = watcher
      entry.watcherMode = desiredMode
    } catch {
      disarmRootWatcher(entry)
    }
  }

  function touchRoot(root) {
    let entry = rootEntries.get(root)
    if (!entry) {
      entry = { seq: 0, watcher: null, watcherMode: null, timer: null, idleTimer: null }
      rootEntries.set(root, entry)
    }
    clearTimer(entry.idleTimer)
    entry.idleTimer = null
    armRootWatcher(root, entry)
    return entry
  }

  function scheduleRootIdleCleanup(root) {
    const entry = rootEntries.get(root)
    if (!entry || entry.idleTimer !== null || hasActiveRootWaiter(root)) return
    const timer = setTimeout(() => {
      entry.idleTimer = null
      if (hasActiveRootWaiter(root)) return
      disarmRootWatcher(entry)
      rootEntries.delete(root)
    }, idleTtlMs)
    timer.unref?.()
    entry.idleTimer = timer
  }

  function stirRoot(root) {
    if (disposed) return
    if (typeof root !== 'string' || root.length === 0) {
      for (const [key, entry] of rootEntries) {
        if (hasActiveRootWaiter(key)) armRootWatcher(key, entry)
        entry.seq += 1
      }
      wakeAll()
      return
    }
    const existing = rootEntries.get(root)
    if (!existing) return
    if (hasActiveRootWaiter(root)) armRootWatcher(root, existing)
    existing.seq += 1
    wakeAll()
    scheduleRootIdleCleanup(root)
  }

  /* ---- transcript.jsonl watchers (watched sessions + active/recent parents) ---- */

  function hasActiveTranscriptWaiter(id) {
    for (const waiter of waiters) {
      if (waiter.watched.includes(id)) return true
    }
    return false
  }

  function disarmTranscriptWatcher(entry) {
    safeCloseWatcher(entry.watcher)
    entry.watcher = null
    entry.watcherMode = null
    clearTimer(entry.timer)
    entry.timer = null
  }

  function armTranscriptWatcher(id, entry) {
    if (disposed) return
    const file = resolveTranscriptPath(id, resolvedAppDataDir)
    if (file === null) return
    const logsDir = dirname(file)
    const convDir = dirname(dirname(logsDir))
    const desiredMode = existsSync(logsDir) ? 'logs' : (existsSync(convDir) ? 'conv' : null)
    if (desiredMode === null) {
      disarmTranscriptWatcher(entry)
      return
    }
    if (entry.watcher !== null && entry.watcherMode === desiredMode) return
    disarmTranscriptWatcher(entry)
    try {
      const target = desiredMode === 'logs' ? logsDir : convDir
      const options = desiredMode === 'conv' ? { recursive: true } : {}
      const watcher = watchImpl(target, options, (_eventType, filename) => {
        if (desiredMode === 'logs' && typeof filename === 'string' && filename.length > 0 && filename !== 'transcript.jsonl') {
          return
        }
        if (desiredMode === 'conv' && typeof filename === 'string' && filename.length > 0 && !filename.includes('transcript.jsonl') && !filename.includes('logs')) {
          return
        }
        scheduleCoalesced(() => entry.timer, (t) => { entry.timer = t }, () => {
          if (desiredMode === 'conv' && existsSync(logsDir)) armTranscriptWatcher(id, entry)
          entry.seq += 1
          if (entry.isParent) void refreshSessions()
          wakeAll()
        })
      })
      watcher.on?.('error', () => {
        disarmTranscriptWatcher(entry)
      })
      watcher.unref?.()
      entry.watcher = watcher
      entry.watcherMode = desiredMode
    } catch {
      disarmTranscriptWatcher(entry)
    }
  }

  function touchTranscript(id, { isParent = false } = {}) {
    let entry = transcriptEntries.get(id)
    if (!entry) {
      entry = { seq: 0, watcher: null, watcherMode: null, timer: null, idleTimer: null, isParent: false }
      transcriptEntries.set(id, entry)
    }
    if (isParent) entry.isParent = true
    clearTimer(entry.idleTimer)
    entry.idleTimer = null
    armTranscriptWatcher(id, entry)
    return entry
  }

  function scheduleTranscriptIdleCleanup(id) {
    const entry = transcriptEntries.get(id)
    if (!entry || entry.idleTimer !== null) return
    if (hasActiveTranscriptWaiter(id) || (entry.isParent && waiters.size > 0 && parentCandidateIds.has(id))) return
    const timer = setTimeout(() => {
      entry.idleTimer = null
      if (hasActiveTranscriptWaiter(id) || (entry.isParent && waiters.size > 0 && parentCandidateIds.has(id))) return
      disarmTranscriptWatcher(entry)
      transcriptEntries.delete(id)
    }, idleTtlMs)
    timer.unref?.()
    entry.idleTimer = timer
  }

  function syncParentWatchers(sessionsPayload) {
    const nextParents = new Set()
    const ids = Array.isArray(sessionsPayload?.ids) ? sessionsPayload.ids : []
    const byId = sessionsPayload?.byId && typeof sessionsPayload.byId === 'object' ? sessionsPayload.byId : {}
    for (const id of ids) {
      if (nextParents.size >= MAX_PARENT_WATCHERS) break
      if (byId[id]?.running === true && resolveTranscriptPath(id, resolvedAppDataDir) !== null) {
        nextParents.add(id)
      }
    }
    const nowMs = Date.now()
    for (const id of ids) {
      if (nextParents.size >= MAX_PARENT_WATCHERS) break
      if (nextParents.has(id) || resolveTranscriptPath(id, resolvedAppDataDir) === null) continue
      const rawUpdated = byId[id]?.updatedAt
      const updatedMs = typeof rawUpdated === 'string' ? Date.parse(rawUpdated) : NaN
      if (Number.isFinite(updatedMs) && nowMs - updatedMs <= 10 * 60_000) {
        nextParents.add(id)
      }
    }
    const prevParents = parentCandidateIds
    parentCandidateIds = nextParents
    if (waiters.size > 0) {
      for (const id of nextParents) touchTranscript(id, { isParent: true })
    }
    for (const id of prevParents) {
      if (!nextParents.has(id)) {
        const entry = transcriptEntries.get(id)
        if (entry) {
          entry.isParent = false
          scheduleTranscriptIdleCleanup(id)
        }
      }
    }
  }

  /* ---- LS ListConversations (conservative poll ONLY while waiters > 0) ---- */

  function seedSessions(snapshot) {
    if (disposed || !snapshot || typeof snapshot !== 'object') return false
    const sig = JSON.stringify(snapshot)
    syncParentWatchers(snapshot)
    if (lastSessionsSig === null) {
      lastSessionsSig = sig
      lastSessionsPayload = snapshot
      if (sessionsSeq === 0) sessionsSeq = 1
      return false
    }
    if (sig !== lastSessionsSig) {
      lastSessionsSig = sig
      lastSessionsPayload = snapshot
      sessionsSeq += 1
      wakeAll()
      return true
    }
    return false
  }

  function refreshSessions() {
    if (disposed || typeof readSessionsSnapshot !== 'function') return Promise.resolve(false)
    if (sessionsInFlight !== null) {
      sessionsQueued = true
      return sessionsInFlight
    }
    const run = (async () => {
      try {
        const snapshot = await readSessionsSnapshot()
        return seedSessions(snapshot)
      } catch {
        return false
      } finally {
        sessionsInFlight = null
        if (sessionsQueued && !disposed) {
          sessionsQueued = false
          void refreshSessions()
        }
      }
    })()
    sessionsInFlight = run
    return run
  }

  function ensureLsTimer() {
    if (disposed || lsTimer !== null || waiters.size === 0 || typeof readSessionsSnapshot !== 'function') return
    if (lsPollMs <= 0) return
    lsTimer = setInterval(() => {
      if (waiters.size === 0) {
        stopLsTimer()
        return
      }
      void refreshSessions()
    }, lsPollMs)
    lsTimer.unref?.()
  }

  function stopLsTimer() {
    if (lsTimer !== null) {
      clearInterval(lsTimer)
      lsTimer = null
    }
  }

  function stirSessions() {
    if (disposed) return
    if (typeof readSessionsSnapshot === 'function') {
      void refreshSessions()
    } else {
      sessionsSeq += 1
      wakeAll()
    }
  }

  /* ---- cursor & diff computation ---- */

  function currentCursor(root, watched) {
    const events = Object.create(null)
    for (const id of watched) {
      const entry = transcriptEntries.get(id)
      events[id] = entry ? entry.seq : 0
    }
    const rootEntry = root.length > 0 ? rootEntries.get(root) : undefined
    return {
      frame: rootEntry ? rootEntry.seq : 0,
      sessions: sessionsSeq,
      workspaces: workspacesSeq,
      events,
    }
  }

  function diffSince(cursor, since) {
    const frame = since.frame !== null && cursor.frame !== since.frame
    const sessions = since.sessions !== null && cursor.sessions !== since.sessions
    const workspaces = since.workspaces !== null && cursor.workspaces !== since.workspaces
    const events = []
    for (const [id, seq] of Object.entries(cursor.events)) {
      if (Object.prototype.hasOwnProperty.call(since.events, id) && since.events[id] !== seq) {
        events.push(id)
      }
    }
    return {
      changed: { frame, sessions, workspaces, events },
      hasChange: frame || sessions || workspaces || events.length > 0,
    }
  }

  function anyBaselineMissing(root, watched, since) {
    if (root.length > 0 && since.frame === null) return true
    if (since.sessions === null || since.workspaces === null) return true
    for (const id of watched) {
      if (!Object.prototype.hasOwnProperty.call(since.events, id)) return true
    }
    return false
  }

  async function waitForChanges({
    root = '',
    watched = [],
    frame = null,
    sessions = null,
    workspaces = null,
    events = null,
    timeoutMs = DEFAULT_HOLD_TIMEOUT_MS,
  } = {}) {
    const safeRoot = typeof root === 'string' ? root : ''
    const safeWatched = parseWatchedIds(watched)
    const since = {
      frame: parseSeq(frame),
      sessions: parseSeq(sessions),
      workspaces: parseSeq(workspaces),
      events: parseEventsCursor(events),
    }
    const waitMs = clampTimeoutMs(timeoutMs)

    if (disposed) {
      const cursor = currentCursor(safeRoot, safeWatched)
      return { cursor, changed: { frame: false, sessions: false, workspaces: false, events: [] }, timeout: false }
    }

    armProjectsWatcher()
    if (safeRoot.length > 0) touchRoot(safeRoot)
    for (const id of safeWatched) touchTranscript(id)

    const initialCursor = currentCursor(safeRoot, safeWatched)
    const initialDiff = diffSince(initialCursor, since)
    if (anyBaselineMissing(safeRoot, safeWatched, since) || initialDiff.hasChange || waitMs === 0) {
      if (lastSessionsPayload !== null) syncParentWatchers(lastSessionsPayload)
      return {
        cursor: initialCursor,
        changed: initialDiff.changed,
        timeout: false,
      }
    }

    return new Promise((resolveWait) => {
      let settled = false
      let timer = null
      const finish = (timeout) => {
        if (settled) return
        settled = true
        clearTimer(timer)
        waiters.delete(waiter)
        if (waiters.size === 0) stopLsTimer()
        if (safeRoot.length > 0) scheduleRootIdleCleanup(safeRoot)
        for (const id of safeWatched) scheduleTranscriptIdleCleanup(id)
        const cursor = currentCursor(safeRoot, safeWatched)
        const diff = diffSince(cursor, since)
        resolveWait({ cursor, changed: diff.changed, timeout })
      }
      const waiter = {
        root: safeRoot,
        watched: safeWatched,
        check() {
          const cursor = currentCursor(safeRoot, safeWatched)
          if (diffSince(cursor, since).hasChange) finish(false)
        },
        close() {
          finish(false)
        },
      }
      waiters.add(waiter)
      ensureLsTimer()
      timer = setTimeout(() => finish(true), waitMs)
      timer.unref?.()
    })
  }

  function dispose() {
    if (disposed) return
    disposed = true
    stopLsTimer()
    disarmProjectsWatcher()
    for (const entry of rootEntries.values()) {
      disarmRootWatcher(entry)
      clearTimer(entry.idleTimer)
    }
    rootEntries.clear()
    for (const entry of transcriptEntries.values()) {
      disarmTranscriptWatcher(entry)
      clearTimer(entry.idleTimer)
    }
    transcriptEntries.clear()
    for (const waiter of [...waiters]) waiter.close()
    waiters.clear()
  }

  return {
    waitForChanges,
    seedSessions,
    stirRoot,
    stirSessions,
    stirWorkspaces,
    dispose,
    /* Exposed for tests and diagnostics */
    activeWaiters: () => waiters.size,
    lsTimerActive: () => lsTimer !== null,
  }
}
