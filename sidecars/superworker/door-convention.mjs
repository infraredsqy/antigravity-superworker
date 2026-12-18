import { join } from 'node:path'
import { homeDirOf, nonEmptyString } from './sidecar-util.mjs'

/**
 * The unified local host-door convention, owned once: the directory every host writes its
 * per-process door file into, the door file's name, and the words the records carry. The write
 * side (the door publisher), the read side (the DSH adapter's scan) and the probe consumers all
 * import from here, so the two sides cannot drift apart — a drift would misalign the door a
 * process writes with the directory the next process scans, and cross-process discovery would
 * fail silently. The vendored engine's `globalDoorsDir` spells the same convention upstream; this
 * module is the sidecar side's one spelling of it.
 */

/** The legacy per-sidecar discovery record's kind word (the file the plugin host reads). */
export const LEGACY_DISCOVERY_KIND = 'superworker-sidecar'

/** The unified local door record's kind word — every host's file in the shared directory. */
export const UNIFIED_DOOR_KIND = 'superworker-door'

/** The DSH inbound door's own record kind (the DSH host's older half publishes it in its own dir). */
export const DSH_DOOR_KIND = 'superworker-dsh-door'

/** The host word this sidecar's unified door declares (`<host>-<pid>.json`). */
export const SIDECAR_DOOR_HOST_WORD = 'antigravity'

/** The host word a unified door declares when the host is DSH. */
export const DSH_DOOR_HOST_WORD = 'dsh'

/** The bearer token's floor, as the door contract demands (a fresh door writes far more). */
export const DOOR_TOKEN_MIN_LENGTH = 16

/** The door records' supported protocol versions. */
export const SUPPORTED_DOOR_PROTOCOL_VERSIONS = new Set(['1'])

/** One path with a leading `~` moved onto `home`; anything else verbatim. */
export function expandHomePath(raw, home) {
  if (raw === '~') return home
  if (raw.startsWith('~/') || raw.startsWith('~\\')) return join(home, raw.slice(2))
  return raw
}

/**
 * Resolve the unified local host-door directory (`~/.superworker/doors/`):
 * `SW_DOORS_DIR` > `<SUPERWORKER_HOME_DIR>/.superworker/doors` > `<home>/.superworker/doors`.
 * The home comes from the one chain in `sidecar-util.mjs`, and every override expands a leading
 * `~` — the writer's and the reader's answers are the same directory for the same environment.
 */
export function resolveUnifiedDoorsDir(env = process.env) {
  const home = homeDirOf(env)
  const doorsDir = nonEmptyString(env.SW_DOORS_DIR)
  if (doorsDir !== null) return expandHomePath(doorsDir, home)
  const swHome = nonEmptyString(env.SUPERWORKER_HOME_DIR)
  const resolvedHome = swHome !== null ? expandHomePath(swHome, home) : home
  return join(resolvedHome, '.superworker', 'doors')
}

/** This process's own unified door file: `<doors>/<host>-<pid>.json`. */
export function resolveUnifiedDoorFile(env = process.env, pid = process.pid) {
  return join(resolveUnifiedDoorsDir(env), `${SIDECAR_DOOR_HOST_WORD}-${pid}.json`)
}
