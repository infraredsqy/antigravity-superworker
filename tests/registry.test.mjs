import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { SidecarRegistry, projectKeyOf } from '../sidecars/superworker/registry.mjs'

test('projectKeyOf normalizes trailing slashes and Windows drive/case differences', () => {
  if (process.platform === 'win32') {
    assert.equal(
      projectKeyOf('C:\\Users\\Demo\\Repo\\', 'win32'),
      projectKeyOf('c:/users/demo/repo', 'win32'),
    )
    assert.equal(projectKeyOf('C:\\', 'win32'), 'c:\\')
  } else {
    assert.equal(projectKeyOf('/tmp/repo/', 'linux'), '/tmp/repo')
    assert.equal(projectKeyOf('/', 'linux'), '/')
  }
})

test('SidecarRegistry matches mixed-case and slash-variant paths and survives concurrent saves', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-reg-'))
  try {
    const registry = new SidecarRegistry(root)
    await registry.load()

    const projectPath = join(root, 'SampleRepo')
    registry.registerProject(projectPath)
    assert.equal(registry.isRegistered(projectPath), true)
    assert.equal(registry.isRegistered(`${projectPath.replaceAll('\\', '/')}/`), true)
    if (process.platform === 'win32') {
      assert.equal(registry.isRegistered(projectPath.toLowerCase()), true)
      assert.equal(registry.isRegistered(projectPath.toUpperCase()), true)
    }

    registry.putSession({
      id: 'sess-1',
      project: projectPath,
      state: 'running',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    })

    await Promise.all([
      registry.saveProjects(),
      registry.saveProjects(),
      registry.saveProjects(),
      registry.saveSessions(),
      registry.saveSessions(),
      registry.saveSessions(),
    ])

    const files = await readdir(root)
    assert.equal(files.some((name) => name.endsWith('.tmp')), false, 'no temp files left behind')

    const savedProjects = JSON.parse(await readFile(join(root, 'projects.json'), 'utf8'))
    assert.equal(savedProjects.projects.length, 1)
    const savedSessions = JSON.parse(await readFile(join(root, 'sessions.json'), 'utf8'))
    assert.equal(savedSessions.sessions.length, 1)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
