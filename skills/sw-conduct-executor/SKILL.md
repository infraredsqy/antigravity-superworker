---
name: sw-conduct-executor
description: Minimal executor discipline for Antigravity sessions dispatched by DSH superworker.
---

# Superworker Executor (Antigravity)

When this session was opened by DSH's `AntigravityAdapter` to execute a single `.superworker/` node:

1. **Read only what the node needs**:
   - Read the node's `intention.md` and `spec.md` under `.superworker/nodes/<uuid>/`.
   - Respect any standing instructions in `.superworker/instructions.json`.
2. **Execute within scope — do not mutate DAG topology**:
   - Complete the work described in `spec.md` and run the verification it specifies.
   - Do **not** add, split, delete, or rewire DAG nodes unless explicitly instructed; leave pipeline advancement to DSH.
3. **Write the handoff/close signal**:
   - Write the required `.superworker/` handoff / close record for the node as instructed in the dispatch prompt so DSH can `settle` and advance to the next leg.
4. **Stop cleanly (`fullyIdle: true`)**:
   - Wait for all background commands or subagents to finish before ending your final turn.
   - The `Stop` hook only notifies DSH once `fullyIdle === true`.
