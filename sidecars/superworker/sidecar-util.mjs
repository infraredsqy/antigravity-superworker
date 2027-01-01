import { homedir } from 'node:os'

/**
 * The sidecars' base utilities, each spelled once for every module that needs it: the non-empty
 * string read, the pid liveness knock, and the home-directory chain. Every consumer imports from
 * here, so the fallback details can no longer drift module by module.
 */

/** One non-empty string read: trimmed, or `null` when the word is not a usable string. */
export function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

/** Antigravity stores plain folders directly and Git folders under gitFolder. */
export function projectFolderUri(resource) {
  return nonEmptyString(resource?.folderUri) ?? nonEmptyString(resource?.gitFolder?.folderUri)
}

/** The real pid check: a signal-less knock; `EPERM` counts as alive (a process we may not signal). */
export function pidIsAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

/**
 * The home-directory chain, spelled once: `HOME`, then `USERPROFILE`, then the OS's own answer —
 * never `null`. This is the writers' read (a door file has to land somewhere) and the probes'.
 */
export function homeDirOf(env = process.env) {
  return nonEmptyString(env.HOME) ?? nonEmptyString(env.USERPROFILE) ?? homedir()
}

/**
 * The same chain without the OS fallback: `HOME`, then `USERPROFILE`, else `null`. This is the
 * door readers' read — a caller that finds no home refuses by name instead of guessing a road.
 */
export function homeDirOrNull(env = process.env) {
  return nonEmptyString(env.HOME) ?? nonEmptyString(env.USERPROFILE)
}
