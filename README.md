# antigravity-superworker

Minimal Antigravity plugin for Phase 1 DSH ⇄ Antigravity cross-harness dispatch.

- `hooks/stop-bridge.mjs` — Pure Node 24 `Stop` hook that requires `fullyIdle === true`, reads `<workspace>/.superworker/meta/stop-callback.json`, and knocks DSH's loopback callback endpoint with `Cookie: sw_stop=<token>`. Fails open silently so offline or unrelated sessions are never blocked.
- `skills/sw-conduct-executor/SKILL.md` — Minimal executor discipline for DSH-dispatched Antigravity sessions.

## Verify

```bash
node --test tests/stop-bridge.test.mjs
```
