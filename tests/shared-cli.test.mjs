import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { isMainModule } from '../shared/cli.mjs'

const FIXTURE = fileURLToPath(new URL('./fixtures/run-if-main-fixture.mjs', import.meta.url))

/** Spawn one entry-fixture run, answering its synchronously written stdout line. */
function runFixture(scriptPath) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath], {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let stdout = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (d) => {
      stdout += d
    })
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, stdout }))
  })
}

test('isMainModule matches the entry path exactly everywhere and case-insensitively on Windows', () => {
  const here = fileURLToPath(import.meta.url)
  const prevArgv1 = process.argv[1]
  try {
    /* Exact spelling: the compatibility anchor — true on every platform, as before. */
    process.argv[1] = here
    assert.equal(isMainModule(import.meta.url), true)

    /* A differently-cased spelling of the same file: the Windows drift fix. POSIX keeps the old
       exact-match reading (a case-differing spelling still refuses), so the criteria must agree
       with the platform's own path semantics. */
    process.argv[1] = here.replace('shared-cli', 'SHARED-CLI')
    assert.equal(isMainModule(import.meta.url), process.platform === 'win32')
  } finally {
    process.argv[1] = prevArgv1
  }
})

test('runIfMain runs main on the exact path everywhere, and through a differently-cased spelling on Windows', async () => {
  const exact = await runFixture(FIXTURE)
  assert.equal(exact.code, 0)
  assert.match(exact.stdout, /fixture-main-ran/)

  if (process.platform === 'win32') {
    /* Before the shared entry guard normalized case, this spelling made main silently never run
       while the process still exited 0. */
    const casedPath = FIXTURE.replace('\\fixtures\\', '\\FIXTURES\\')
    const cased = await runFixture(casedPath)
    assert.equal(cased.code, 0)
    assert.match(cased.stdout, /fixture-main-ran/)
  }
})
