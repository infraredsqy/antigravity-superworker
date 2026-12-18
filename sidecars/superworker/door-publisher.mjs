import { readFileSync, unlinkSync } from 'node:fs'
import { readFile, unlink } from 'node:fs/promises'
import { atomicWriteJson } from './atomic-write.mjs'
import { LEGACY_DISCOVERY_KIND, UNIFIED_DOOR_KIND } from './door-convention.mjs'

/**
 * The door publisher: one owner for this process's two discovery doors — the legacy sidecar
 * discovery file the plugin host reads, and this process's own unified door file in the shared
 * doors directory. It writes both, removes both (ownership-checked, so a successor process's file
 * is never touched), serializes the inbound-door toggle's file operations, and cleans up
 * synchronously on process exit. `main.mjs` only assembles it: it decides the file paths, the
 * records' shape and when the doors exist; this module decides how the files land and leave.
 */

/** Remove a door file only when this process still owns it (same pid, kind and token). */
async function removeOwnFile(file, token, expectedKind) {
  let own = true
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'))
    own = parsed?.pid === process.pid && parsed?.kind === expectedKind && parsed?.token === token
  } catch {
    own = true
  }
  if (!own) return false
  try {
    await unlink(file)
  } catch {
    /* already removed */
  }
  return true
}

/** The exit-time twin of `removeOwnFile`: synchronous, because `process.on('exit')` cannot wait. */
function removeOwnFileSync(file, token, expectedKind) {
  let own = true
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    own = parsed?.pid === process.pid && parsed?.kind === expectedKind && parsed?.token === token
  } catch {
    own = true
  }
  if (!own) return
  try {
    unlinkSync(file)
  } catch {
    /* already removed */
  }
}

/**
 * Create the publisher for one process's two doors. `setRecords` hands it the shaped records once
 * the control plane knows its port; before that, writes and toggles do nothing — there is no
 * door to announce.
 */
export function createDoorPublisher({ discoveryFile, unifiedDoorFile, token, legacyKind = LEGACY_DISCOVERY_KIND, doorKind = UNIFIED_DOOR_KIND }) {
  let records = null
  let shuttingDown = false
  /** One file operation at a time, so an inbound toggle never interleaves with a publish. */
  let ops = Promise.resolve()

  async function writeBothDoors() {
    await atomicWriteJson(discoveryFile, records.discovery)
    try {
      await atomicWriteJson(unifiedDoorFile, records.unifiedDoor)
    } catch (error) {
      await removeOwnFile(discoveryFile, token, legacyKind)
      throw error
    }
  }

  async function removeBothDoors() {
    await removeOwnFile(discoveryFile, token, legacyKind)
    await removeOwnFile(unifiedDoorFile, token, doorKind)
  }

  return {
    /** Hand the publisher the shaped records; called once, when the port is known. */
    setRecords(next) {
      records = next
    },

    hasRecords: () => records !== null,

    /** Stop answering toggles: a shutting-down publisher writes nothing a shutdown would unwrite. */
    markShuttingDown() {
      shuttingDown = true
    },

    writeBothDoors,

    removeBothDoors,

    removeBothDoorsSync() {
      removeOwnFileSync(discoveryFile, token, legacyKind)
      removeOwnFileSync(unifiedDoorFile, token, doorKind)
    },

    /**
     * The inbound-door switch, serialized: writing both doors when it opens, removing both when it
     * closes. A toggle that arrives before the records exist (or after shutdown began) does
     * nothing — the next toggle or the shutdown cleanup settles the files.
     */
    setInbound(enabled) {
      const op = ops.then(async () => {
        if (shuttingDown || records === null) return
        if (enabled) await writeBothDoors()
        else await removeBothDoors()
      })
      ops = op.then(() => undefined, () => undefined)
      return op
    },
  }
}
