import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

/**
 * The sidecar's machine-local registries: the registered projects and the tracked sessions. Both
 * live in the plugin's data directory (never inside a workspace's `.superworker/` — that record
 * tree belongs to the engine, and the engine keeps its writers). Every write lands atomically:
 * temporary file in the same directory, then rename.
 */

const REGISTRY_VERSION = '1'

export const SESSION_STATES = ['created', 'running', 'idle', 'stopping', 'stopped', 'failed', 'unknown']

/** The seconds shape the cross-harness fixture pins (`2026-01-01T00:00:00Z`). */
export function nowSeconds() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
}

export function isSessionState(value) {
  return SESSION_STATES.includes(value)
}

async function readJsonFile(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch {
    return fallback
  }
}

const writeQueues = new Map()

async function writeJsonFile(file, value) {
  const previous = writeQueues.get(file) ?? Promise.resolve()
  const current = previous.catch(() => {}).then(async () => {
    await mkdir(dirname(file), { recursive: true })
    const tmp = `${file}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`
    await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    await rename(tmp, file)
  })
  writeQueues.set(file, current)
  try {
    await current
  } finally {
    if (writeQueues.get(file) === current) writeQueues.delete(file)
  }
}

/**
 * Normalize a project path into its lookup key: resolve relative segments, strip trailing
 * separators (except drive/filesystem roots), and fold case on Windows.
 */
export function projectKeyOf(projectPath, platform = process.platform) {
  let normalized = resolve(projectPath)
  while (normalized.length > 1 && /[\\/]$/.test(normalized) && !/^[a-zA-Z]:[\\/]$/.test(normalized)) {
    normalized = normalized.slice(0, -1)
  }
  return platform === 'win32' ? normalized.toLowerCase() : normalized
}

export class SidecarRegistry {
  constructor(dataDir) {
    this.projectsFile = join(dataDir, 'projects.json')
    this.sessionsFile = join(dataDir, 'sessions.json')
    this.projects = new Map()
    this.sessions = new Map()
  }

  async load() {
    const projects = await readJsonFile(this.projectsFile, null)
    for (const entry of Array.isArray(projects?.projects) ? projects.projects : []) {
      if (entry && typeof entry.path === 'string' && typeof entry.registeredAt === 'string') {
        this.projects.set(projectKeyOf(entry.path), entry)
      }
    }
    const sessions = await readJsonFile(this.sessionsFile, null)
    for (const entry of Array.isArray(sessions?.sessions) ? sessions.sessions : []) {
      if (entry && typeof entry.id === 'string' && isSessionState(entry.state)) {
        this.sessions.set(entry.id, entry)
      }
    }
  }

  registerProject(path) {
    const key = projectKeyOf(path)
    const existing = this.projects.get(key)
    if (existing) return existing
    const entry = { path, registeredAt: nowSeconds() }
    this.projects.set(key, entry)
    return entry
  }

  isRegistered(path) {
    return this.projects.has(projectKeyOf(path))
  }

  async saveProjects() {
    await writeJsonFile(this.projectsFile, {
      protocolVersion: REGISTRY_VERSION,
      projects: [...this.projects.values()],
    })
  }

  putSession(session) {
    this.sessions.set(session.id, session)
  }

  getSession(id) {
    return this.sessions.get(id)
  }

  async saveSessions() {
    await writeJsonFile(this.sessionsFile, {
      protocolVersion: REGISTRY_VERSION,
      sessions: [...this.sessions.values()],
    })
  }

  sessionCount() {
    return this.sessions.size
  }
}
