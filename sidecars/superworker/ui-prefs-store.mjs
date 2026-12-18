import { readFileSync, statSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { atomicWriteJson } from './atomic-write.mjs'

/**
 * The one store of the panel's preferences document (`ui-prefs.json` in the data directory): one
 * fields extraction, one revision read, one atomic write, and one read entry whose document cache
 * is invalidated by the file's own `mtime` and size — so a document edited outside this process is
 * picked up on the next read instead of serving a stale snapshot forever. Writes land through the
 * shared atomic writer (temporary file plus rename, the per-file queue), and the store serializes
 * its own read-modify-write turns behind them, so concurrent switches never lose a field.
 *
 * Every reader of the document — the gateway's face, the machine-layer readers in `main.mjs`, the
 * hot `requireExplicitModel` read on the inbound request path — goes through this one entry, each
 * field keeping only its own default.
 */

/** Default disabled pluggable plugins, matching DSH host `PANEL_PREF_DEFAULTS.disabledPlugins`. */
export const DEFAULT_DISABLED_PLUGINS = Object.freeze(['review', 'file-split', 'test-audit'])

/**
 * Resolve `disabledPlugins` from a prefs document/fields object: when absent or non-array, fall
 * back to {@link DEFAULT_DISABLED_PLUGINS} so fresh installations do not enable token-spending
 * inspections before Settings has written `ui-prefs.json`.
 */
export function disabledPluginsFromPrefs(prefs) {
  const list = prefs?.disabledPlugins
  if (!Array.isArray(list)) return [...DEFAULT_DISABLED_PLUGINS]
  return list.filter((word) => typeof word === 'string' && word !== '')
}

/** The one fields extraction: a parsed document's `fields` object, or an empty one. */
export function fieldsOf(parsed) {
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
  return parsed.fields !== null && typeof parsed.fields === 'object' && !Array.isArray(parsed.fields)
    ? parsed.fields
    : {}
}

/** The one revision read: a parsed document's revision number, or `0`. */
function revisionOf(parsed) {
  return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) && typeof parsed.revision === 'number'
    ? parsed.revision
    : 0
}

const docOf = (parsed) => ({ revision: revisionOf(parsed), fields: fieldsOf(parsed) })

/** One boolean field's read: the stored value when it is a boolean, else the caller's default. */
export function booleanField(fields, field, fallback) {
  const value = fields?.[field]
  return typeof value === 'boolean' ? value : fallback
}

/**
 * Create the store of one preferences file. `read()` answers the document (the cache invalidated
 * by the file's `mtime` and size), `readSync()` the same synchronously — the inbound request
 * path's own contract — and `write(field, value, onWritten)` a queued read-modify-write that lands
 * whole and hands the stored document back; `onWritten` is awaited inside the write's turn, so
 * the callers that react to a switch stay ordered behind the write they belong to.
 */
export function createUiPrefsStore(file) {
  let cache = null // { mtimeMs, size, doc } — primed only from bytes this store has seen whole
  let queue = Promise.resolve()

  const prime = (info, doc) => {
    if (info !== null) cache = { mtimeMs: info.mtimeMs, size: info.size, doc }
  }

  const readDoc = async () => {
    let info = null
    try {
      info = await stat(file)
    } catch {
      info = null
    }
    if (info !== null && cache !== null && cache.mtimeMs === info.mtimeMs && cache.size === info.size) {
      return cache.doc
    }
    let parsed = null
    try {
      parsed = JSON.parse(await readFile(file, 'utf8'))
    } catch {
      parsed = null
    }
    const doc = docOf(parsed)
    prime(info, doc)
    return doc
  }

  const readDocSync = () => {
    let info = null
    try {
      info = statSync(file)
    } catch {
      info = null
    }
    if (info !== null && cache !== null && cache.mtimeMs === info.mtimeMs && cache.size === info.size) {
      return cache.doc
    }
    let parsed = null
    try {
      parsed = JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      parsed = null
    }
    const doc = docOf(parsed)
    prime(info, doc)
    return doc
  }

  const writeField = (field, value, onWritten) => {
    const run = queue.then(async () => {
      const current = await readDoc()
      const doc = { revision: current.revision + 1, fields: { ...current.fields, [field]: value } }
      await atomicWriteJson(file, doc)
      try {
        prime(await stat(file), doc)
      } catch {
        cache = null
      }
      if (typeof onWritten === 'function') await onWritten(doc)
      return doc
    })
    queue = run.then(() => undefined, () => undefined)
    return run
  }

  return {
    read: readDoc,
    readSync: readDocSync,
    write: writeField,
  }
}
