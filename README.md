# antigravity-superworker

Antigravity plugin for the DSH ⇄ Antigravity cross-harness: the Phase 1 Stop-bridge hooks, the
Phase 3 control-plane sidecar with an inlined `superworker-core` engine, and the Phase 4 native web
UI — the standalone `SuperworkerPanel` product served by the same sidecar process for both the
full-page (`/full`) and the aux-pane (`/`) entrance.

- `hooks/stop-bridge.mjs` — Pure Node 24 `Stop` hook that requires `fullyIdle === true`, reads `<workspace>/.superworker/meta/stop-callback.json`, and knocks DSH's loopback callback endpoint with `Cookie: sw_stop=<token>`. Fails open silently so offline or unrelated sessions are never blocked.
- `hooks/pre-invocation-budget.mjs` — `PreInvocation` budget valve: counts invocations and terminates past the limit with `terminationBehavior: "terminate"`.
- `skills/sw-conduct-executor/SKILL.md` — Minimal executor discipline for DSH-dispatched Antigravity sessions.
- `sidecars/superworker/` — The Phase 3 sidecar with the Phase 4 native web UI (see below).
- `skills/sw-conduct-dispatch-dsh/SKILL.md` — Reverse handoff discipline for Antigravity sessions dispatching into DSH.
- `scripts/sync-engine.mjs` — Rebuilds the engine package in the dsh-superworker checkout and inlines its `dist` and shipped `plugins` folder into `sidecars/superworker/vendor/superworker-core/` with a sha256 manifest. Repeatable: same source tree, same vendor bytes.
- `scripts/sync-ui.mjs` — Syncs the standalone browser UI product from the dsh-superworker checkout (`lib/standalone-ui/`) into `sidecars/superworker/vendor/superworker-ui/` with a sha256 manifest. Builds by default; `SW_UI_NO_BUILD=1` syncs the bytes already on disk.
- `scripts/sync-install.mjs` — Mirrors this repository into the installed plugin directory; the runtime `data/` directory there is preserved.

## Sidecar control plane

`sidecars/superworker/main.mjs` serves a loopback-only, token-authed HTTP control plane on a
random port. The plugin declares the sidecar to the Antigravity plugin host in
`sidecars/superworker/sidecar.json`; it also runs standalone under plain Node, which is how the
tests drive it. At start it writes `sidecar-discovery.json` (pid, port, host, token, protocol
version) atomically into the plugin data directory — where the project and session registry
persists too — and removes the file at exit; a start that finds the discovery file recording a
live process refuses to run. Endpoints: `GET /health`, `POST /projects/register`,
`POST /sessions/create`, `POST /sessions/wake`, `GET /sessions/status`, `POST /sessions/stop`,
`POST /shutdown` — every request needs `Authorization: Bearer <token>`. Sessions work on
registered projects only, and a project must hold a readable `.superworker` record tree before a
session opens. The executor is pluggable: the default drives the `agentapi` CLI; tests inject a
fake through `SW_SIDECAR_EXECUTOR_SCRIPT`.

The cross-harness contract — discovery file, session shape, request and response envelopes — is
pinned by `dsh-superworker/packages/superworker-core/fixtures/cross-harness/`.

The same control plane carries the reverse face: `sidecars/superworker/dsh-adapter.mjs` is the
AG → DSH client of the DSH host's inbound local door — the health read and the five verbs
`open / wake / status / stop / usage`. Discovery scans `<dshHome>/superworker/doors/*.json`:
`SW_DSH_DOOR_FILE` names one door file verbatim, `SW_DSH_DOORS_DIR` moves the directory, else
the default is `<home>/.dsh/superworker/doors`. Each candidate is shape-checked and pid-checked,
the latest-started live door wins, and an `ECONNREFUSED` / `401` / `403` clears the cache and
re-reads the doors once. Every call rides plain `node:http` with `agent: false`, so proxy
environment variables cannot hijack the loopback; the bearer token is the door file's own. The
sidecar's endpoints are `POST /dsh/sessions/create`, `POST /dsh/sessions/wake`, `GET
/dsh/sessions/status`, `POST /dsh/sessions/stop` and `GET /dsh/usage`; they speak the pinned
envelope and session shape, and a refused road answers `dsh_offline` / `dsh_unauthorized` /
`dsh_config_invalid` / `dsh_invalid_response` / `dsh_refused`.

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
  panel's own preferences (`/api/ui/prefs`, kept in `<dataDir>/ui-prefs.json`), and the fixed
  record-write doors (`/api/ui/instruction`, `/api/ui/spark`, `/api/ui/config`, `/api/ui/preset`,
  `/api/ui/open`). No route takes a word line from the browser.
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
  drives, and refusals come back as the panel's own outcomes.
- `ui-theme.mjs` — the host theme bridge: Antigravity's CSS variables mapped onto the `--dsw-*`
  semantic tokens the panel consumes, with DSH's own values as the fallbacks so the page never
  comes up white.
- `shell.js` — the browser thin shell: the `PanelPort` over the JSON API (version-polled watch, no
  fabricated push channel), the preferences source, the workspace list (the host's open workspace
  merged with the sidecar's registered projects), and the mount. Session windows are honestly
  empty — no live transcript exists to show, so none is drawn.

The vendor pipeline: `node scripts/sync-engine.mjs && node scripts/sync-ui.mjs` land the engine
(dist + plugins) and the standalone panel product under `sidecars/superworker/vendor/`, each with
a sha256 manifest; `node scripts/sync-install.mjs` mirrors the tree into the installed plugin.

## Verify

```bash
node --test tests/*.test.mjs
```

`SW_FIXTURES_DIR` points the contract tests at the fixtures folder (default: the sibling
dsh-superworker checkout); `SW_CORE_DIR` points `scripts/sync-engine.mjs` at the engine package.
