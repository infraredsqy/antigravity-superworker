import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  batchTargetOfText,
  childRoadOf,
  createAgentApiExecutor,
  extractConversationId,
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

    assert.equal(resolveProjectIdForRoot(parentWs, projectsDir), 'parent-proj')
    assert.equal(resolveProjectIdForRoot(nestedWs, projectsDir), 'nested-proj')
    assert.equal(resolveProjectIdForRoot(join(root, 'unknown'), projectsDir), null)

    const envFile = join(root, 'seen-env.json')
    const stubScript = join(root, 'stub-agentapi.mjs')
    await writeFile(
      stubScript,
      `import { writeFileSync } from 'node:fs'
writeFileSync(${JSON.stringify(envFile)}, JSON.stringify({ projectId: process.env.ANTIGRAVITY_PROJECT_ID ?? null }), 'utf8')
process.stdout.write('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee\\n')
`,
      'utf8',
    )
    const isWin = process.platform === 'win32'
    const wrapperPath = join(root, isWin ? 'agentapi.bat' : 'agentapi')
    if (isWin) {
      await writeFile(wrapperPath, `@echo off\r\n"${process.execPath}" ${stubScript} %*\r\n`, 'utf8')
    } else {
      await writeFile(wrapperPath, `#!/bin/sh\nexec "${process.execPath}" "${stubScript}" "$@"\n`, 'utf8')
      await chmod(wrapperPath, 0o755)
    }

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
    const stubScript = join(root, 'stub-agentapi.mjs')
    await writeFile(
      stubScript,
      `import { appendFileSync } from 'node:fs'
const [,, ...args] = process.argv
appendFileSync(${JSON.stringify(logFile)}, JSON.stringify({ cwd: process.cwd(), args }) + '\\n', 'utf8')
if (args[0] === 'new-conversation') {
  process.stdout.write('11111111-2222-3333-4444-555555555555\\n')
}
`,
      'utf8',
    )

    const isWin = process.platform === 'win32'
    const wrapperPath = join(root, isWin ? 'agentapi.bat' : 'agentapi')
    if (isWin) {
      await writeFile(wrapperPath, `@echo off\r\n"${process.execPath}" ${stubScript} %*\r\n`, 'utf8')
    } else {
      await writeFile(wrapperPath, `#!/bin/sh\nexec "${process.execPath}" "${stubScript}" "$@"\n`, 'utf8')
      await chmod(wrapperPath, 0o755)
    }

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

    assert.equal(resolveProjectIdForRoot(parentWs, projectsDir), 'parent-proj')
    assert.equal(resolveProjectIdForRoot(nestedWs, projectsDir), 'nested-proj')
    assert.equal(resolveProjectIdForRoot(join(root, 'unknown'), projectsDir), null)

    const envFile = join(root, 'seen-env.json')
    const stubScript = join(root, 'stub-agentapi.mjs')
    await writeFile(
      stubScript,
      `import { writeFileSync } from 'node:fs'
writeFileSync(${JSON.stringify(envFile)}, JSON.stringify({ projectId: process.env.ANTIGRAVITY_PROJECT_ID ?? null }), 'utf8')
process.stdout.write('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee\\n')
`,
      'utf8',
    )
    const isWin = process.platform === 'win32'
    const wrapperPath = join(root, isWin ? 'agentapi.bat' : 'agentapi')
    if (isWin) {
      await writeFile(wrapperPath, `@echo off\r\n"${process.execPath}" ${stubScript} %*\r\n`, 'utf8')
    } else {
      await writeFile(wrapperPath, `#!/bin/sh\nexec "${process.execPath}" "${stubScript}" "$@"\n`, 'utf8')
      await chmod(wrapperPath, 0o755)
    }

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
    const stubScript = join(root, 'stub-agentapi.mjs')
    await writeFile(
      stubScript,
      `const prompt = process.argv[process.argv.length - 1]
process.stdout.write(JSON.stringify({ request: { prompt }, response: { conversationId: '${convUuid}' } }) + '\\n')
`,
      'utf8',
    )

    const isWin = process.platform === 'win32'
    const wrapperPath = join(root, isWin ? 'agentapi.bat' : 'agentapi')
    if (isWin) {
      await writeFile(wrapperPath, `@echo off\r\n"${process.execPath}" ${stubScript} %*\r\n`, 'utf8')
    } else {
      await writeFile(wrapperPath, `#!/bin/sh\nexec "${process.execPath}" "${stubScript}" "$@"\n`, 'utf8')
      await chmod(wrapperPath, 0o755)
    }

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

    assert.equal(resolveProjectIdForRoot(parentWs, projectsDir), 'parent-proj')
    assert.equal(resolveProjectIdForRoot(nestedWs, projectsDir), 'nested-proj')
    assert.equal(resolveProjectIdForRoot(join(root, 'unknown'), projectsDir), null)

    const envFile = join(root, 'seen-env.json')
    const stubScript = join(root, 'stub-agentapi.mjs')
    await writeFile(
      stubScript,
      `import { writeFileSync } from 'node:fs'
writeFileSync(${JSON.stringify(envFile)}, JSON.stringify({ projectId: process.env.ANTIGRAVITY_PROJECT_ID ?? null }), 'utf8')
process.stdout.write('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee\\n')
`,
      'utf8',
    )
    const isWin = process.platform === 'win32'
    const wrapperPath = join(root, isWin ? 'agentapi.bat' : 'agentapi')
    if (isWin) {
      await writeFile(wrapperPath, `@echo off\r\n"${process.execPath}" ${stubScript} %*\r\n`, 'utf8')
    } else {
      await writeFile(wrapperPath, `#!/bin/sh\nexec "${process.execPath}" "${stubScript}" "$@"\n`, 'utf8')
      await chmod(wrapperPath, 0o755)
    }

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
