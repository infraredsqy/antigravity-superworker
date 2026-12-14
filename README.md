# antigravity-superworker

Antigravity plugin for the DSH ⇄ Antigravity cross-harness: the Phase 1 Stop-bridge hooks and the
Phase 3 control-plane sidecar with an inlined `superworker-core` engine.

- `hooks/stop-bridge.mjs` — Pure Node 24 `Stop` hook that requires `fullyIdle === true`, reads `<workspace>/.superworker/meta/stop-callback.json`, and knocks DSH's loopback callback endpoint with `Cookie: sw_stop=<token>`. Fails open silently so offline or unrelated sessions are never blocked.
- `hooks/pre-invocation-budget.mjs` — `PreInvocation` budget valve: counts invocations and terminates past the limit with `terminationBehavior: "terminate"`.
- `skills/sw-conduct-executor/SKILL.md` — Minimal executor discipline for DSH-dispatched Antigravity sessions.
- `sidecars/superworker/` — The Phase 3 sidecar (see below).
- `skills/sw-conduct-dispatch-dsh/SKILL.md` — Reverse handoff discipline for Antigravity sessions dispatching into DSH.
- `scripts/sync-engine.mjs` — Rebuilds the engine package in the dsh-superworker checkout and inlines its `dist` into `sidecars/superworker/vendor/superworker-core/` with a sha256 manifest. Repeatable: same source tree, same vendor bytes.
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

## Verify

```bash
node --test tests/*.test.mjs
```

`SW_FIXTURES_DIR` points the contract tests at the fixtures folder (default: the sibling
dsh-superworker checkout); `SW_CORE_DIR` points `scripts/sync-engine.mjs` at the engine package.
