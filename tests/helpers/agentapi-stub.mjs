import { chmod, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * Lay the fake `agentapi` wrapper the executor tests drive: write the stub script, then the
 * platform's wrapper around it (a `.bat` on win32, a `.sh` with the executable bit elsewhere), so
 * `createAgentApiExecutor({ agentApiPath: wrapper })` spawns the stub on every platform. Returns
 * the wrapper path; the caller passes only its own stub script content.
 */
export async function writeAgentApiStub(dir, stubScriptSource, scriptName = 'stub-agentapi.mjs') {
  const stubScript = join(dir, scriptName)
  await writeFile(stubScript, stubScriptSource, 'utf8')
  const wrapperPath = join(dir, process.platform === 'win32' ? 'agentapi.bat' : 'agentapi')
  if (process.platform === 'win32') {
    await writeFile(wrapperPath, `@echo off\r\n"${process.execPath}" ${stubScript} %*\r\n`, 'utf8')
  } else {
    await writeFile(wrapperPath, `#!/bin/sh\nexec "${process.execPath}" "${stubScript}" "$@"\n`, 'utf8')
    await chmod(wrapperPath, 0o755)
  }
  return wrapperPath
}
