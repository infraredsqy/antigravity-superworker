# antigravity-superworker — Architecture

Antigravity plugin for the DSH ⇄ Antigravity cross-harness — and for running a `.superworker/`
pipeline standalone without DSH. It combines `Stop`/budget hooks, a loopback control-plane sidecar
with an inlined `superworker-core` engine, and the standalone `SuperworkerPanel` web UI served at
`/` (aux pane) and `/full` (sidebar).

## Top-level layout

- `hooks/` — `stop-bridge.mjs` (`Stop` hook: requires `fullyIdle === true`, routes conductor-owned
  sessions to the sidecar's `/conduct/stop`, failing open silently for unrelated sessions) and
  `pre-invocation-budget.mjs` (`PreInvocation` budget valve that terminates past the invocation
  limit).
- `sidecars/superworker/` — Control-plane sidecar, DSH adapter, autonomous conductor, native web UI
  gateway, and `vendor/` (inlined `superworker-core` engine + standalone UI bundle).
- `scripts/` — `sync-engine.mjs` and `sync-ui.mjs` inline the engine (`dist` + `en`/`zh` plugins)
  and standalone UI from `dsh-superworker` with sha256 manifests; `sync-skills.mjs` and
  `sync-install.mjs` extract locale-matched skills and mirror the plugin into the Antigravity
  plugins directory while preserving runtime `data/`.
- `tests/` — Sidecar, conductor, hook, and cross-harness contract tests.

## Sidecar control plane & cross-harness doors

The sidecar runs a loopback-only, bearer-token-authed HTTP control plane (declared in
`sidecars/superworker/sidecar.json` for Antigravity, or launched standalone under plain Node for
tests) with a pluggable session executor (`agentapi` by default, or a test fake).

- **Inbound door symmetry.** When `inboundDoor` is enabled, startup atomically writes both the
  sidecar discovery file and the unified host door (`antigravity-<pid>.json`), refuses to start if
  an existing discovery record points to a live sidecar answering `/health` with the matching PID,
  host, and bearer token, and cleans both up with ownership checks on toggle or exit. Disabling `inboundDoor` blocks inbound project/session routes.
- **Explicit model gate.** `requireExplicitModel` (default `true`) rejects external session-open
  requests that omit a model, while leaving local self-dispatch (the autonomous conductor and UI
  doors) unblocked. Model discovery queries Antigravity's language server and degrades gracefully to
  tier aliases (`flash_lite`, `flash`, `pro`) when unavailable.
- **Shared host probe (`hosts-probe.mjs`).** One live-door discovery — door-record scan, pid
  `/health`, on-demand `/models` — backs the `hosts` word and, through the engine's `preflightHost`
  adapter, `cycle preflight`, so preflight and `hosts` cannot disagree about who is online. An
  unreachable target host blocks the launch and names the repair; an online one reads reachable; a
  host demanding an explicit model with no stated route warns; stated routes are validated against
  the target host's catalog in one query, and the `default` placeholder host is never probed. The
  words and doors faces and the MCP engine io open the engine with this same probe instance, and a
  failed discovery degrades to a warning instead of failing the launch.
- **Outbound DSH door (`dsh-adapter.mjs`).** Discovers DSH's local and unified door files, selects
  the latest live door (re-scanning once on auth/connection errors), talks directly over loopback
  without proxy interference, and preserves `model_required` and refusal semantics end-to-end.
- **Contract pin.** Discovery/door records, model responses, session shapes, envelopes, and refusals
  are pinned by `dsh-superworker/packages/superworker-core/fixtures/cross-harness/`.

## Sidecar native web UI

The same sidecar process serves `SuperworkerPanel`: when Antigravity injects the sidecar web port,
it mounts on `sidecar_sdk`; in plain Node and tests, it falls back to a zero-dependency loopback
HTTP server. Both roads share one UI protocol face:

- **No raw CLI relay.** Browser writes (`ui-words.mjs`, `ui-doors.mjs`) map strictly to engine
  `words` actions or `conductor` verbs. Opening a node from the panel uses the same dispatch
  path as the MCP tool, including the node's configured host, model and effort.
- **Shared shape judgements.** Workspace reads (`ui-reading.mjs`) use the vendored engine's storage
  and words modules so record interpretation matches DSH. The one cell not read off the disk is the
  sessions' `alive` set: it is computed at read time from the local Antigravity language server's
  conversation listing (run states naming a run in progress or cancelling), and when the local
  runtime cannot answer it travels as `null` — the panel's stranded judgement reads that as "cannot
  say", never as "every known session is gone", so sessions this machine cannot see stay unjudged.
- **Host theme & honest shell.** `ui-theme.mjs` maps Antigravity CSS variables onto `--dsw-*`
  tokens with DSH fallbacks; `shell.js` polls version (no fabricated push channel) and leaves
  session transcript windows polled on demand from `/api/ui/events` (`ui-transcript.mjs`).

## Autonomous conductor (standalone without DSH)

`sidecars/superworker/conductor.mjs` drives a `.superworker/` line from start to finish without DSH.

- **Single source of truth.** The conductor is not a second state machine: `.superworker/` records
  and the vendored engine own all pipeline state, while the process tracks only ephemeral runtime
  state (sessions it opened, cell mapping, round and retry counts).
- **Host routing & ownership.** Local legs run through `agentapi` directly and are tracked in
  `<dataDir>/conduct-stop.json`, so `hooks/stop-bridge.mjs` routes `fullyIdle === true` `Stop`
  callbacks to the sidecar's `/conduct/stop`. Each successor resolves its own host and selection.
  DSH and Codex own their sessions and advance the shared cycle locally. Antigravity never polls them.
- **Codex confirmation.** A single verified local door must serve the requested model and effort.
  The receipt records a chat awaiting user confirmation in Codex. An uncertain delivery pauses the
  shared cycle before Core releases the dispatch claim, leaving a relay fault for reconciliation.
- **Session notes & capability statement.** Every landed dispatch writes the node's run entry into
  `meta/sessions/<node>.json` with the session's real host word (`antigravity` on local legs, the
  target host's own word on a cross-host leg) — the same note a hand-opened or DSH-dispatched node
  carries — so a panel click walks from node to conversation. Beside the first antigravity-route
  dispatch on a workspace it also lands `meta/host.json`, this host's capability statement
  (`fork: false`, `compact: false`) that preflight and the review plugins read instead of guessing
  from an absence; a statement another host wrote stays untouched, and neither note gates a dispatch.
- **Judge, stop-loss, retry, and gates.** A knock settles a node only when a real verdict is on
  disk. Budget termination pauses the line without retrying; transient `ERROR` retries with bounded
  backoff after clearing the dead claim; `checkpoint` / `stop_pipeline` / `ask_user` gates are
  never overridden.
- **Rework conversation reuse.** Rework reuses an existing session only if it already completed a
  round; empty sessions are never messaged and instead open a fresh session.

## Verify

```bash
node --test tests/*.test.mjs
```

`SW_FIXTURES_DIR` and `SW_CORE_DIR` override the default sibling `dsh-superworker` checkout paths
for contract tests and `scripts/sync-engine.mjs`.
