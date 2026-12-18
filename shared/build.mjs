/**
 * Shared build-command wrapper for the sync scripts: capture the child's pipes, resolve
 * `{ ok, out, err }`, and tail-truncate a failing build's stderr to its last 2000 characters
 * for the console report (the caller decides what to throw). `sync-engine.mjs` and
 * `sync-ui.mjs` each used to carry a copy, with drifting Windows shell handling — the engine
 * joined `command` + `args` without quoting, so a build-command env override containing spaces
 * shredded into separate fragments.
 */
import { spawn } from 'node:child_process'

/** Quote one shell line fragment that carries whitespace so a joined command line survives it. */
function shellQuote(fragment) {
  return fragment.includes(' ') ? `"${fragment}"` : fragment
}

/**
 * Run one build in `cwd`. `command` is an executable invoked with `args` directly; under
 * `shell: true` the line is joined (each fragment quoted when it contains spaces) and spawned
 * through the shell — required on Windows to launch `.cmd` shims such as `pnpm`, and for
 * callers that pass a whole shell line as `command` with no `args`.
 * Resolves `{ ok, out, err }`; a non-zero close or spawn error sets `ok: false` and prints the
 * last 2000 characters of stderr. Spawn always passes `windowsHide: true`.
 */
export function runBuild({ label, cwd, command, args = [], shell = false }) {
  console.log(`[${label}] building ${cwd}: ${[command, ...args].join(' ')}`)
  return new Promise((resolvePromise) => {
    const line = shell ? (args.length > 0 ? [command, ...args].map(shellQuote).join(' ') : command) : command
    const child = spawn(line, shell ? [] : args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      shell,
    })
    let out = ''
    let err = ''
    child.stdout.on('data', (chunk) => {
      out += chunk
    })
    child.stderr.on('data', (chunk) => {
      err += chunk
    })
    child.on('error', (error) => resolvePromise({ ok: false, out, err: String(error) }))
    child.on('close', (code) => resolvePromise({ ok: code === 0, out, err }))
  }).then((run) => {
    if (!run.ok) console.error(run.err.length > 2000 ? run.err.slice(-2000) : run.err)
    return run
  })
}
