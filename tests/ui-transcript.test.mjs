import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createTranscriptReader, eventsFromTranscriptText, resolveTranscriptPath, subagentsFromTranscriptText } from '../sidecars/superworker/ui-transcript.mjs'

const CONV_ID = '14dd3070-5467-4244-b749-713d778b1e00'
const CHILD_ID = 'c3b34947-58f7-4a8d-80a8-32ad46b56cda'
const CHILD_ID_2 = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d'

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

test('subagentsFromTranscriptText tracks spawned subagents, parallel roles, replies, and follow-up messages', () => {
  const mk = (obj) => JSON.stringify(obj)
  const raw = [
    mk({
      step_index: 10,
      type: 'PLANNER_RESPONSE',
      created_at: '2026-12-21T16:46:51Z',
      tool_calls: [
        { name: 'update_focus', args: { focus: '"Working"' } },
        { name: 'invoke_subagent', args: { Role: '"Doc-sync"', TypeName: '"research"' } },
        { name: 'invoke_subagent', args: { TypeName: '"reviewer"' } },
      ],
    }),
    mk({ step_index: 11, type: 'GENERIC', status: 'DONE', created_at: '2026-12-21T16:46:56Z', content: 'OK' }),
    mk({
      step_index: 12,
      type: 'GENERIC',
      status: 'DONE',
      created_at: '2026-12-21T16:47:02Z',
      content: `Created the following subagent:\n{\n  "conversationId": "${CHILD_ID}",\n  "workspaceUris": []\n}`,
    }),
    mk({
      step_index: 13,
      type: 'GENERIC',
      status: 'DONE',
      created_at: '2026-12-21T16:47:03Z',
      content: `Created the following subagent:\n{\n  "conversationId": "${CHILD_ID_2}",\n  "workspaceUris": []\n}`,
    }),
    mk({
      step_index: 14,
      type: 'SYSTEM_MESSAGE',
      created_at: '2026-12-21T16:47:23Z',
      content: `<SYSTEM_MESSAGE>\n[Message] timestamp=2026-12-21T16:47:23Z sender=${CHILD_ID} priority=MESSAGE_PRIORITY_HIGH content=done\n</SYSTEM_MESSAGE>`,
    }),
  ].join('\n')

  const parsed = subagentsFromTranscriptText(raw)
  assert.deepEqual(parsed, [
    {
      id: CHILD_ID,
      label: 'Doc-sync',
      startedAt: '2026-12-21T16:46:51Z',
      updatedAt: '2026-12-21T16:47:23Z',
      waitingReply: false,
    },
    {
      id: CHILD_ID_2,
      label: 'reviewer',
      startedAt: '2026-12-21T16:46:51Z',
      updatedAt: '2026-12-21T16:47:03Z',
      waitingReply: true,
    },
  ])

  // Follow-up send_message re-arms waitingReply until the next reply arrives.
  const continued = `${raw}\n${mk({
    step_index: 15,
    type: 'PLANNER_RESPONSE',
    created_at: '2026-12-21T16:48:00Z',
    tool_calls: [{ name: 'send_message', args: { Recipient: `"${CHILD_ID}"`, Message: '"check again"' } }],
  })}`
  const afterSend = subagentsFromTranscriptText(continued)
  assert.equal(afterSend.find((c) => c.id === CHILD_ID).waitingReply, true)
  assert.equal(afterSend.find((c) => c.id === CHILD_ID).updatedAt, '2026-12-21T16:48:00Z')
})

test('eventsFromTranscriptText emits turn/end for canceled, errored, and completed planner steps', () => {
  const mk = (obj) => JSON.stringify(obj)
  const raw = [
    mk({ step_index: 1, type: 'PLANNER_RESPONSE', status: 'DONE', created_at: '2026-12-21T16:55:29Z', tool_calls: [{ name: 'read_file', args: { Path: '"a"' } }] }),
    mk({ step_index: 2, type: 'PLANNER_RESPONSE', status: 'CANCELED', created_at: '2026-12-21T16:55:35Z', tool_calls: [{ name: 'run_command', args: { CommandLine: '"ls"' } }] }),
    mk({ step_index: 3, type: 'GENERIC', status: 'CANCELED', created_at: '2026-12-21T16:55:36Z', content: 'canceled' }),
    mk({ step_index: 4, type: 'PLANNER_RESPONSE', status: 'ERROR', created_at: '2026-12-21T16:55:37Z' }),
    mk({ step_index: 5, type: 'PLANNER_RESPONSE', status: 'DONE', created_at: '2026-12-21T16:55:38Z', content: 'all done' }),
  ].join('\n')

  const ends = eventsFromTranscriptText(raw).filter((e) => e.type === 'turn/end')
  assert.deepEqual(
    ends.map((e) => e.data.reason),
    [
      { kind: 'aborted', reason: { kind: 'user' } },
      { kind: 'aborted', reason: { kind: 'user' } },
      { kind: 'error' },
      { kind: 'completed' },
    ],
  )
})

test('eventsFromTranscriptText emits subagent anchor events and suppresses turn/end while yielding for a subagent', () => {
  const mk = (obj) => JSON.stringify(obj)
  const raw = [
    mk({
      step_index: 51,
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: '2026-12-21T16:46:51Z',
      tool_calls: [
        { name: 'update_focus', args: { focus: '"Working"' } },
        { name: 'invoke_subagent', args: { Role: '"Doc-sync"' } },
      ],
    }),
    mk({ step_index: 52, type: 'GENERIC', status: 'DONE', created_at: '2026-12-21T16:46:56Z', content: 'OK' }),
    mk({
      step_index: 53,
      type: 'GENERIC',
      status: 'DONE',
      created_at: '2026-12-21T16:47:02Z',
      content: `Created the following subagent:\n{\n  "conversationId": "${CHILD_ID}",\n  "workspaceUris": []\n}`,
    }),
    mk({
      step_index: 54,
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: '2026-12-21T16:47:03Z',
      content: 'Waiting for Doc-sync.',
    }),
    mk({
      step_index: 55,
      type: 'SYSTEM_MESSAGE',
      created_at: '2026-12-21T16:47:23Z',
      content: `<SYSTEM_MESSAGE>\n[Message] timestamp=2026-12-21T16:47:23Z sender=${CHILD_ID} priority=MESSAGE_PRIORITY_HIGH content=done\n</SYSTEM_MESSAGE>`,
    }),
    mk({
      step_index: 56,
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: '2026-12-21T16:47:30Z',
      content: 'Finished.',
    }),
  ].join('\n')

  const events = eventsFromTranscriptText(raw)
  const call = events.find((e) => e.type === 'tool/call' && e.data.name === 'subagent')
  assert.ok(call, 'subagent tool/call emitted')
  const catalog = events.find((e) => e.type === 'subagent/catalog')
  assert.deepEqual(catalog?.data, { childId: CHILD_ID, name: CHILD_ID })
  const activation = events.find((e) => e.type === 'tool/result' && e.data?.message?.toolCallId === call.data.callId)
  assert.equal(activation?.data?.message?.content?.[0]?.text, `started subagent ${CHILD_ID}`)

  // Only the post-reply DONE response emits turn/end (the yield at step 54 is suppressed).
  const ends = events.filter((e) => e.type === 'turn/end')
  assert.equal(ends.length, 1)
  assert.equal(ends[0].time, Date.parse('2026-12-21T16:47:30Z'))
  assert.deepEqual(ends[0].data.reason, { kind: 'completed' })
})
