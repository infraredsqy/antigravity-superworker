import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { handlePreInvocationPayload, readBudgetConfig } from '../hooks/pre-invocation-budget.mjs'

const HOOK_SCRIPT = fileURLToPath(new URL('../hooks/pre-invocation-budget.mjs', import.meta.url))

async function writeBudget(root, config) {
  const metaDir = join(root, '.superworker', 'meta')
  await mkdir(metaDir, { recursive: true })
  await writeFile(join(metaDir, 'budget.json'), JSON.stringify(config), 'utf8')
}

async function writeStopCallback(root) {
  const metaDir = join(root, '.superworker', 'meta')
  await mkdir(metaDir, { recursive: true })
  await writeFile(
    join(metaDir, 'stop-callback.json'),
    JSON.stringify({ kind: 'superworker-stop-callback', port: 12345, path: '/stop', cookie: 'sw', token: 'tok' }),
    'utf8',
  )
}

function runHookCli(stdinText) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [HOOK_SCRIPT], {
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
    child.stdin.end(stdinText)
  })
}

test('readBudgetConfig fails open on missing or malformed files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sw-budget-read-'))
  try {
    assert.equal(await readBudgetConfig(root), null)
    const metaDir = join(root, '.superworker', 'meta')
    await mkdir(metaDir, { recursive: true })
    await writeFile(join(metaDir, 'budget.json'), '{bad json', 'utf8')
    assert.equal(await readBudgetConfig(root), null)
    await writeBudget(root, { kind: 'wrong-kind', maxInvocations: 5 })
    assert.equal(await readBudgetConfig(root), null)
    await writeBudget(root, { kind: 'superworker-invocation-budget', maxInvocations: 0 })
    assert.equal(await readBudgetConfig(root), null)
    await writeBudget(root, { kind: 'superworker-invocation-budget', maxInvocations: 4, sessions: ['s-1'] })
    assert.deepEqual(await readBudgetConfig(root), {
      kind: 'superworker-invocation-budget',
      maxInvocations: 4,
      sessions: ['s-1'],
      enforceAll: false,
    })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('handlePreInvocationPayload fails open for normal chats and below-budget invocations', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sw-budget-open-'))
  try {
    /* No budget.json -> fail open. */
    assert.deepEqual(await handlePreInvocationPayload({ workspacePaths: [root], conversationId: 'c-1', invocationNum: 99 }), {})

    /* Budget with explicit sessions list: non-listed chat is untouched. */
    await writeBudget(root, { kind: 'superworker-invocation-budget', maxInvocations: 3, sessions: ['sw-sess-1'] })
    assert.deepEqual(await handlePreInvocationPayload({ workspacePaths: [root], conversationId: 'normal-chat', invocationNum: 10 }), {})

    /* Listed session below limit: allowed. */
    assert.deepEqual(await handlePreInvocationPayload({ workspacePaths: [root], conversationId: 'sw-sess-1', invocationNum: 2 }), {})

    /* Budget without sessions and without stop-callback.json or enforceAll: fail open. */
    await writeBudget(root, { kind: 'superworker-invocation-budget', maxInvocations: 2 })
    assert.deepEqual(await handlePreInvocationPayload({ workspacePaths: [root], conversationId: 'c-2', invocationNum: 5 }), {})
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('handlePreInvocationPayload terminates with injectSteps when invocationNum >= maxInvocations', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sw-budget-term-'))
  try {
    await writeStopCallback(root)
    await writeBudget(root, { kind: 'superworker-invocation-budget', maxInvocations: 3 })
    const decision = await handlePreInvocationPayload({
      workspacePaths: [root],
      conversationId: 'sw-sess-2',
      invocationNum: 3,
    })
    assert.equal(decision.terminationBehavior, 'terminate')
    assert.ok(Array.isArray(decision.injectSteps) && decision.injectSteps.length === 1)
    assert.match(decision.injectSteps[0].errorMessage.userMessage, /3\/3/)

    /* CLI smoke check: exits 0 with valid JSON on stdout even on malformed stdin, and terminates when exceeded. */
    const badRes = await runHookCli('not json')
    assert.equal(badRes.code, 0)
    assert.deepEqual(JSON.parse(badRes.stdout), {})

    const cliRes = await runHookCli(JSON.stringify({ cwd: root, conversationId: 'sw-sess-2', invocationNum: 4 }))
    assert.equal(cliRes.code, 0)
    assert.equal(JSON.parse(cliRes.stdout).terminationBehavior, 'terminate')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
