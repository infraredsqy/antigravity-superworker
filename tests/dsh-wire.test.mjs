import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import test from 'node:test'
import { dispatchCell, installRelay } from '../../dsh-superworker/src/host/relay.ts'
import { installStopBridge } from '../../dsh-superworker/src/host/stop-bridge.ts'
import { fakeAgents } from '../../dsh-superworker/tests/helpers/agents-registry.mjs'
import { pinHome } from '../../dsh-superworker/tests/helpers/env.mjs'
import { fakeContext } from '../../dsh-superworker/tests/helpers/host-context.mjs'
import { layRecordTree } from '../../dsh-superworker/tests/helpers/record-layout.mjs'
import { until } from '../../dsh-superworker/tests/helpers/wait.mjs'

const INSTALLED_HOOK = 'C:\\Users\\inf_NAS\\.gemini\\config\\plugins\\antigravity-superworker\\hooks\\stop-bridge.mjs'

const pinned = pinHome(['SUPERWORKER_HOME_DIR', 'DSH_HOME'], 'ag-sw-wire-home-')
test.after(pinned.restore)

function fsPort(root) {
  const absent = (path) => Object.assign(new Error(`absent: ${path}`), { code: 'workspace-file/not-found' })
  return {
    async list(scope, dir) {
      let entries
      try {
        entries = readdirSync(join(scope?.workspaceRoot ?? root, dir), { withFileTypes: true })
      } catch {
        throw absent(dir)
      }
      return {
        path: dir,
        entries: entries.map((entry) => ({
          name: entry.name,
          type: entry.isFile() ? 'file' : entry.isDirectory() ? 'directory' : 'other',
        })),
        truncated: false,
      }
    },
    async read(scope, path, range) {
      let text
      try {
        text = await readFile(join(scope?.workspaceRoot ?? root, path), 'utf8')
      } catch {
        throw absent(path)
      }
      return { path, text: text.split('\r\n').join('\n'), range, truncated: false }
    },
  }
}

function fakeAgHome(workspaceRoot) {
  const home = mkdtempSync(join(tmpdir(), 'ag-sw-wire-aghome-'))
  const daemon = join(home, '.gemini', 'antigravity', 'daemon')
  const projects = join(home, '.gemini', 'config', 'projects')
  mkdirSync(daemon, { recursive: true })
  mkdirSync(projects, { recursive: true })
  const folderUri = `file:///${workspaceRoot.split(sep).join('/').replace(/^([a-zA-Z]):/, (_, d) => `${d.toLowerCase()}%3A`)}`
  writeFileSync(join(projects, 'wire-proj.json'), JSON.stringify({ id: 'wire-proj', projectResources: { resources: [{ gitFolder: { folderUri } }] } }))
  writeFileSync(join(daemon, 'hub_19000.json'), JSON.stringify({ pid: process.pid, httpPort: 19000, csrfToken: 'csrf-wire' }))
  return {
    home,
    cleanup: () => rmSync(home, { recursive: true, force: true }),
  }
}

function runInstalledHook(payload) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [INSTALLED_HOOK], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let stdout = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (d) => {
      stdout += d
    })
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, stdout }))
    child.stdin.end(JSON.stringify(payload))
  })
}

test('cross-repo wire: DSH stop-bridge + relay <-> installed AG Stop hook', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ag-sw-wire-ws-'))
  const realRoot = realpathSync(root)
  const agHome = fakeAgHome(realRoot)
  let seq = 0
  const createdSessions = []

  const antigravityDeps = {
    homedir: () => agHome.home,
    readdir: async (d) => readdirSync(d),
    readText: async (p) => readFile(p, 'utf8'),
    mtimeMs: async () => 1_700_000_000_000,
    pidIsAlive: () => true,
    listeningPorts: async () => new Map([[19000, [process.pid]]]),
    request: async (url) => {
      if (url.endsWith('/healthz')) return { status: 200, text: 'ok' }
      if (url.includes('ListConversations')) return { status: 200, text: '{}' }
      if (url.includes('CreateConversation')) {
        seq += 1
        const id = `conv-wire-${seq}`
        createdSessions.push(id)
        return { status: 200, text: JSON.stringify({ id }) }
      }
      return { status: 200, text: JSON.stringify({ state: { runState: 'RUN_STATE_RUNNING' } }) }
    },
  }

  layRecordTree(realRoot, {
    nodes: {
      'n-1': { status: 'todo', title: 'first leg', mode: 'auto', dependencies: [] },
      'n-2': { status: 'todo', title: 'second leg', mode: 'auto', dependencies: [] },
    },
    cycles: [{ id: 'c-1', holding: [{ id: 'n-1', since: '2026-12-13T00:00:00Z' }], path: [] }],
  })

  const config = { dispatchHost: 'antigravity' }
  const entities = new Map()
  const agents = fakeAgents()
  const ctx = fakeContext({
    port: fsPort(realRoot),
    sessionCwd: realRoot,
    sandboxRoot: realRoot,
    config,
    bus: true,
    logger: true,
    services: {
      sessions: {},
      agents: agents.registry,
      workspaceRegistry: {
        create: async (path) => {
          let entity = entities.get(path)
          if (entity === undefined) {
            entity = { attachSession: async () => {} }
            entities.set(path, entity)
          }
          return entity
        },
      },
    },
  })
  const bridge = installStopBridge(ctx, config, { antigravityDeps, pollIntervalMs: 60_000 })
  const relayOff = installRelay(ctx, config, bridge)

  try {
    await until(() => bridge.portOf() !== undefined, 'stop-bridge listener ready')
    const opened = await dispatchCell(ctx, 'caller', realRoot, 'c-1', 'n-1')
    assert.equal(opened.ok, true, JSON.stringify(opened))
    assert.deepEqual(createdSessions, ['conv-wire-1'])

    const discoveryPath = join(realRoot, '.superworker', 'meta', 'stop-callback.json')
    await until(() => existsSync(discoveryPath), 'stop-callback.json written by DSH')

    // Simulate settled records on disk before final Stop
    const ideas = JSON.parse(await readFile(join(realRoot, '.superworker', 'ideas.json'), 'utf8'))
    ideas.nodes['n-1'].status = 'completed'
    await writeFile(join(realRoot, '.superworker', 'ideas.json'), JSON.stringify(ideas))
    const state = JSON.parse(await readFile(join(realRoot, '.superworker', 'state.json'), 'utf8'))
    state.cycles[0].holding = [{ id: 'n-2', since: '2026-12-13T00:01:00Z' }]
    await writeFile(join(realRoot, '.superworker', 'state.json'), JSON.stringify(state))

    // 1. Intermediate Stop (fullyIdle: false) must be ignored by installed hook
    const inter = await runInstalledHook({
      conversationId: 'conv-wire-1',
      fullyIdle: false,
      terminationReason: 'NO_TOOL_CALL',
      workspacePaths: [realRoot],
    })
    assert.equal(inter.code, 0)
    assert.equal(inter.stdout.trim(), '{}')
    assert.deepEqual(createdSessions, ['conv-wire-1'], 'fullyIdle: false must not advance relay')

    // 2. Final Stop (fullyIdle: true) must settle n-1 and open n-2
    const finalStop = await runInstalledHook({
      conversationId: 'conv-wire-1',
      fullyIdle: true,
      terminationReason: 'NO_TOOL_CALL',
      workspacePaths: [realRoot],
    })
    assert.equal(finalStop.code, 0)
    assert.equal(finalStop.stdout.trim(), '{}')

    await until(
      () => createdSessions.length >= 2 && existsSync(join(realRoot, '.superworker', 'meta', 'launch', 'c-1', 'n-2', 'started')),
      'DSH relay dispatches n-2 after installed AG Stop hook knocks',
    )
    assert.deepEqual(createdSessions, ['conv-wire-1', 'conv-wire-2'])
  } finally {
    relayOff()
    bridge.dispose()
    agHome.cleanup()
    rmSync(root, { recursive: true, force: true })
  }
})
