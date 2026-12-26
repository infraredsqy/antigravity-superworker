import http from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Real loopback and discovery file, with no Codex process or account. */
export async function startFakeCodexDoor(t, home, pid = process.pid) {
  const token = 'sandbox-codex-bearer-0123456789'
  const common = { ok: true, protocolVersion: '1', host: 'codex' }
  const state = {
    token,
    health: { ...common, pid, requireExplicitModel: true, capabilities: ['models', 'auto-start'] },
    catalog: { ...common, complete: true, models: [{ id: 'test-model', efforts: ['low', 'high'] }] },
    receipt: { ...common, sessionId: 'codex-thread-1', turnId: '66877572-58a5-4b58-a46a-bff51a657bd7' },
    opens: [],
    calls: [],
  }
  const server = http.createServer(async (req, res) => {
    state.calls.push(req.url)
    if (req.headers.authorization !== `Bearer ${token}`) return res.writeHead(401).end()
    if (req.method === 'GET' && req.url === '/health') return res.end(JSON.stringify(state.health))
    if (req.method === 'GET' && req.url === '/models') return res.end(JSON.stringify(state.catalog))
    if (req.method !== 'POST' || req.url !== '/open') return res.writeHead(404).end()
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    state.opens.push(JSON.parse(Buffer.concat(chunks).toString('utf8')))
    await state.onOpen?.()
    if (!state.receipt) return res.destroy()
    res.end(JSON.stringify(state.receipt))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const dir = join(home, '.superworker', 'doors')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, `codex-${pid}.json`), JSON.stringify({
    kind: 'superworker-door', protocolVersion: '1', host: 'codex', address: '127.0.0.1',
    pid, port: server.address().port, token, startedAt: new Date().toISOString(),
  }))
  return state
}
