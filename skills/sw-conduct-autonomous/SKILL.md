---
name: sw-conduct-autonomous
description: Drive a `.superworker/` work line to the end from Antigravity alone — the sidecar's own conductor starts it, settles each finished leg on the Stop callback, retries transient errors within a bound, and stops at the budget gate and at a checkpoint.
---

# Superworker Autonomous Orchestration (Antigravity side)

This is the entrance for a line that runs **without DSH**: the sidecar's own conductor
(`sidecars/superworker/conductor.mjs`) reads the same `.superworker/` records the engine writes and
carries the line itself. On the factory host nothing here needs `dsh web`: the engine is the
inlined Node package, and sessions open through the sidecar's own executor (Antigravity's
`agentapi` CLI).

## 1. Start it — two doors, one conductor, the engine's words

- **From a conversation** — the sidecar's control plane: `POST /conduct/plan`, `/conduct/advance`,
  `/conduct/pause`, `/conduct/resume` on the port and token published in
  `<dataDir>/sidecar-discovery.json` (the same discovery road `sw-conduct-dispatch-dsh` walks;
  `Authorization: Bearer <token>`), body `{"root", "cycle"?, "model"?, "host"?}` with `root` absolute
  and required.
- **From the panel** — `POST /api/ui/conduct` on the sidecar's UI port, with
  `{"root", "action", "cycle"?, "host"?}` (`host` names the harness, §5; `model` is forwarded to the
  engine's route chain).

Both doors drive the same conductor instance, and the verbs (the panel's `action`) take the engine's
own words and nothing else:

- `plan` — read the next step, write nothing;
- `advance` — claim the free slots, land the material, open one session per cell;
- `pause` / `resume` — the line's own parked bit.

Starting and continuing are the same `advance`, because they are the same act. In a session working
the workspace, read the plan first (the `plan` verb), then `advance` once — after that the line
carries itself and you only act on what the plan stops at.

The launch material is the engine's: every session opens with `/sw-conduct <node id> [pipeline]`,
so the worker reads the node's `intention.md` / `spec.md` and files the node's handoff/close
record. The worker's own discipline is `sw-conduct-executor`'s; the one difference here is the road
its `Stop` takes — the sidecar's `/conduct/stop`, not DSH's door.

## 2. What carries the line between legs

Every dispatched session is registered in the sidecar's own ownership table the moment it is
opened, and the sidecar publishes that table — with its callback endpoint — into its data
directory (`conduct-stop.json`). Antigravity's `Stop` hook (`hooks/stop-bridge.mjs`) reads it and
routes by ownership:

- **this sidecar's session** → the sidecar's `POST /conduct/stop`, and never DSH's door;
- **any other session** → the road the hook always took, DSH's own
  `.superworker/meta/stop-callback.json`, and never the sidecar's door;
- **neither** → nothing is knocked anywhere.

Two gates are never loosened: `fullyIdle === true` (a round with background work still out is the
middle of the round, not its end) and registration (a session this process never opened is
`ignored`). A knock that passes both is judged like this: settle the node **only if a real verdict
is on disk**, then read the plan and carry the line with `advance` when the plan asks for a step.

## 3. The three ways a round ends badly

- **Budget gate — `terminationReason: "TERMINAL_CUSTOM_HOOK"`**: terminal. Nothing settles, nothing
  retries, no next leg opens; the line is paused (`cycles.pause`) so it claims nothing new, and one
  readable log line says why. A person settles the cell by hand (`settle <node>`) and takes the
  line off pause (`cycle resume`) before carrying it on.
- **Transient — `terminationReason: "ERROR"`**: a bounded chain. Each attempt waits
  `SW_CONDUCT_BACKOFF_MS` (factory 1000ms), brings the dead cell's claim down through the engine's
  own retry verb (`cycles.retry --drop`), then re-dispatches the cell — at most
  `SW_CONDUCT_RETRY_LIMIT` times per cell (factory 2). When the chain is spent the cell gives up on
  this host — nothing loops.
- **Every other word** (`MAX_INVOCATIONS`, `NO_TOOL_CALL`, an unknown newer word): observed and
  judged plainly, never retried. A round that ended without closing its node is a `wait`.

`checkpoint` nodes are the engine's own stop: the settle lands, the plan then answers
`stop_pipeline`, and nothing opens past the gate until a person runs `dag approve <node>` and then
`advance`. The conductor never crosses a `stop_pipeline` / `ask_user` plan — those are read, never
overridden.

## 4. Rework reuses the conversation

A cell this sidecar already ran a **full round** on keeps its session: the re-dispatch hands the
new instruction to that same session (`wake` — the executor's `send-message` on the Antigravity
road), which is what saves the context. The hard rule is the probe's (roadmap B3): **a
session that never ran a round is empty, and nothing may ever be sent to it** — the re-dispatch
opens a fresh session instead. So do not "warm up" a session by messaging it; if a cell needs a new
attempt, let the conductor re-dispatch it.

## 5. Which harness runs the session

One knob, `antigravity` (factory) or `dsh`:

1. the call's own `host` word (`POST /api/ui/conduct` accepts it),
2. `SW_CONDUCT_HOST`,
3. `{ "host": "dsh" }` in `<dataDir>/conductor.json`,
4. factory `antigravity`.

`dsh` opens the session through the DSH inbound door (`dsh-adapter.mjs`) instead of the sidecar's
`agentapi` executor, and rework on that road is the door's own `wake`. Either way the session is
registered in the same ownership table, so the sidecar keeps knowing which of its cells is out.
`dsh` only dispatches the leg into DSH: those sessions are not wired back into this side's closure
in this version, so their `Stop` never knocks `/conduct/stop` — the DSH side or a later node has to
supply that road.
