import { spawn } from 'node:child_process'

/**
 * Run one hook CLI as its own node process — the single runner behind the hook test files:
 * spawn `node <hookScript>`, feed `stdinText` on stdin, capture stdout (stderr only when
 * `captureStderr` is set, since the hook contract itself speaks stdout). Resolves
 * `{ code, stdout, stderr }` (`stderr` is '' unless captured). Spawn always passes
 * `windowsHide: true`.
 */
export function runHookCli(hookScript, stdinText, { captureStderr = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [hookScript], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (d) => {
      stdout += d
    })
    if (captureStderr) {
      child.stderr.setEncoding('utf8')
      child.stderr.on('data', (d) => {
        stderr += d
      })
    }
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, stdout, stderr }))
    child.stdin.end(typeof stdinText === 'string' ? stdinText : JSON.stringify(stdinText))
  })
}
