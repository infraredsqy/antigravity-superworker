import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createTranscriptReader, eventsFromTranscriptText, resolveTranscriptPath } from '../sidecars/superworker/ui-transcript.mjs'

const CONV_ID = '14dd3070-5467-4244-b749-713d778b1e00'

test('resolveTranscriptPath strictly gates conversation ids to canonical UUIDs', () => {
  assert.equal(resolveTranscriptPath('../escape', 'C:\\app'), null)
  assert.equal(resolveTranscriptPath('not-a-uuid', 'C:\\app'), null)
  assert.equal(resolveTranscriptPath('', 'C:\\app'), null)
  const resolved = resolveTranscriptPath(CONV_ID, 'C:\\app')
  assert.ok(resolved)
  assert.ok(resolved.endsWith(join('brain', CONV_ID, '.system_generated', 'logs', 'transcript.jsonl')))
})

test('eventsFromTranscriptText folds USER_INPUT, PLANNER_RESPONSE, tool calls, and GENERIC errors into OverviewEvent shapes', () => {
  const lines = [
    {
      step_index: 0,
      source: 'USER_EXPLICIT',
      type: 'USER_INPUT',
      status: 'DONE',
      created_at: '2026-12-21T16:27:46Z',
      content: '<USER_REQUEST>\n/sw-conduct node-1 [pipeline]\n</USER_REQUEST>\n<ADDITIONAL_METADATA>ignored</ADDITIONAL_METADATA>',
    },
    {
      step_index: 1,
      source: 'MODEL',
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: '2026-12-21T16:27:47Z',
      thinking: 'Checking the node spec first.',
      content: 'Reading the workspace files.',
      tool_calls: [
        { name: 'read_file', args: { Path: '"C:\\\\demo\\\\spec.md"' } },
        { name: 'write_file', args: { Path: '"C:\\\\demo\\\\test.txt"' } },
        { name: 'run_command', args: { CommandLine: '"echo 1"', toolSummary: '"Write test output"' } },
        { name: 'update_focus', args: { focus: '"Ignored focus"' } },
        { name: 'call_mcp_tool', args: { ToolName: '"superworker"', Arguments: '{"word":"plan","help":true}' } },
      ],
    },
    {
      step_index: 2,
      source: 'MODEL',
      type: 'GENERIC',
      status: 'DONE',
      created_at: '2026-12-21T16:27:52Z',
      content: 'ok output should not duplicate as a row',
    },
    {
      step_index: 3,
      source: 'MODEL',
      type: 'GENERIC',
      status: 'ERROR',
      error: 'file does not exist',
      created_at: '2026-12-21T16:27:53Z',
      content: 'Encountered error',
    },
    'not-json-garbage',
  ].map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join('\n')

  const events = eventsFromTranscriptText(lines)
  assert.equal(events[0].type, 'user/message')
  assert.equal(events[0].data.source.kind, 'user')
  assert.equal(events[0].data.content[0].text, '/sw-conduct node-1 [pipeline]')
  assert.equal(events[0].time, Date.parse('2026-12-21T16:27:46Z'))

  assert.equal(events[1].type, 'assistant/message')
  assert.deepEqual(events[1].data.message.content, [
    { type: 'reasoning', text: 'Checking the node spec first.' },
    { type: 'text', text: 'Reading the workspace files.' },
  ])

  const calls = events.filter((e) => e.type === 'tool/call')
  assert.deepEqual(
    calls.map((c) => ({ name: c.data.name, args: JSON.parse(c.data.arguments) })),
    [
      { name: 'read', args: { path: 'C:\\demo\\spec.md' } },
      { name: 'write', args: { path: 'C:\\demo\\test.txt' } },
      { name: 'pwsh', args: { command: 'Write test output' } },
      { name: 'superworker', args: { word: 'superworker plan --help' } },
    ],
  )

  const results = events.filter((e) => e.type === 'tool/result')
  assert.equal(results.length, 1)
  assert.equal(results[0].data.error.reason, 'file does not exist')
})

test('createTranscriptReader caches unchanged files and picks up appended lines', async () => {
  const appDataDir = await mkdtemp(join(tmpdir(), 'ag-sw-transcript-'))
  try {
    const reader = createTranscriptReader({ appDataDir })
    assert.deepEqual(await reader.readEvents(CONV_ID), [], 'missing file returns empty list')
    assert.deepEqual(await reader.readEvents('../bad'), [], 'invalid id returns empty list')

    const logDir = join(appDataDir, 'brain', CONV_ID, '.system_generated', 'logs')
    await mkdir(logDir, { recursive: true })
    const file = join(logDir, 'transcript.jsonl')
    const line1 = JSON.stringify({
      step_index: 0,
      source: 'USER_EXPLICIT',
      type: 'USER_INPUT',
      created_at: '2026-12-21T16:27:46Z',
      content: '<USER_REQUEST>\nhello\n</USER_REQUEST>',
    })
    await writeFile(file, `${line1}\n`, 'utf8')
    const first = await reader.readEvents(CONV_ID)
    assert.equal(first.length, 1)
    assert.strictEqual(await reader.readEvents(CONV_ID), first, 'unchanged file reuses cached array')

    const line2 = JSON.stringify({
      step_index: 1,
      type: 'PLANNER_RESPONSE',
      created_at: '2026-12-21T16:27:48Z',
      content: 'world',
    })
    await writeFile(file, `${line1}\n${line2}\n`, 'utf8')
    const second = await reader.readEvents(CONV_ID)
    assert.equal(second.length, 2)
    assert.equal(second[1].data.message.content[0].text, 'world')
  } finally {
    await rm(appDataDir, { recursive: true, force: true })
  }
})
