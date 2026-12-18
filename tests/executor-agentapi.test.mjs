import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { writeAgentApiStub } from './helpers/agentapi-stub.mjs'
import {
  batchTargetOfText,
  childRoadOf,
  createAgentApiExecutor,
  extractConversationId,
  promptArgvHazardOf,
  resolveProjectIdForRoot,
} from '../sidecars/superworker/executor-agentapi.mjs'

test('batchTargetOfText unwraps Antigravity agentapi.bat wrapper text', () => {
  const sample = '@echo off\r\n"C:\\Users\\demo\\AppData\\Local\\Programs\\antigravity\\resources\\bin\\language_server.exe" agentapi %*\r\n'
  assert.deepEqual(batchTargetOfText(sample), {
    file: 'C:\\Users\\demo\\AppData\\Local\\Programs\\antigravity\\resources\\bin\\language_server.exe',
    fixedArgs: ['agentapi'],
  })
  assert.equal(batchTargetOfText('@echo off\r\ncall something.exe %*\r\n'), undefined)
})

test('batchTargetOfText keeps a quoted fixed word with spaces one argument', () => {
  const sample = '@echo off\r\n"C:\\Program Files\\tool.exe" --config "C:\\my settings\\cfg.json" %*\r\n'
  assert.deepEqual(batchTargetOfText(sample), {
    file: 'C:\\Program Files\\tool.exe',
    fixedArgs: ['--config', 'C:\\my settings\\cfg.json'],
  })
})

test('childRoadOf falls back to cmd.exe for non-simple batch wrappers on win32', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-bat-'))
  try {
    const complexBat = join(root, 'complex.bat')
    await writeFile(complexBat, '@echo off\r\nif "%1"=="" exit /b 1\r\n', 'utf8')
    const road = childRoadOf(complexBat, ['new-conversation', 'hello world'], 'win32')
    assert.match(road.file, /cmd\.exe$/i)
    assert.deepEqual(road.argv.slice(0, 3), ['/d', '/s', '/c'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('resolveProjectIdForRoot and createAgentApiExecutor.create override ANTIGRAVITY_PROJECT_ID for target workspace', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-proj-'))
  const prevProjectId = process.env.ANTIGRAVITY_PROJECT_ID
  process.env.ANTIGRAVITY_PROJECT_ID = 'sidecar-pseudo-project'
  try {
    const projectsDir = join(root, 'projects')
    const parentWs = join(root, 'repo')
    const nestedWs = join(parentWs, '.superworker', 'worktrees', 'n-1')
    await mkdir(projectsDir, { recursive: true })
    await mkdir(nestedWs, { recursive: true })
    const toFileUri = (p) => {
      const norm = p.replace(/\\/g, '/')
      return norm.startsWith('/') ? `file://${norm}` : `file:///${norm}`
    }
    await writeFile(join(projectsDir, 'parent-proj.json'), JSON.stringify({
      id: 'parent-proj',
      projectResources: { resources: [{ gitFolder: { folderUri: toFileUri(parentWs) } }] },
    }), 'utf8')
    await writeFile(join(projectsDir, 'nested-proj.json'), JSON.stringify({
      id: 'nested-proj',
      projectResources: { resources: [{ gitFolder: { folderUri: toFileUri(nestedWs) } }] },
    }), 'utf8')

    assert.equal(await resolveProjectIdForRoot(parentWs, projectsDir), 'parent-proj')
    assert.equal(await resolveProjectIdForRoot(nestedWs, projectsDir), 'nested-proj')
    assert.equal(await resolveProjectIdForRoot(join(root, 'unknown'), projectsDir), null)

    /* The claim list is cached per directory mtime: a project file added later is picked up. */
    const otherWs = join(root, 'other')
    await mkdir(otherWs, { recursive: true })
    await writeFile(join(projectsDir, 'other-proj.json'), JSON.stringify({
      id: 'other-proj',
      projectResources: { resources: [{ gitFolder: { folderUri: toFileUri(otherWs) } }] },
    }), 'utf8')
    assert.equal(await resolveProjectIdForRoot(otherWs, projectsDir), 'other-proj')

    const envFile = join(root, 'seen-env.json')
    const wrapperPath = await writeAgentApiStub(root, `import { writeFileSync } from 'node:fs'
writeFileSync(${JSON.stringify(envFile)}, JSON.stringify({ projectId: process.env.ANTIGRAVITY_PROJECT_ID ?? null }), 'utf8')
process.stdout.write('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee\\n')
`)

    const executor = createAgentApiExecutor({ agentApiPath: wrapperPath, projectsDir })
    const created = await executor.create({ project: parentWs, prompt: 'run pipeline', model: 'flash' })
    assert.equal(created.ok, true)
    assert.deepEqual(JSON.parse(await readFile(envFile, 'utf8')), { projectId: 'parent-proj' })
  } finally {
    if (prevProjectId === undefined) delete process.env.ANTIGRAVITY_PROJECT_ID
    else process.env.ANTIGRAVITY_PROJECT_ID = prevProjectId
    await rm(root, { recursive: true, force: true })
  }
})

test('createAgentApiExecutor propagates project cwd, unwraps .bat wrapper, and tracks running state', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-exec-'))
  try {
    const projectDir = join(root, 'workspace')
    await mkdir(projectDir, { recursive: true })
    const logFile = join(root, 'invocations.jsonl')
    const wrapperPath = await writeAgentApiStub(root, `import { appendFileSync } from 'node:fs'
const [,, ...args] = process.argv
appendFileSync(${JSON.stringify(logFile)}, JSON.stringify({ cwd: process.cwd(), args }) + '\\n', 'utf8')
if (args[0] === 'new-conversation') {
  process.stdout.write('11111111-2222-3333-4444-555555555555\\n')
}
`)

    const executor = createAgentApiExecutor({ agentApiPath: wrapperPath })
    const created = await executor.create({ project: projectDir, prompt: 'build phase', model: 'flash' })
    assert.deepEqual(created, {
      ok: true,
      sessionId: '11111111-2222-3333-4444-555555555555',
      state: 'running',
    })

    const woken = await executor.wake({
      sessionId: '11111111-2222-3333-4444-555555555555',
      prompt: 'continue',
    })
    assert.deepEqual(woken, { ok: true, state: 'running' })

    const status = await executor.status({ sessionId: '11111111-2222-3333-4444-555555555555' })
    assert.deepEqual(status, { ok: true, state: 'unknown' })

    const stopped = await executor.stop({ sessionId: '11111111-2222-3333-4444-555555555555' })
    assert.deepEqual(stopped, { ok: false, error: 'stop_unsupported', supported: false })

    const records = (await readFile(logFile, 'utf8'))
      .trim()
      .split(/\r?\n/)
      .map((line) => JSON.parse(line))
    assert.equal(records.length, 2)
    assert.equal(records[0].cwd.toLowerCase(), projectDir.toLowerCase())
    assert.deepEqual(records[0].args, ['new-conversation', '--model=flash', 'build phase'])
    assert.deepEqual(records[1].args, ['send-message', '11111111-2222-3333-4444-555555555555', 'continue'])

    await executor.create({ project: projectDir, prompt: 'route build', model: 'google/gemini-4-hydrogen-medium' })
    const afterRoute = (await readFile(logFile, 'utf8'))
      .trim()
      .split(/\r?\n/)
      .map((line) => JSON.parse(line))
    assert.deepEqual(afterRoute[2].args, ['new-conversation', '--model=gemini-4-hydrogen-medium', 'route build'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('extractConversationId ignores echoed prompt UUIDs in JSON and plain text stdout', () => {
  const nodeUuid = '5c356799-2086-49fc-8f7f-c5a0217474eb'
  const convUuid = 'e9f475c8-7da7-4255-91c6-ccb8226796c0'
  const prompt = `/sw-conduct ${nodeUuid} [pipeline]`

  const jsonStdout = JSON.stringify({
    request: { prompt },
    response: { conversationId: convUuid },
  })
  assert.equal(extractConversationId(jsonStdout, prompt), convUuid)

  const textStdout = `Sending prompt: /sw-conduct ${nodeUuid} [pipeline]\nStarted conversation ${convUuid}\n`
  assert.equal(extractConversationId(textStdout, prompt), convUuid)

  assert.equal(extractConversationId(`${convUuid}\n`, prompt), convUuid)
  assert.equal(extractConversationId(`Prompt only: ${nodeUuid}\n`, prompt), null)
})

test('createAgentApiExecutor.create skips echoed prompt node UUID and returns minted conversationId', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-exec-uuid-'))
  try {
    const nodeUuid = '5c356799-2086-49fc-8f7f-c5a0217474eb'
    const convUuid = 'e9f475c8-7da7-4255-91c6-ccb8226796c0'
    const wrapperPath = await writeAgentApiStub(root, `const prompt = process.argv[process.argv.length - 1]
process.stdout.write(JSON.stringify({ request: { prompt }, response: { conversationId: '${convUuid}' } }) + '\\n')
`)

    const executor = createAgentApiExecutor({ agentApiPath: wrapperPath })
    const created = await executor.create({
      project: root,
      prompt: `/sw-conduct ${nodeUuid} [pipeline]`,
      model: 'flash',
    })
    assert.deepEqual(created, { ok: true, sessionId: convUuid, state: 'running' })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('createAgentApiExecutor uses defaultModelOf when explicit model is omitted, and prefers explicit model', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ag-sw-default-model-'))
  const logFile = join(dir, 'args.log')
  try {
    const wrapper = await writeAgentApiStub(dir, `import { appendFileSync } from 'node:fs'\nappendFileSync(${JSON.stringify(logFile)}, JSON.stringify(process.argv.slice(2)) + '\\n')\nconsole.log(JSON.stringify({ conversationId: '11111111-1111-4111-8111-111111111111' }))\n`)

    let currentDefault = 'gemini-4-hydrogen-tiered-high'
    const executor = createAgentApiExecutor({
      agentApiPath: wrapper,
      defaultModelOf: () => currentDefault,
    })

    const r1 = await executor.create({ project: dir, prompt: 'hello' })
    assert.equal(r1.ok, true)

    const r2 = await executor.create({ project: dir, prompt: 'hello2', model: 'flash_lite' })
    assert.equal(r2.ok, true)

    currentDefault = null
    const r3 = await executor.create({ project: dir, prompt: 'hello3' })
    assert.equal(r3.ok, true)

    const lines = (await readFile(logFile, 'utf8')).trim().split('\n').map((l) => JSON.parse(l))
    assert.deepEqual(lines[0], ['new-conversation', '--model=gemini-4-hydrogen-tiered-high', 'hello'])
    assert.deepEqual(lines[1], ['new-conversation', '--model=flash_lite', 'hello2'])
    assert.deepEqual(lines[2], ['new-conversation', 'hello3'])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a prompt that begins with a dash is refused instead of handed to argv', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ag-sw-exec-dash-'))
  try {
    const logFile = join(root, 'args.log')
    const wrapper = await writeAgentApiStub(root, `import { appendFileSync } from 'node:fs'\nappendFileSync(${JSON.stringify(logFile)}, JSON.stringify(process.argv.slice(2)) + '\\n')\nconsole.log(JSON.stringify({ conversationId: '11111111-1111-4111-8111-111111111111' }))\n`)
    const executor = createAgentApiExecutor({ agentApiPath: wrapper })

    const refused = await executor.create({ project: root, prompt: '-flags look like instructions' })
    assert.equal(refused.ok, false)
    assert.match(refused.error, /^agentapi_prompt_unsafe_for_argv:/)
    assert.match(refused.error, /positional argument/)

    const wakeRefused = await executor.wake({ sessionId: '11111111-1111-4111-8111-111111111111', prompt: '--model=flash' })
    assert.equal(wakeRefused.ok, false)
    assert.match(wakeRefused.error, /^agentapi_prompt_unsafe_for_argv:/)

    assert.equal(await readFile(logFile, 'utf8').catch(() => 'absent'), 'absent', 'no command ran for a refused prompt')
    assert.match(promptArgvHazardOf('-dash'), /^agentapi_prompt_unsafe_for_argv:/)
    assert.equal(promptArgvHazardOf('plain instruction'), null)
    assert.equal(promptArgvHazardOf('/sw-conduct node-1 [pipeline]'), null)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
