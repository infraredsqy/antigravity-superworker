# antigravity-superworker — Architecture

Antigravity plugin for the DSH ⇄ Antigravity cross-harness — and for a `.superworker/` line that
runs with no DSH at all: the Phase 1 Stop-bridge hooks, the Phase 3 control-plane sidecar with an
inlined `superworker-core` engine, and the Phase 4 native web UI — the standalone `SuperworkerPanel`
product served by the same sidecar process for both the full-page (`/full`) and the aux-pane (`/`)
entrance.

- `hooks/stop-bridge.mjs` — Pure Node 24 `Stop` hook: requires `fullyIdle === true`, then routes by session ownership — a session the sidecar's conductor opened knocks the sidecar's `POST /conduct/stop` with a bearer token, every other session knocks DSH's loopback callback from `<workspace>/.superworker/meta/stop-callback.json` with `Cookie: sw_stop=<token>`. Fails open silently so offline or unrelated sessions are never blocked.
- `hooks/pre-invocation-budget.mjs` — `PreInvocation` budget valve: counts invocations and terminates past the limit with `terminationBehavior: "terminate"`.
- `sidecars/superworker/` — The Phase 3 sidecar with the Phase 4 native web UI (see below).
- `scripts/sync-engine.mjs` — Rebuilds the engine package in the dsh-superworker checkout, inlines its `dist` and shipped `plugins` folder (including both `en` and `zh` skills) into `sidecars/superworker/vendor/superworker-core/` with a sha256 manifest, and keeps the repo's `skills/` synced in `en`. Repeatable: same source tree, same vendor bytes.
- `scripts/sync-skills.mjs` — Extracts the vendored `superworker-core` skills (`sw-route`, `sw-conduct`, `sw-instruct`, `sw-issue-*`, `sw-review`, `sw-split`, `sw-test-audit`) into `skills/` in the chosen language (`en` or `zh`, auto-detected from system locale or overridden via `--lang` / `SW_SKILL_LANG`).
- `scripts/sync-ui.mjs` — Syncs the standalone browser UI product from the dsh-superworker checkout (`lib/standalone-ui/`) into `sidecars/superworker/vendor/superworker-ui/` with a sha256 manifest. Builds by default; `SW_UI_NO_BUILD=1` syncs the bytes already on disk.
- `scripts/sync-install.mjs` — Mirrors this repository into the installed plugin directory (preserving runtime `data/`) and installs the vendored core skills in the system locale's language (`zh*` → `zh`, otherwise `en`; overridable via `--lang en|zh` or `SW_SKILL_LANG=en|zh`).

## Sidecar control plane

`sidecars/superworker/main.mjs` serves a loopback-only, token-authed HTTP control plane on a
random port. The plugin declares the sidecar to the Antigravity plugin host in
`sidecars/superworker/sidecar.json`; it also runs standalone under plain Node, which is how the
tests drive it. At start, when the `inboundDoor` preference (`<dataDir>/ui-prefs.json`, default
`true`) is enabled, it atomically double-writes both `<dataDir>/sidecar-discovery.json`
(`SW_SIDECAR_DISCOVERY_FILE` override; `kind: "superworker-sidecar"`, `plugin`, `protocolVersion`,
`pid`, `port`, `host`, `token`, `startedAt`) and the unified host door `antigravity-<pid>.json`
(`kind: "superworker-door"`, `protocolVersion`, `host: "antigravity"`, `pid`, `address`, `port`,
`token`, `startedAt`) into the unified doors directory (`SW_DOORS_DIR` >
`<SUPERWORKER_HOME_DIR>/.superworker/doors` > `<home>/.superworker/doors`). Both files are written
or removed together when `inboundDoor` toggles via `/api/ui/prefs` and cleaned up with ownership
checks (`pid`, `kind`, and `token`) on shutdown and process exit; a start that finds
`sidecar-discovery.json` recording a live process refuses to run, and disabling `inboundDoor` makes
inbound project/session routes answer `403` `inbound_door_disabled`. Endpoints: `GET /health`,
`GET /models`, `POST /projects/register`, `POST /sessions/create`, `POST /sessions/wake`,
`GET /sessions/status`, `POST /sessions/stop`, `POST /conduct/plan`, `POST /conduct/advance`,
`POST /conduct/dispatch`, `POST /conduct/pause`, `POST /conduct/resume`, `POST /conduct/stop`,
`POST /shutdown`, plus `POST /dsh/sessions/create` — every request needs
`Authorization: Bearer <token>`. `GET /health` reports `capabilities: ["models"]` and the current
`requireExplicitModel` state alongside host/model hints and runtime counters. `GET /models` calls
Antigravity's local language server (`GetAvailableModels` Connect-RPC via `ANTIGRAVITY_LS_ADDRESS`
and `ANTIGRAVITY_CSRF_TOKEN`), filtering image-generation, non-text, and internal models to return
`defaultModel`, `models`, and `complete: true`; when language-server env is absent or the RPC fails,
it degrades gracefully to `defaultModel` (if configured) plus the tier aliases (`flash_lite`,
`flash`, `pro`) with `complete: false`. `POST /sessions/create` hot-reads `requireExplicitModel`
from `<dataDir>/ui-prefs.json` (defaulting to `true` when missing, unreadable, or non-boolean) and
refuses external requests without a non-empty `model` (`200` `{ ok: false, error: "model_required" }`);
local self-dispatch via `conductor.mjs` and `ui-doors.mjs` talks directly to the executor and is
unaffected. Most bodies are the request envelope; the conduct verbs take
`{root, cycle?, node?, model?, host?}` instead (`root` is required and absolute, `cycle` names the
line, `node` targets one cell for `dispatch`, `model` goes to the engine's route chain, `host` is
the autonomous host knob's word) and delegate to the sidecar's own conductor — the same instance
the panel's `/api/ui/conduct` drives — behind the same bearer gate; the callback takes the `Stop`
hook's own shape (`sessionId`, `fullyIdle`, `terminationReason`, `error`). Sessions opened through
these endpoints work on registered projects only, and a project must hold a readable `.superworker`
record tree before a session opens. The executor is pluggable: the default drives the `agentapi`
CLI; tests inject a fake through `SW_SIDECAR_EXECUTOR_SCRIPT`.

The cross-harness contract — discovery and unified door records, models response, session shape,
request and response envelopes, and refusals — is pinned by
`dsh-superworker/packages/superworker-core/fixtures/cross-harness/`.

The same control plane carries the reverse face: `sidecars/superworker/dsh-adapter.mjs` is the
AG → DSH client of the DSH host's inbound local door (`probe`, `health`, and `open`). Discovery
scans `<dshHome>/superworker/doors/*.json` and — unless `SW_DSH_DOORS_DIR` or `DSH_HOME` is
explicitly set — also scans the unified doors directory (`SW_DOORS_DIR` >
`<SUPERWORKER_HOME_DIR>/.superworker/doors` > `<home>/.superworker/doors`): `SW_DSH_DOOR_FILE`
names one door file verbatim, `SW_DSH_DOORS_DIR` moves the directory, `DSH_HOME` moves
`<DSH_HOME>/superworker/doors`, else the default scans `<home>/.dsh/superworker/doors` alongside
`<home>/.superworker/doors`. Validation accepts both legacy DSH door files (`superworker-dsh-door`
with `host: "127.0.0.1"`) and unified door files (`superworker-door` with `host: "dsh"` and
`address: "127.0.0.1"`), deduplicates by `pid:port:token`, checks pid liveness, picks the
latest-started live door, and clears the cache to re-read once on `ECONNREFUSED` / `401` / `403`.
Every call rides plain `node:http` / `node:https` with `agent: false`, so proxy environment
variables cannot hijack the loopback; the bearer token is the door file's own. On the control
plane, `POST /dsh/sessions/create` speaks the pinned envelope and session shape, mapping refusals
to `dsh_offline` / `dsh_unauthorized` / `dsh_config_invalid` / `dsh_invalid_response` /
`model_required` / `dsh_refused` (preserving `model_required` end-to-end for both reverse session
opens and `conductor.mjs` DSH legs).

## Sidecar native web UI

The same sidecar process serves the pipeline record panel: `sidecar.json` declares `has_web_ui`
with both entrances (`/` aux pane, `/full` sidebar). When the host injects
`ANTIGRAVITY_SIDECAR_WEB_PORT`, `main.mjs` mounts the UI face on `sidecar_sdk` (`SidecarApp` pages
and JSON api endpoints, the sample plugin's road); when that module is unavailable — plain Node
tests and command lines — the same face runs on its own zero-dependency loopback server. The
control plane keeps its own port, token and discovery file either way.

The UI face is one protocol face shared by both roads:

- `ui-gateway.mjs` — pages, static half (the vendored panel product, ETagged), and the JSON API:
  the five-record frame with its directory-change version (`/api/ui/frame`, `/api/ui/version`),
  the merged workspace list (`/api/ui/workspaces`), a liveness read (`/api/ui/health`), the
  panel's own preferences (`/api/ui/prefs`, kept in `<dataDir>/ui-prefs.json`, including the
  cross-host interop switches `inboundDoor` and `requireExplicitModel`), the fixed
  record-write doors (`/api/ui/instruction`, `/api/ui/spark`, `/api/ui/config`, `/api/ui/preset`,
  `/api/ui/open`), and the autonomous line's door (`/api/ui/conduct`). No route relays a command
  line from the browser: every write names an action the backend composes, and the conduct door's
  `action` is one of the engine's four words (`plan`, `advance`, `pause`, `resume`).
- `ui-reading.mjs` — the five records, the session side (notes, dispatch claims, handoff tickets)
  and the change fingerprint, read straight off the workspace's `.superworker/` tree with the same
  shape judgements as the DSH host; the weight table and scope vocabulary come from the vendored
  plugins' own storage modules.
- `ui-words.mjs` — every record write through the engine's words layer (instruction add/resolve/
  revive/rm, spark add/drop, config set/unset on the project, line and machine layers, the three
  preset gates), plus the settings readings off the engine's own chain.
- `ui-doors.mjs` — the session-opening doors: the node session through the engine's
  `conductor.dispatch` with the executor injected, and the consult entrances whose first word is
  `/sw-route`, `/sw-conduct`, the migration consult, or the unassigned-nodes consult. No
  chat-window jump is invented — sessions open on the `agentapi` road the control plane already
  drives (bypassing the external `requireExplicitModel` gate), and refusals come back as the
  panel's own outcomes.
- `ui-theme.mjs` — the host theme bridge: Antigravity's CSS variables mapped onto the `--dsw-*`
  semantic tokens the panel consumes, with DSH's own values as the fallbacks so the page never
  comes up white.
- `shell.js` — the browser thin shell: the `PanelPort` over the JSON API (version-polled watch, no
  fabricated push channel), the preferences source, the workspace list (the host's open workspace
  merged with the sidecar's registered projects), and the mount. Session windows are honestly
  empty — no live transcript exists to show, so none is drawn.

The vendor pipeline: `node scripts/sync-engine.mjs && node scripts/sync-ui.mjs` land the engine
(dist + plugins, carrying both `en` and `zh` skills) and the standalone panel product under
`sidecars/superworker/vendor/`, each with a sha256 manifest, and keep the repo's checked-in
`skills/` synced in `en` by default. `node scripts/sync-install.mjs` mirrors the tree into the
installed plugin and automatically selects `zh` or `en` core skills from the system locale
(override with `node scripts/sync-install.mjs --lang en|zh` or `SW_SKILL_LANG=en|zh`).

## Autonomous conductor (a line that runs without DSH)

`sidecars/superworker/conductor.mjs` is the sidecar's own Conductor: the closure that drives one
`.superworker/` work line from start to end on a machine that has no DSH at all. It is not a second
state machine — the inlined engine and the workspace's records are the only source of truth
(`conductor.next` says what the next step is, `cycles.standing` says whether the cell in hand filed
its verdict), and the process keeps only what no record can hold: which sessions *it* opened, which
cell each works, how many rounds each finished, and how many retries one cell has spent.

- **Start / continue.** `POST /api/ui/conduct` (the UI face's door, on the UI port) with
  `{"root", "action", "cycle"?, "model"?, "host"?}`. The words are the engine's: `plan` reads the
  next step and writes nothing, `advance` claims the free slots and opens one session per cell,
  `pause` / `resume` are the line's own parked bit. Starting and continuing are the same `advance`,
  because they are the same act.
- **The sessions.** The executor handed to the engine is built here, so every session the engine
  opens is registered the moment it exists — in this process's ownership table and in the sidecar's
  registry. Sessions open on `antigravity` through `executor-agentapi.mjs` (factory) or on `dsh`
  through `dsh-adapter.mjs`; the knob is one word — the call's own `host`, then `SW_CONDUCT_HOST`,
  then `{"host": "dsh"}` in `<dataDir>/conductor.json`, then the factory `antigravity`. Local
  `antigravity` legs invoke the executor directly and are unaffected by `requireExplicitModel`, while
  `dsh` legs preserve any `model_required` refusal from the DSH door without collapsing it to a
  generic error. On `dsh` the leg is only dispatched: those sessions are not wired back into this
  side's closure in this version, so their `Stop` never knocks `/conduct/stop` — the DSH side or a
  later node has to supply that road.
- **The callback.** While it owns at least one session the sidecar publishes
  `<dataDir>/conduct-stop.json` — kind `superworker-conduct-callback`, the loopback endpoint
  `/conduct/stop`, the bearer token the control plane already demands, the pid, and the ownership
  table — atomically, and withdraws it when the last session leaves or the process stops. It never
  writes the workspace's `.superworker/meta/stop-callback.json`: that record is DSH's.
- **The attribution split.** `hooks/stop-bridge.mjs` reads both records. A session named in the
  sidecar's table knocks `POST /conduct/stop` on the sidecar and **never** DSH's door; any other
  session takes the road the hook always took (DSH's own record under
  `.superworker/meta/stop-callback.json`) and never the sidecar's. The sidecar's record is judged
  strictly — its own kind word, the loopback host, a live pid, a bearer credential and a session
  table — and one that fails any check is no record, so the knock keeps DSH's road. The hook looks
  for it at the data directory the sidecar publishes it into (`SW_SIDECAR_DATA_DIR`, then
  `PLUGIN_DATA`, then the plugin's own `data/`; `SW_CONDUCT_DISCOVERY_FILE` names one file verbatim).
  With both harnesses running the two lines stay apart, and neither takes the other's knock. Two
  gates are never loosened: `fullyIdle === true` (an intermediate stop with background work still
  out is ignored and the watch is kept) and registration (a session this process never opened
  answers `ignored`, `session-not-registered`).
- **The judge.** A registered, fully idle knock settles the node **only when a real verdict is on
  disk** (`standing` says the claim is still in hand and the ticket is not `pending`), then reads
  the plan and carries the line with `advance` when the plan asks for a step. A round that ended
  without closing its node (and without `ERROR`) is a `wait` — the state is never forced.
- **Stop-loss, retry, stop-at-the-gate.** `terminationReason: "TERMINAL_CUSTOM_HOOK"` (the budget
  gate) is terminal: nothing settles, nothing retries, the line is paused (`cycles.pause`) so it
  claims nothing new, and one readable log line says why. `"ERROR"` is the one transient word: a
  bounded chain (`SW_CONDUCT_RETRY_LIMIT`, factory 2 per cell; `SW_CONDUCT_BACKOFF_MS`, factory
  1000ms, waited ahead of each attempt) that brings the dead cell's claim down through the engine's
  own retry verb and then re-dispatches it — the order `src/host/relay.ts:recoverCell` walks on the
  DSH side. Every other word is judged plainly and never retried. A `checkpoint` node settles and
  then reads `stop_pipeline`: nothing opens past the gate until a person approves it (`dag approve`,
  then `advance`), and no plan that says `stop_pipeline` / `ask_user` is ever overridden.
- **Rework reuses the conversation.** A cell that already ran a full round keeps its session and
  receives the new instruction there (`wake` / `send-message`). A session that never ran a round is
  empty, and nothing is ever sent to it (the probe's hard boundary, roadmap B3) — the re-dispatch
  opens a fresh session instead.

Every one of those behaviours is locked by `tests/sidecar-conductor.test.mjs` with no DSH running:
a scripted executor (and a scripted DSH door where the host knob is under test), a temporary
`.superworker/` workspace, and the real sidecar process are the whole machine.

## Verify

```bash
node --test tests/*.test.mjs
```

`SW_FIXTURES_DIR` points the contract tests at the fixtures folder (default: the sibling
dsh-superworker checkout); `SW_CORE_DIR` points `scripts/sync-engine.mjs` at the engine package.
