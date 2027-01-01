import { createHash } from 'node:crypto'
import { readdir, readFile, stat } from 'node:fs/promises'
import http from 'node:http'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createModelCatalogReader, modelRoutesFromCatalog } from './model-catalog.mjs'
import { projectKeyOf, nowSeconds } from './registry.mjs'
import { projectFolderUri } from './sidecar-util.mjs'
import { booleanField, createUiPrefsStore } from './ui-prefs-store.mjs'
import { createRecordReader } from './ui-reading.mjs'
import { createWordsFace } from './ui-words.mjs'
import { createSessionDoors } from './ui-doors.mjs'
import { createTranscriptReader } from './ui-transcript.mjs'
import { createUiChanges } from './ui-changes.mjs'
import { hostsProbe as defaultHostsProbe } from './hosts-probe.mjs'
import { THEME_STYLESHEET } from './ui-theme.mjs'

/**
 * The native Web UI's one protocol face: one (method, pathname, query, body) in, one `{ status,
 * contentType, body }` out. The standalone loopback server in `main.mjs` and the `sidecar_sdk`
 * adapter both drive this one place, so the page a webview renders and the page a test reads are
 * the same bytes.
 *
 * The face serves three things: the two entry pages (`/` aux pane, `/full` sidebar — one document,
 * both entrances), the static half (the vendored standalone panel, the theme bridge, this road's
 * own browser shell), and the JSON API the shell calls — the five-record frame with its
 * directory-change version, the workspace list, the panel's own preferences, and the fixed
 * record-write doors. No route takes a word line from the browser: every write names an action the
 * backend composes, the way the DSH host's endpoints do.
 */

const MAX_BODY_BYTES = 1_000_000

/**
 * Hot-read `requireExplicitModel` from `<dataDir>/ui-prefs.json` on each inbound request.
 * Defaults to `true` when absent, unreadable, or carrying a non-boolean value.
 */
export function readRequireExplicitModelPrefSync(dataDir) {
  if (typeof dataDir !== 'string' || dataDir.length === 0) return true
  return booleanField(createUiPrefsStore(join(dataDir, 'ui-prefs.json')).readSync().fields, 'requireExplicitModel', true)
}

/** The entry pages, aux pane first. The sidecar declares both in `sidecar.json`. */
export const UI_PAGES = ['/', '/full']

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
}

function json(body, status = 200) {
  return { status, contentType: 'application/json; charset=utf-8', body: `${JSON.stringify(body)}\n` }
}

const ok = (body) => json({ ok: true, ...body })
const fail = (status, error) => json({ ok: false, error }, status)

/** The one outcome exit the write routes share: the words layer's answer as the road's own JSON. */
const outcomeOf = (outcome) => ({ status: 200, contentType: CONTENT_TYPES['.json'], body: `${JSON.stringify(outcome)}\n` })

function htmlOf() {
  return { status: 200, contentType: CONTENT_TYPES['.html'], body: `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Superworker</title>
<script src="/preload.js"></script>
<link rel="stylesheet" href="/theme.css">
<link rel="stylesheet" href="/app.css">
</head>
<body>
<div id="superworker-root"></div>
<script src="/app.js"></script>
<script src="/theme-polarity.js"></script>
<script src="/shell.js"></script>
</body>
</html>
` }
}

/** The standalone stand-in for the host's own `/preload.js`: same path, a no-op body, so the page
 * this road serves never carries a failing request. The sidecar_sdk road serves the host's real one. */
const PRELOAD_STUB = '/* served by the sidecar host when this page runs inside Antigravity */\n'

function extOf(path) {
  const dot = path.lastIndexOf('.')
  return dot === -1 ? '' : path.slice(dot)
}

/** One vendored static file with its ETag: hashed on load and refreshed when mtime/size changes. */
function createStaticFile(name) {
  let cache = null
  return {
    async answer(headers) {
      const info = await stat(name)
      if (cache === null || cache.mtimeMs !== info.mtimeMs || cache.size !== info.size) {
        const bytes = await readFile(name)
        cache = {
          mtimeMs: info.mtimeMs,
          size: info.size,
          bytes,
          etag: `"${createHash('sha256').update(bytes).digest('hex')}"`,
        }
      }
      if (typeof headers?.['if-none-match'] === 'string' && headers['if-none-match'].trim() === cache.etag) {
        return { status: 304, contentType: CONTENT_TYPES[extOf(name)] ?? 'application/octet-stream', body: '' }
      }
      return {
        status: 200,
        contentType: CONTENT_TYPES[extOf(name)] ?? 'application/octet-stream',
        body: cache.bytes,
        headers: { ETag: cache.etag },
      }
    },
  }
}

function titleOf(path) {
  const name = basename(path)
  return name.length > 0 ? name : path
}

async function readAgProjects(dir) {
  if (!dir) return []
  let entries
  try {
    entries = await readdir(dir)
  } catch {
    return []
  }
  const out = []
  for (const name of entries) {
    if (!name.endsWith('.json')) continue
    let parsed
    try {
      parsed = JSON.parse(await readFile(join(dir, name), 'utf8'))
    } catch {
      continue
    }
    if (!parsed || typeof parsed !== 'object' || parsed.sidecar) continue
    const resources = parsed.projectResources?.resources
    if (!Array.isArray(resources)) continue
    for (const res of resources) {
      const uri = projectFolderUri(res)
      if (!uri?.startsWith('file://')) continue
      let path
      try {
        path = fileURLToPath(uri)
      } catch {
        continue
      }
      if (path.length > 3) path = path.replace(/[\\/]+$/, '')
      const title = typeof parsed.name === 'string' && parsed.name.trim().length > 0
        ? parsed.name.trim()
        : titleOf(path)
      out.push({ path, title })
    }
  }
  return out
}

const sidecarDir = dirname(fileURLToPath(import.meta.url))

/**
 * The UI face of one sidecar. `prefsOf` hands the panel's own disabled-plugin list to the words and
 * doors faces at call time; the preferences document itself lives in the data directory the way the
 * registries do — machine-local, never inside a workspace's records.
 */
function nonEmptyText(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined
}

const SUBAGENT_ACTIVE_MS = 120_000
const RECENT_PARENT_MS = 10 * 60_000
const MAX_SUBAGENT_PARENTS = 32

function parsedTimeMs(value) {
  if (typeof value !== 'string' || value.length === 0) return undefined
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : undefined
}

function firstPromptLine(prompt) {
  const text = nonEmptyText(prompt)
  if (text === undefined) return undefined
  const line = text.split(/\r?\n/, 1)[0]?.trim()
  if (!line) return undefined
  return line.length > 120 ? `${line.slice(0, 117)}...` : line
}

function runningFromRunState(runState) {
  if (typeof runState !== 'string' || runState.length === 0) return undefined
  const phase = runState.toUpperCase().replace(/^RUN_STATE_/, '')
  if (phase.startsWith('RUN') || phase.startsWith('CANCELL')) return true
  if (phase.startsWith('IDLE') || phase.startsWith('STOP')) return false
  return undefined
}

/**
 * The alive ids off one LS listing: the conversations whose run state names an agent at work right
 * now, read with the same id and run-state chains the sessions answer reads, deduped. The caller
 * hands the strict listing — `null` stays `null` (the host cannot say), a real answer folds to the
 * ids it names. This is the judgement that turns the machine's runtime listing into the `alive`
 * set the session sides carry.
 */
export function aliveIdsOfLsConversations(entries) {
  if (!Array.isArray(entries)) return null
  const ids = new Set()
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue
    const conv = entry.conversation && typeof entry.conversation === 'object' ? entry.conversation : undefined
    const id = nonEmptyText(entry.id) ?? nonEmptyText(entry.conversationId) ?? nonEmptyText(conv?.id)
    if (id === undefined) continue
    const runState = nonEmptyText(entry.state?.runState) ?? nonEmptyText(entry.runState) ?? nonEmptyText(conv?.state?.runState)
    if (runningFromRunState(runState) === true) ids.add(id)
  }
  return [...ids]
}

export function createUiGateway({ vendorRoot, dataDir, registry, executor, conduct, homeDir, appDataDir, packageRoot, agProjectsDir, listConversations, aliveOf, readEvents, readSubagents, readTranscriptMtime, modelsCatalogOf, hostsProbe: injectedHostsProbe, onPrefWrite, changesOptions }) {
  const activeHostsProbe = injectedHostsProbe ?? defaultHostsProbe
  const projectsDir = agProjectsDir !== undefined
    ? agProjectsDir
    : homeDir !== undefined
      ? join(homeDir, '.gemini', 'config', 'projects')
      : (process.env.SW_AG_PROJECTS_DIR ?? join(homedir(), '.gemini', 'config', 'projects'))
  const prefsFile = join(dataDir, 'ui-prefs.json')
  const prefsStore = createUiPrefsStore(prefsFile)
  const prefsDoc = () => prefsStore.read()
  /** The panel's own switches, as the engine-facing faces read them (the disabled-plugin list). */
  const prefsOf = async () => (await prefsDoc()).fields

  const reader = createRecordReader({ vendorRoot, aliveOf })
  const defaultTranscripts = createTranscriptReader({ appDataDir, homeDir })
  const transcripts = {
    readEvents: typeof readEvents === 'function' ? readEvents : defaultTranscripts.readEvents,
    readSubagents: typeof readSubagents === 'function'
      ? readSubagents
      : (typeof readEvents === 'function' ? async () => [] : defaultTranscripts.readSubagents),
    readTranscriptMtime: typeof readTranscriptMtime === 'function'
      ? readTranscriptMtime
      : (typeof readEvents === 'function' ? async () => undefined : defaultTranscripts.readTranscriptMtime),
  }
  const words = createWordsFace({ vendorRoot, packageRoot, homeDir, prefsOf })
  const readModelsCatalog = typeof modelsCatalogOf === 'function'
    ? modelsCatalogOf
    : createModelCatalogReader({ env: process.env })
  const doors = createSessionDoors({ vendorRoot, executor, registry, conduct })
  const uiVendorRoot = join(dirname(vendorRoot), 'superworker-ui')
  const appJs = createStaticFile(join(uiVendorRoot, 'superworker-ui.js'))
  const appCss = createStaticFile(join(uiVendorRoot, 'superworker-ui.css'))
  const themePolarityJs = createStaticFile(join(sidecarDir, 'ui-theme-polarity.js'))
  const shellJs = createStaticFile(join(sidecarDir, 'shell.js'))
  const themeAnswer = async () => ({ status: 200, contentType: CONTENT_TYPES['.css'], body: THEME_STYLESHEET })
  const preloadAnswer = async () => ({ status: 200, contentType: CONTENT_TYPES['.js'], body: PRELOAD_STUB })

  const rootOf = (search, body) => {
    const raw = search.has('root') ? search.get('root') : (typeof body.root === 'string' ? body.root : undefined)
    return typeof raw === 'string' ? raw : null
  }

  /** The frame of no root at all: the reader's own empty frame, never a refusal and never a read
   * off the process's own working directory — an absent workspace is "nothing happened here". */
  const emptyVersion = 'empty'
  const emptyFrameOf = async (root) => {
    const empty = await reader.emptyFrame(root)
    return { workspaceRoot: root, at: Date.now(), ...empty }
  }

  const writeRootOf = (body) => (typeof body.root === 'string' && body.root.length > 0 ? body.root : null)

  async function sessionsPayload() {
    const byId = {}
    const ids = []
    const ensureRow = (id) => {
      if (!byId[id]) {
        byId[id] = { id, running: false }
        ids.push(id)
      }
      return byId[id]
    }
    const lsEntries = typeof listConversations === 'function' ? await listConversations() : []
    for (const entry of Array.isArray(lsEntries) ? lsEntries : []) {
      if (!entry || typeof entry !== 'object') continue
      const conv = entry.conversation && typeof entry.conversation === 'object' ? entry.conversation : undefined
      const id = nonEmptyText(entry.id) ?? nonEmptyText(entry.conversationId) ?? nonEmptyText(conv?.id)
      if (id === undefined) continue
      const row = ensureRow(id)
      const title = nonEmptyText(entry.title) ?? nonEmptyText(entry.annotations?.title) ?? nonEmptyText(conv?.title) ?? nonEmptyText(conv?.annotations?.title)
      if (title !== undefined) row.displayTitle = title
      const runState = nonEmptyText(entry.state?.runState) ?? nonEmptyText(entry.runState) ?? nonEmptyText(conv?.state?.runState)
      const running = runningFromRunState(runState)
      if (running !== undefined) row.running = running
      const updatedAt = nonEmptyText(entry.updatedAt)
        ?? nonEmptyText(entry.state?.updateTime)
        ?? nonEmptyText(entry.updateTime)
        ?? nonEmptyText(entry.lastModifiedTime)
        ?? nonEmptyText(entry.createdAt)
        ?? nonEmptyText(entry.metadata?.createTime)
        ?? nonEmptyText(conv?.state?.updateTime)
        ?? nonEmptyText(conv?.metadata?.createTime)
      if (updatedAt !== undefined) row.updatedAt = updatedAt
    }
    if (registry !== undefined && registry !== null) {
      for (const session of registry.sessions.values()) {
        if (!session || typeof session.id !== 'string' || session.id.length === 0) continue
        const hadLsRow = byId[session.id] !== undefined
        const row = ensureRow(session.id)
        if (!hadLsRow) {
          row.running = session.state === 'running' || session.state === 'created' || session.state === 'stopping'
        }
        if (row.displayTitle === undefined) {
          const title = firstPromptLine(session.lastPrompt)
          if (title !== undefined) row.displayTitle = title
        }
        if (row.updatedAt === undefined) {
          const updatedAt = nonEmptyText(session.updatedAt) ?? nonEmptyText(session.createdAt)
          if (updatedAt !== undefined) row.updatedAt = updatedAt
        }
      }
    }
    /* Subagent conversations are absent from LS ListConversations; discover them from active/recent
     * parent transcripts and place them in `byId` (with `parentId`) without listing them in `ids`. */
    const nowMs = Date.now()
    const parentCandidates = []
    const parentSeen = new Set()
    const addParentCandidate = (id) => {
      if (parentSeen.has(id) || parentCandidates.length >= MAX_SUBAGENT_PARENTS) return
      parentSeen.add(id)
      parentCandidates.push(id)
    }
    for (const id of ids) {
      if (byId[id]?.running === true) addParentCandidate(id)
    }
    if (registry !== undefined && registry !== null) {
      for (const session of registry.sessions.values()) {
        if (session && typeof session.id === 'string' && session.id.length > 0) addParentCandidate(session.id)
      }
    }
    for (const id of ids) {
      const updatedMs = parsedTimeMs(byId[id]?.updatedAt)
      if (updatedMs !== undefined && nowMs - updatedMs <= RECENT_PARENT_MS) addParentCandidate(id)
    }
    for (const parentId of parentCandidates) {
      const parentRow = byId[parentId]
      if (!parentRow) continue
      const children = await transcripts.readSubagents(parentId).catch(() => [])
      if (!Array.isArray(children) || children.length === 0) continue
      for (const child of children) {
        if (!child || typeof child.id !== 'string' || child.id.length === 0 || child.id === parentId) continue
        let running = false
        if (child.waitingReply === true) {
          if (parentRow.running === true) {
            running = true
          } else {
            const mtimeMs = await transcripts.readTranscriptMtime(child.id).catch(() => undefined)
            running = typeof mtimeMs === 'number' && nowMs - mtimeMs < SUBAGENT_ACTIVE_MS
          }
        }
        const label = nonEmptyText(child.label)
        const existing = byId[child.id]
        if (existing) {
          if (existing.parentId === undefined) existing.parentId = parentId
          if (label !== undefined && existing.projectionValues?.subagent?.label === undefined) {
            existing.projectionValues = { ...(existing.projectionValues ?? {}), subagent: { label } }
          }
          continue
        }
        const row = { id: child.id, parentId, running }
        if (label !== undefined) {
          row.displayTitle = label
          row.projectionValues = { subagent: { label } }
        }
        const updatedAt = nonEmptyText(child.updatedAt) ?? nonEmptyText(child.startedAt)
        if (updatedAt !== undefined) row.updatedAt = updatedAt
        byId[child.id] = row
      }
    }
    return { ids, byId }
  }

  const changes = createUiChanges({
    projectsDir,
    appDataDir,
    homeDir,
    readSessionsSnapshot: sessionsPayload,
    ...(changesOptions && typeof changesOptions === 'object' ? changesOptions : {}),
  })

  async function sessionsAnswer() {
    const sessions = await sessionsPayload()
    changes.seedSessions(sessions)
    return ok({ sessions })
  }

  async function workspacesAnswer() {
    const byKey = new Map()
    const byProjectSessions = new Map()
    if (registry !== undefined && registry !== null) {
      for (const session of registry.sessions.values()) {
        const key = projectKeyOf(session.project)
        const list = byProjectSessions.get(key) ?? []
        list.push(session.id)
        byProjectSessions.set(key, list)
      }
      for (const project of registry.projects.values()) {
        const key = projectKeyOf(project.path)
        if (byKey.has(key)) continue
        byKey.set(key, {
          workspaceId: project.path,
          path: project.path,
          title: titleOf(project.path),
          sessionIds: byProjectSessions.get(key) ?? [],
        })
      }
    }
    for (const agProject of await readAgProjects(projectsDir)) {
      const key = projectKeyOf(agProject.path)
      const existing = byKey.get(key)
      if (existing) {
        if (agProject.title && existing.title === titleOf(existing.path)) {
          existing.title = agProject.title
        }
        continue
      }
      byKey.set(key, {
        workspaceId: agProject.path,
        path: agProject.path,
        title: agProject.title,
        sessionIds: byProjectSessions.get(key) ?? [],
      })
    }
    const items = [...byKey.values()].sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    return ok({ items })
  }

  async function api(method, pathname, search, bodyText) {
    let body = {}
    if (method === 'POST') {
      if (typeof bodyText === 'string' && bodyText.length > 0) {
        try {
          body = JSON.parse(bodyText)
        } catch {
          return fail(400, 'invalid_json')
        }
        if (body === null || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'invalid_body')
      }
    }

    switch (pathname) {
      case '/api/ui/frame': {
        if (method !== 'GET') return fail(405, 'method_not_allowed')
        const root = rootOf(search, body)
        if (root === null) return fail(400, 'invalid_root')
        if (root.length === 0) return ok({ version: emptyVersion, frame: await emptyFrameOf(root) })
        const [reading, sessions, version] = await Promise.all([reader.reading(root), reader.sessions(root), reader.version(root)])
        return ok({ version, frame: { workspaceRoot: root, at: Date.now(), reading, sessions } })
      }

      case '/api/ui/version': {
        if (method !== 'GET') return fail(405, 'method_not_allowed')
        const root = rootOf(search, body)
        if (root === null) return fail(400, 'invalid_root')
        if (root.length === 0) return ok({ version: emptyVersion })
        return ok({ version: await reader.version(root) })
      }

      case '/api/ui/workspaces': {
        if (method !== 'GET') return fail(405, 'method_not_allowed')
        return workspacesAnswer()
      }

      case '/api/ui/sessions': {
        if (method !== 'GET') return fail(405, 'method_not_allowed')
        return sessionsAnswer()
      }

      case '/api/ui/events': {
        if (method !== 'GET') return fail(405, 'method_not_allowed')
        const id = typeof search?.get === 'function' ? (search.get('id') ?? '').trim() : ''
        if (id.length === 0) return fail(400, 'invalid_session')
        const events = await transcripts.readEvents(id).catch(() => [])
        return ok({ id, events: Array.isArray(events) ? events : [] })
      }

      case '/api/ui/changes': {
        if (method !== 'GET') return fail(405, 'method_not_allowed')
        const getParam = (key) => (typeof search?.get === 'function' ? (search.get(key) ?? undefined) : undefined)
        const result = await changes.waitForChanges({
          root: getParam('root') ?? '',
          watched: getParam('watched') ?? '',
          frame: getParam('frame'),
          sessions: getParam('sessions'),
          workspaces: getParam('workspaces'),
          events: getParam('events'),
          timeoutMs: getParam('timeoutMs'),
        })
        return ok(result)
      }

      case '/api/ui/prefs': {
        if (method === 'GET') {
          const doc = await prefsDoc()
          return ok({ doc: doc.fields, revision: doc.revision })
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const field = typeof body.field === 'string' ? body.field : ''
        if (field.length === 0 || field.length > 64) return fail(400, 'invalid_body')
        return prefsStore.write(field, body.value === undefined ? null : body.value, async (doc) => {
          if (typeof onPrefWrite === 'function') await onPrefWrite(field, doc.fields[field])
        })
          .then((doc) => ok({ doc: doc.fields, revision: doc.revision }))
      }

      case '/api/ui/config': {
        if (method === 'GET') {
          const root = rootOf(search, body)
          if (root === null) return fail(400, 'invalid_root')
          const layer = search.get('layer') ?? 'project'
          const cycle = search.get('cycle') ?? undefined
          const node = search.get('node') ?? undefined
          const reading = layer === 'global'
            ? await words.readGlobalConfig(root)
            : layer === 'cycle'
              ? await words.readLineConfig(root, cycle ?? '')
              : layer === 'node'
                ? await words.readNodeConfig(root, node ?? '')
                : await words.readConfig(root)
          if (reading?.ok) {
            try {
              const routes = modelRoutesFromCatalog(await readModelsCatalog())
              return ok({ config: { ...reading, routes } })
            } catch {
              return ok({ config: reading })
            }
          }
          return ok({ config: reading })
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const layer = body.layer === 'global' || body.layer === 'cycle' || body.layer === 'node' ? body.layer : 'project'
        const root = layer === 'global' ? (typeof body.root === 'string' ? body.root : '') : writeRootOf(body)
        if (root === null) return fail(400, 'invalid_root')
        const scope = layer === 'node'
          ? (typeof body.node === 'string' ? body.node : undefined)
          : (typeof body.cycle === 'string' ? body.cycle : undefined)
        const host = typeof body.host === 'string' && body.host.length > 0 ? body.host : undefined
        const outcome = body.action === 'unset'
          ? await words.unsetConfig(root, layer, scope, body.key, host)
          : body.action === 'set'
            ? await words.setConfig(root, layer, scope, body.key, body.value)
            : { ok: false, code: 'arg-not-allowed', detail: 'action' }
        changes.stirRoot(root)
        return outcomeOf(outcome)
      }

      case '/api/ui/plugin-events': {
        if (method === 'GET') {
          const root = rootOf(search, body)
          if (root === null || root.length === 0) return fail(400, 'invalid_root')
          const events = await words.readPluginEvents(root)
          return ok({ events })
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const root = writeRootOf(body)
        if (root === null) return fail(400, 'invalid_root')
        const outcome = body.action === 'dismiss'
          ? await words.dismissPluginEvent(root, body.cycle, body.plugin)
          : { ok: false, code: 'arg-not-allowed', detail: 'action' }
        changes.stirRoot(root)
        return outcomeOf(outcome)
      }

      case '/api/ui/preset': {
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const root = body.action === 'apply' || body.action === 'reset'
          ? (typeof body.root === 'string' ? body.root : '')
          : writeRootOf(body)
        if (root === null) return fail(400, 'invalid_root')
        const outcome = body.action === 'apply'
          ? await words.applyGlobalPreset(root, body.preset)
          : body.action === 'reset'
            ? await words.resetGlobalConfig(root)
            : body.action === 'backfill'
              ? await words.backfillProjectPreset(root, body.preset)
              : { ok: false, code: 'arg-not-allowed', detail: 'action' }
        changes.stirRoot(root)
        return outcomeOf(outcome)
      }

      case '/api/ui/instruction': {
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const root = writeRootOf(body)
        if (root === null) return fail(400, 'invalid_root')
        const outcome = body.action === 'add'
          ? await words.instructionAdd(root, { text: body.text, scope: body.scope, cycle: body.cycle })
          : ['archive', 'revive', 'remove'].includes(body.action)
            ? await words.instructionWrite(root, body.action, body.id)
            : { ok: false, code: 'arg-not-allowed', detail: 'action' }
        changes.stirRoot(root)
        return outcomeOf(outcome)
      }

      case '/api/ui/spark': {
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const root = writeRootOf(body)
        if (root === null) return fail(400, 'invalid_root')
        const outcome = body.action === 'add'
          ? await words.sparkAdd(root, { title: body.title, note: body.note })
          : body.action === 'drop'
            ? await words.sparkDrop(root, body.id)
            : body.action === 'done'
              ? await words.sparkDone(root, body.id)
              : { ok: false, code: 'arg-not-allowed', detail: 'action' }
        changes.stirRoot(root)
        return outcomeOf(outcome)
      }

      case '/api/ui/roster': {
        if (method === 'GET') {
          const [roster, probed] = await Promise.all([
            words.readRoster(),
            activeHostsProbe.discover(homeDir).catch(() => []),
          ])
          const hosts = [...new Set(probed.map((entry) => entry?.capability?.host).filter((h) => typeof h === 'string' && h.length > 0))].sort()
          return ok({ ...roster, hosts })
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const outcome = body.action === 'set'
          ? await words.setRosterEntry(body.host, body.model, body.note)
          : body.action === 'remove'
            ? await words.removeRosterEntry(body.host, body.model)
            : body.action === 'policy'
              ? await words.setRosterPolicy(body.policy)
              : { ok: false, code: 'arg-not-allowed', detail: 'action' }
        return outcomeOf(outcome)
      }

      case '/api/ui/roster/models': {
        if (method !== 'GET') return fail(405, 'method_not_allowed')
        const wanted = typeof search?.get === 'function' ? (search.get('host') ?? '').trim() : ''
        if (wanted.length === 0) return ok({ host: '', supported: false, models: [] })
        const probed = await activeHostsProbe.discover(homeDir).catch(() => [])
        const matches = probed.filter((entry) => entry?.capability?.host === wanted)
        if (wanted === 'codex' && matches.length > 1) return ok({ host: wanted, supported: false, models: [] })
        const target = matches[0]
        if (target === undefined) return ok({ host: wanted, supported: false, models: [] })
        const reading = await activeHostsProbe.fetchModels(target).catch(() => null)
        if (reading === null || !reading.supported) return ok({ host: wanted, supported: false, models: [] })
        return ok({ host: wanted, supported: true, models: reading.models })
      }

      case '/api/ui/open': {
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const root = writeRootOf(body)
        if (root === null) return fail(400, 'invalid_root')
        const outcome = body.kind === 'node'
          ? await doors.openNode(root, body)
          : ['route', 'conduct', 'migration', 'unassigned', 'init'].includes(body.kind)
            ? await doors.consult(root, body.kind)
            : { ok: false, code: 'arg-not-allowed', detail: 'kind' }
        changes.stirRoot(root)
        changes.stirSessions()
        changes.stirWorkspaces()
        return outcomeOf(outcome)
      }

      /* The autonomous line's own door: the sidecar's conductor (`conductor.mjs`) driven from the
       * panel. Every word is the engine's — `plan` reads the next step, `advance` claims the free
       * slots and opens the sessions (the start and the continue are the same act), `pause` /
       * `resume` are the line's own parked bit — so the panel and the conversation speak one
       * vocabulary, never a second one invented here. */
      case '/api/ui/conduct': {
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const root = writeRootOf(body)
        if (root === null) return fail(400, 'invalid_root')
        if (conduct === undefined) return fail(503, 'conduct_not_installed')
        const named = {
          root,
          ...(typeof body.cycle === 'string' && body.cycle.length > 0 ? { cycle: body.cycle } : {}),
          ...(typeof body.model === 'string' && body.model.length > 0 ? { model: body.model } : {}),
          ...(typeof body.model === 'string' && body.model.length > 0 && typeof body.effort === 'string' && body.effort.trim().length > 0 ? { effort: body.effort.trim() } : {}),
          ...(typeof body.host === 'string' && body.host.length > 0 ? { host: body.host } : {}),
        }
        const outcome = body.action === 'plan'
          ? await conduct.plan(named)
          : body.action === 'advance'
            ? await conduct.advance(named)
            : body.action === 'retry'
              ? await conduct.dispatchCell({ ...named, node: body.node, rework: true })
              : body.action === 'pause'
                ? await conduct.pause(named)
                : body.action === 'resume'
                  ? await conduct.resume(named)
                  : { ok: false, code: 'arg-not-allowed', detail: 'action' }
        if (body.action !== 'plan') {
          changes.stirRoot(root)
          changes.stirSessions()
          changes.stirWorkspaces()
        }
        return outcomeOf(outcome)
      }

      case '/api/ui/health': {
        if (method !== 'GET') return fail(405, 'method_not_allowed')
        return ok({ pid: process.pid, at: nowSeconds() })
      }

      default:
        return fail(404, 'not_found')
    }
  }

  return {
    /** The pages this face serves, aux pane first (the sidecar's declared views). */
    pages: UI_PAGES,

    stirRoot: (root) => changes.stirRoot(root),
    stirSessions: () => changes.stirSessions(),
    stirWorkspaces: () => changes.stirWorkspaces(),
    dispose: () => changes.dispose(),

    /** One request in, one answer out — the shape both the standalone server and the SDK adapter drive. */
    async handle(method, pathname, search, bodyText, headers) {
      if (typeof bodyText === 'string' && bodyText.length > MAX_BODY_BYTES) {
        return fail(413, 'payload_too_large')
      }
      if (method !== 'GET' && method !== 'POST') return fail(405, 'method_not_allowed')

      switch (pathname) {
        case '/':
        case '/full':
          if (method !== 'GET') return fail(405, 'method_not_allowed')
          return htmlOf()
        case '/theme.css':
          if (method !== 'GET') return fail(405, 'method_not_allowed')
          return themeAnswer()
        case '/theme-polarity.js':
          if (method !== 'GET') return fail(405, 'method_not_allowed')
          return themePolarityJs.answer(headers)
        case '/shell.js':
          if (method !== 'GET') return fail(405, 'method_not_allowed')
          return shellJs.answer(headers)
        case '/preload.js':
          if (method !== 'GET') return fail(405, 'method_not_allowed')
          return preloadAnswer()
        case '/app.js':
          if (method !== 'GET') return fail(405, 'method_not_allowed')
          return appJs.answer(headers)
        case '/app.css':
          if (method !== 'GET') return fail(405, 'method_not_allowed')
          return appCss.answer(headers)
        default:
          if (pathname.startsWith('/api/')) return api(method, pathname, search, bodyText)
          return fail(404, 'not_found')
      }
    },
  }
}

/** The standalone loopback server around one gateway: plain `node:http`, no dependencies. */
export async function serveUi(gateway, { host, port }) {
  const server = http.createServer((req, res) => {
    const chunks = []
    let bytes = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > MAX_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        return
      }
      chunks.push(chunk)
    })
    req.on('error', () => {})
    req.on('end', async () => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const answer = tooLarge
        ? fail(413, 'payload_too_large')
        : await gateway.handle(req.method, url.pathname, url.searchParams, Buffer.concat(chunks).toString('utf8'), req.headers)
          .catch(() => fail(500, 'internal_error'))
      res.writeHead(answer.status, { 'Content-Type': answer.contentType, ...(answer.headers ?? {}) })
      res.end(answer.body)
    })
  })
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen)
    server.listen(port, host, () => resolveListen())
  })
  return {
    server,
    port: server.address().port,
    close: () => new Promise((resolveClose) => server.close(() => resolveClose())),
  }
}
