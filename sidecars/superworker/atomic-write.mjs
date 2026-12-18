import { randomBytes } from 'node:crypto'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

/**
 * The one atomic JSON write the sidecars share: temporary file in the target's own directory (pid
 * and a random suffix in the name), the value serialized with two-space indent and a trailing
 * newline, then rename over the target. Writes to the same file are serialized through a per-file
 * queue — two callers racing one file land whole records in start order, never interleaved bytes
 * or a stale rename — while writes to different files stay independent.
 */

/** The one serialization every record on disk carries, so the records diff and read alike. */
export function serializeJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`
}

const writeQueues = new Map()

/**
 * Write `value` to `file` atomically. `serialize` replaces the record's bytes when a caller must
 * spell its own shape; the default is the shared two-space JSON recipe.
 */
export async function atomicWriteJson(file, value, { serialize = serializeJson } = {}) {
  const previous = writeQueues.get(file) ?? Promise.resolve()
  const current = previous.catch(() => {}).then(async () => {
    await mkdir(dirname(file), { recursive: true })
    const tmp = `${file}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`
    await writeFile(tmp, serialize(value), 'utf8')
    await rename(tmp, file)
  })
  writeQueues.set(file, current)
  try {
    await current
  } finally {
    if (writeQueues.get(file) === current) writeQueues.delete(file)
  }
}
