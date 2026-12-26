import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { disabledPluginsFromPrefs } from './ui-prefs-store.mjs'
import { createHostsProbe, createPreflightHostProbe, memoizeHostsProbe } from './hosts-probe.mjs'

/**
 * The one engine seam the UI faces share: the loader (`engineAt`), the disabled-plugin closure, and
 * the one engine-open option assembly (`engineOpenOptions` / `engineIoOf`). Every face that opens
 * the engine — the words face's reads and writes, the doors face's dispatches, the reading face's
 * record name — loads and opens it through here, so there is exactly one driving-host word, one
 * plugin directory spelling, one disabled-plugin list, and one host probe (the `hosts` word's
 * discovery and the `cycle preflight` adapter built on it) per engine, never a second convention
 * a face can drift into.
 */

/** The driving host word the sidecar opens every engine with: this process rides the Antigravity
 * host, the same word the sidecar's own conductor opens with (`conductor.mjs`) and the door
 * contract publishes. The engine resolves host-keyed model routes against it (`routeForHostOf`),
 * so an open without it cannot see the routes the panel states for `antigravity`. */
export const DRIVING_HOST = 'antigravity'

/** Load the vendored engine once per vendor root; the module cache makes repeat calls free. */
export async function engineAt(vendorRoot) {
  return import(pathToFileURL(join(vendorRoot, 'dist', 'index.mjs')).href)
}

/** The disabled-plugin closure the engine-facing faces read at call time, off the panel's own
 * preferences document handed in as `prefsOf` (the panel's switches move the engine's view without
 * a restart). */
export function disabledOf(prefsOf) {
  return async () => disabledPluginsFromPrefs(typeof prefsOf === 'function' ? await prefsOf() : null)
}

/**
 * The one engine-open option assembly: the driving host, the plugin directory, the machine layer,
 * the package root, an injected executor and the disabled-plugin list — assembled once, so the
 * words face and the doors face open the same engine with the same convention.
 */
export function engineOpenOptions({ pluginsDir, homeDir, packageRoot, disabled, executor } = {}) {
  const hostsProbe = memoizeHostsProbe(createHostsProbe())
  return {
    pluginsDir,
    drivingHost: DRIVING_HOST,
    hostsProbe,
    preflightHost: createPreflightHostProbe({ probe: hostsProbe, homeDir, drivingHost: DRIVING_HOST }),
    ...(homeDir !== undefined ? { homeDir } : {}),
    ...(packageRoot !== undefined ? { packageRoot } : {}),
    ...(executor !== undefined ? { executor } : {}),
    ...(disabled !== undefined && disabled.length > 0 ? { disabledPlugins: disabled } : {}),
  }
}

/** The io table of one engine word line: the project root laid over the shared option assembly. */
export function engineIoOf(root, parts = {}) {
  return { root, ...engineOpenOptions(parts) }
}
