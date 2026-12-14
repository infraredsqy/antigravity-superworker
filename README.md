# Antigravity Superworker

Plan, run, and monitor multi-step `.superworker/` agent pipelines directly in
Antigravity—standalone or alongside DSH.

## What's included

### UI panel

- **Superworker**: Live pipeline panel available in both the sidebar and auxiliary
  pane to inspect DAG nodes, execution status, instructions, sparks, and settings.

### Skills

| Skill | Description |
| :--- | :--- |
| `sw-route` | Align on requirements, split work into DAG nodes, and maintain the dependency graph. |
| `sw-conduct` | Drive a single pipeline node from preparation through execution to close or handoff. |
| `sw-instruct` | Record a project-level constraint injected into subsequent pipeline sessions. |
| `sw-review` | Review everything a pipeline line delivered against the routing intent and issue a pass or defect verdict. |
| `sw-split` | Evaluate and split an oversized file along clean responsibility boundaries. |
| `sw-test-audit` | Audit a test suite to remove noise, speed up execution, and separate slow tests. |
| `sw-issue-scan` | Scan the codebase for untracked quality debt and record or verify issue pool entries. |
| `sw-issue-discuss` | Inspect issue pool status, filter false positives, and settle external decisions in batches. |
| `sw-issue-repair` | Batch and repair actionable debt from the issue pool with Fix → Review cycles. |

### MCP server & autonomous conductor

- **`superworker`**: MCP tool for reading and updating `.superworker/` pipeline records.
- **Autonomous conductor**: Automatically advances ready pipeline nodes, routes
  stop callbacks, enforces per-session invocation budgets, and supports both
  standalone runs in Antigravity and cross-harness runs with DSH.

## Quick start

1. Open the **Superworker** panel from the sidebar or auxiliary pane.
2. Run `/sw-route` to plan a pipeline for your workspace.
3. Advance the line from the panel or with `/sw-conduct`.

## Example prompts

- *"Plan a new Superworker pipeline for this workspace with `/sw-route`."*
- *"Check the active Superworker pipeline status and advance the next node."*
- *"Scan this workspace for quality debt and record findings in the issue pool."*
- *"Audit the test suite in this repository using `/sw-test-audit`."*

## Documentation

For internal architecture, sidecar control-plane endpoints, sync scripts, and
tests, see [docs/architecture.md](docs/architecture.md).
