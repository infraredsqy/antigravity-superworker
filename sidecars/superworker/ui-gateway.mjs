import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import http from 'node:http'
import https from 'node:https'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createModelCatalogReader, modelRoutesFromCatalog, parseLsAddressEnv } from './control-plane.mjs'
import { projectKeyOf, nowSeconds } from './registry.mjs'
import { createRecordReader } from './ui-reading.mjs'
import { createWordsFace } from './ui-words.mjs'
import { createSessionDoors } from './ui-doors.mjs'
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
  try {
    const parsed = JSON.parse(readFileSync(join(dataDir, 'ui-prefs.json'), 'utf8'))
    const value = parsed?.fields?.requireExplicitModel
    return typeof value === 'boolean' ? value : true
  } catch {
    return true
  }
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
<style>html,body{margin:0;height:100%;background:var(--background,#151517);color:var(--foreground,#f9fafb)}</style>
</head>
<body style="background:var(--background,#151517);color:var(--foreground,#f9fafb)">
<div id="superworker-root"></div>
<script src="/app.js"></script>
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
      const uri = res?.folderUri ?? res?.gitFolder?.folderUri
      if (typeof uri !== 'string' || !uri.startsWith('file://')) continue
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

function firstPromptLine(prompt) {
  const text = nonEmptyText(prompt)
  if (text === undefined) return undefined
  const line = text.split(/\r?\n/, 1)[0]?.trim()
  if (!line) return undefined
  return line.length > 120 ? `${line.slice(0, 117)}...` : line
}

function lsListConversationsCall({ hostname, port, useTls, csrfToken, timeoutMs = 2000 }) {
  return new Promise((resolvePromise, rejectPromise) => {
    const payload = Buffer.from('{}', 'utf8')
    const transport = useTls ? https : http
    let settled = false
    let timer
    const finish = (err, val) => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      if (err) rejectPromise(err)
      else resolvePromise(val)
    }
    const req = transport.request(
      {
        hostname,
        port,
        path: '/product.v1.ConversationService/ListConversations',
        method: 'POST',
        agent: false,
        timeout: timeoutMs,
        ...(useTls ? { rejectUnauthorized: false } : {}),
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': csrfToken,
          'x-codeium-csrf-token': csrfToken,
          'Content-Length': String(payload.length),
        },
      },
      (res) => {
        const chunks = []
        let total = 0
        res.on('error', (err) => finish(err))
        res.on('data', (chunk) => {
          const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
          total += buf.length
          if (total > 5 * 1024 * 1024) {
            req.destroy()
            finish(new Error('ListConversations response too large'))
            return
          }
          chunks.push(buf)
        })
        res.on('end', () => {
          if ((res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
            finish(new Error(`ListConversations HTTP ${res.statusCode ?? 0}`))
            return
          }
          try {
            finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8')))
          } catch {
            finish(new Error('ListConversations invalid JSON'))
          }
        })
      },
    )
    timer = setTimeout(() => {
      req.destroy()
      finish(new Error('ListConversations timeout'))
    }, timeoutMs)
    timer.unref?.()
    req.on('error', (err) => finish(err))
    req.on('timeout', () => {
      req.destroy()
      finish(new Error('ListConversations timeout'))
    })
    req.write(payload)
    req.end()
  })
}

async function listLsConversations(env = process.env) {
  const parsed = parseLsAddressEnv(env.ANTIGRAVITY_LS_ADDRESS)
  const csrfToken = typeof env.ANTIGRAVITY_CSRF_TOKEN === 'string' ? env.ANTIGRAVITY_CSRF_TOKEN.trim() : ''
  if (parsed === null || csrfToken.length === 0 || /\s/.test(csrfToken)) return []
  const schemes = parsed.useTls !== undefined ? [parsed.useTls] : [false, true]
  for (const useTls of schemes) {
    try {
      const resp = await lsListConversationsCall({
        hostname: parsed.hostname,
        port: parsed.port,
        useTls,
        csrfToken,
      })
      return Array.isArray(resp?.conversations) ? resp.conversations : []
    } catch {
      /* Try next scheme or degrade to registry-only snapshot. */
    }
  }
  return []
}

function runningFromRunState(runState) {
  if (typeof runState !== 'string' || runState.length === 0) return undefined
  const phase = runState.toUpperCase().replace(/^RUN_STATE_/, '')
  if (phase.startsWith('RUN') || phase.startsWith('CANCELL')) return true
  if (phase.startsWith('IDLE') || phase.startsWith('STOP')) return false
  return undefined
}

export function createUiGateway({ vendorRoot, dataDir, registry, executor, conduct, homeDir, packageRoot, agProjectsDir, listConversations, modelsCatalogOf, onPrefWrite }) {
  const projectsDir = agProjectsDir !== undefined
    ? agProjectsDir
    : homeDir !== undefined
      ? join(homeDir, '.gemini', 'config', 'projects')
      : (process.env.SW_AG_PROJECTS_DIR ?? join(homedir(), '.gemini', 'config', 'projects'))
  const prefsFile = join(dataDir, 'ui-prefs.json')
  let prefsCache = null
  let prefsQueue = Promise.resolve()
  const enqueuePrefWrite = (task) => {
    const run = prefsQueue.then(task, task)
    prefsQueue = run.then(() => undefined, () => undefined)
    return run
  }
  const prefsDoc = async () => {
    if (prefsCache !== null) return prefsCache
    const { readFile } = await import('node:fs/promises')
    try {
      const parsed = JSON.parse(await readFile(prefsFile, 'utf8'))
      prefsCache = {
        revision: typeof parsed.revision === 'number' ? parsed.revision : 0,
        fields: parsed.fields !== null && typeof parsed.fields === 'object' && !Array.isArray(parsed.fields) ? parsed.fields : {},
      }
    } catch {
      prefsCache = { revision: 0, fields: {} }
    }
    return prefsCache
  }
  const savePrefs = async () => {
    const { mkdir, rename, writeFile } = await import('node:fs/promises')
    const { randomBytes } = await import('node:crypto')
    await mkdir(dirname(prefsFile), { recursive: true })
    const tmp = `${prefsFile}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`
    await writeFile(tmp, `${JSON.stringify(prefsCache, null, 2)}\n`, 'utf8')
    await rename(tmp, prefsFile)
  }
  /** The panel's own switches, as the engine-facing faces read them (the disabled-plugin list). */
  const prefsOf = async () => (await prefsDoc()).fields

  const reader = createRecordReader({ vendorRoot })
  const words = createWordsFace({ vendorRoot, packageRoot, homeDir, prefsOf })
  const readModelsCatalog = typeof modelsCatalogOf === 'function'
    ? modelsCatalogOf
    : createModelCatalogReader({ env: process.env })
  const doors = createSessionDoors({ vendorRoot, executor, registry, homeDir, pluginsDir: words.pluginsDir, prefsOf })
  const uiVendorRoot = join(dirname(vendorRoot), 'superworker-ui')
  const appJs = createStaticFile(join(uiVendorRoot, 'superworker-ui.js'))
  const appCss = createStaticFile(join(uiVendorRoot, 'superworker-ui.css'))
  const shellJs = createStaticFile(join(sidecarDir, 'shell.js'))
  const themeAnswer = async () => ({ status: 200, contentType: CONTENT_TYPES['.css'], body: THEME_STYLESHEET })
  const preloadAnswer = async () => ({ status: 200, contentType: CONTENT_TYPES['.js'], body: PRELOAD_STUB })

  const rootOf = (search, body) => {
    const raw = search.has('root') ? search.get('root') : (typeof body.root === 'string' ? body.root : undefined)
    return typeof raw === 'string' ? raw : null
  }

  /** The frame of no root at all: the ordinary empty reading, never a refusal and never a read off
   * the process's own working directory — an absent workspace is "nothing happened here". */
  const emptyVersion = 'empty'
  const emptyFrameOf = (root) => ({
    workspaceRoot: root,
    at: Date.now(),
    reading: {
      workspaceRoot: root,
      recordPath: '.superworker',
      state: 'records',
      sources: { nodes: 'missing', cycles: 'missing', instructions: 'missing', issues: 'missing', sparks: 'missing' },
      poolWeights: null,
      nodes: {}, cycles: [], instructions: [], issues: {}, sparks: {},
    },
    sessions: { workspaceRoot: root, recordPath: '.superworker', state: 'missing', notes: {}, claims: {}, tickets: {}, relayFaults: {}, alive: null },
  })

  const writeRootOf = (body) => (typeof body.root === 'string' && body.root.length > 0 ? body.root : null)

  async function sessionsAnswer() {
    const byId = {}
    const ids = []
    const ensureRow = (id) => {
      if (!byId[id]) {
        byId[id] = { id, running: false }
        ids.push(id)
      }
      return byId[id]
    }
    const lsEntries = typeof listConversations === 'function'
      ? await listConversations()
      : await listLsConversations(process.env)
    for (const entry of Array.isArray(lsEntries) ? lsEntries : []) {
      if (!entry || typeof entry !== 'object') continue
      const conv = entry.conversation && typeof entry.conversation === 'object' ? entry.conversation : undefined
      const id = nonEmptyText(entry.id) ?? nonEmptyText(entry.conversationId) ?? nonEmptyText(conv?.id)
      if (id === undefined) continue
      const row = ensureRow(id)
      const title = nonEmptyText(entry.title) ?? nonEmptyText(conv?.title)
      if (title !== undefined) row.displayTitle = title
      const runState = nonEmptyText(entry.state?.runState) ?? nonEmptyText(entry.runState) ?? nonEmptyText(conv?.state?.runState)
      const running = runningFromRunState(runState)
      if (running !== undefined) row.running = running
      const updatedAt = nonEmptyText(entry.updatedAt) ?? nonEmptyText(entry.updateTime) ?? nonEmptyText(entry.lastModifiedTime) ?? nonEmptyText(entry.createdAt)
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
    return ok({ sessions: { ids, byId } })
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
        if (root.length === 0) return ok({ version: emptyVersion, frame: emptyFrameOf(root) })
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

      case '/api/ui/prefs': {
        if (method === 'GET') {
          const doc = await prefsDoc()
          return ok({ doc: doc.fields, revision: doc.revision })
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const field = typeof body.field === 'string' ? body.field : ''
        if (field.length === 0 || field.length > 64) return fail(400, 'invalid_body')
        return enqueuePrefWrite(async () => {
          const doc = await prefsDoc()
          doc.fields[field] = body.value === undefined ? null : body.value
          doc.revision += 1
          await savePrefs()
          if (typeof onPrefWrite === 'function') await onPrefWrite(field, doc.fields[field])
          return ok({ doc: doc.fields, revision: doc.revision })
        })
      }

      case '/api/ui/config': {
        if (method === 'GET') {
          const root = rootOf(search, body)
          if (root === null) return fail(400, 'invalid_root')
          const layer = search.get('layer') ?? 'project'
          const cycle = search.get('cycle') ?? undefined
          const reading = layer === 'global'
            ? await words.readGlobalConfig(root)
            : layer === 'cycle'
              ? await words.readLineConfig(root, cycle ?? '')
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
        const layer = body.layer === 'global' || body.layer === 'cycle' ? body.layer : 'project'
        const root = layer === 'global' ? (typeof body.root === 'string' ? body.root : '') : writeRootOf(body)
        if (root === null) return fail(400, 'invalid_root')
        const host = typeof body.host === 'string' && body.host.length > 0 ? body.host : undefined
        const outcome = body.action === 'unset'
          ? await words.unsetConfig(root, layer, typeof body.cycle === 'string' ? body.cycle : undefined, body.key, host)
          : body.action === 'set'
            ? await words.setConfig(root, layer, typeof body.cycle === 'string' ? body.cycle : undefined, body.key, body.value)
            : { ok: false, code: 'arg-not-allowed', detail: 'action' }
        return { status: 200, contentType: CONTENT_TYPES['.json'], body: `${JSON.stringify(outcome)}\n` }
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
        return { status: 200, contentType: CONTENT_TYPES['.json'], body: `${JSON.stringify(outcome)}\n` }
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
        return { status: 200, contentType: CONTENT_TYPES['.json'], body: `${JSON.stringify(outcome)}\n` }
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
        return { status: 200, contentType: CONTENT_TYPES['.json'], body: `${JSON.stringify(outcome)}\n` }
      }

      case '/api/ui/open': {
        if (method !== 'POST') return fail(405, 'method_not_allowed')
        const root = writeRootOf(body)
        if (root === null) return fail(400, 'invalid_root')
        const outcome = body.kind === 'node'
          ? await doors.openNode(root, { cycle: body.cycle, node: body.node, model: body.model })
          : ['route', 'conduct', 'migration', 'unassigned'].includes(body.kind)
            ? await doors.consult(root, body.kind)
            : { ok: false, code: 'arg-not-allowed', detail: 'kind' }
        return { status: 200, contentType: CONTENT_TYPES['.json'], body: `${JSON.stringify(outcome)}\n` }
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
          ...(typeof body.host === 'string' && body.host.length > 0 ? { host: body.host } : {}),
        }
        const outcome = body.action === 'plan'
          ? await conduct.plan(named)
          : body.action === 'advance'
            ? await conduct.advance(named)
            : body.action === 'pause'
              ? await conduct.pause(named)
              : body.action === 'resume'
                ? await conduct.resume(named)
                : { ok: false, code: 'arg-not-allowed', detail: 'action' }
        return { status: 200, contentType: CONTENT_TYPES['.json'], body: `${JSON.stringify(outcome)}\n` }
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
  const http = await import('node:http')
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
