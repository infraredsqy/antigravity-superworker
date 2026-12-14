---
name: sw-conduct-dispatch-dsh
description: Dispatch and track DSH sessions from Antigravity through the sidecar's reverse DSH control-plane endpoints (AG → DSH).
---

# Superworker Dispatch to DSH (Antigravity side)

When this session drives a `.superworker/` pipeline node that must run on DSH, dispatch through
the sidecar's reverse face (loopback, `Authorization: Bearer <token>` from
`sidecar-discovery.json` in the plugin data directory):

1. **Register the workspace once**: `POST /projects/register` with `{"path": "<workspace root>"}`.
   The project must hold a readable `.superworker/` record tree — sessions on unknown workspaces
   are refused (`project_not_registered`, `project_records_unreadable`).
2. **Open the cell**: `POST /dsh/sessions/create` with `{"path": "<workspace root>",
   "prompt": "<first instruction>", "model": "<provider/model>"}`. The model is optional and must
   be a full `provider/model` route when given; a bare model word is refused.
3. **Carry the session**: `POST /dsh/sessions/wake` `{"sessionId", "prompt"}` hands the next
   instruction; `GET /dsh/sessions/status?sessionId=…` probes it; `POST /dsh/sessions/stop`
   `{"sessionId"}` cancels the active turn; `GET /dsh/usage?sessionId=…` sums its token spend.
   Only sessions this sidecar process minted are speakable (`session_not_found` otherwise).
4. **Read the error words**: `dsh_offline` (no live DSH door found — is `dsh web` running with
   its superworker inbound door on?), `dsh_unauthorized` (the door refused the token),
   `dsh_config_invalid`, `dsh_invalid_response`, `dsh_refused`. Do not retry blindly; surface
   the word.
5. **Close the handoff**: write the `.superworker/` handoff record for the node as the dispatch
   prompt instructs, so the conductor can settle and advance the line. DSH's own relay picks the
   result up through the record tree — never re-dispatch a cell another harness already holds.
