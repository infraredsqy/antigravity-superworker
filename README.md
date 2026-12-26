# antigravity-superworker

[![GitHub Stars](https://img.shields.io/github/stars/infraredsqy/antigravity-superworker)](https://github.com/infraredsqy/antigravity-superworker/stargazers)

`antigravity-superworker` is a Google Antigravity plugin that plans, runs, and visualizes `.superworker/` multi-step AI agent pipelines directly in Antigravity—either standalone or alongside [dsh-superworker](https://github.com/infraredsqy/dsh-superworker).

## Features

- **Superworker UI Panel**: Available in both the sidebar and auxiliary pane to inspect active pipelines, dependency graphs, execution status, instructions, sparks, issue pool entries, and settings.
- **Autonomous Conductor**: Automatically advances ready pipeline nodes, routes `Stop` hook callbacks, enforces per-session invocation budgets, and supports cross-harness dispatch to DSH and Codex.
- **MCP Integration**: Exposes the `superworker` MCP tool for reading and updating `.superworker/` pipeline records.
- **Built-in Skills**: Bundles the full Superworker skill suite:
  - `/sw-route` — Align on requirements, split work into DAG nodes, and maintain the dependency graph.
  - `/sw-conduct` — Drive a pipeline node from preparation through execution to close or handoff.
  - `/sw-instruct` — Record project-level constraints injected into subsequent pipeline sessions.
  - `/sw-review` — Review delivered pipeline work against routing intent and issue a pass or defect verdict.
  - `/sw-split` — Evaluate and split oversized files along clean responsibility boundaries.
  - `/sw-test-audit` — Audit test suites to remove noise, speed up execution, and separate slow tests.
  - `/sw-issue-scan`, `/sw-issue-discuss`, `/sw-issue-repair` — Scan for quality debt, triage findings, and repair actionable issues in Fix → Review cycles.

## Status

`antigravity-superworker` is in early preview (`0.2.0-alpha.1`). The `.superworker/` record format and cross-harness protocol are evolving alongside `dsh-superworker`.

## Installation

**Prerequisites**: Google Antigravity and Node.js (v24+ recommended).

### Install via Antigravity CLI

```sh
agy plugin install https://github.com/infraredsqy/antigravity-superworker
```

### Install from a Local Clone

```sh
git clone https://github.com/infraredsqy/antigravity-superworker.git
cd antigravity-superworker
node scripts/sync-install.mjs
```

`sync-install.mjs` mirrors the plugin into your Antigravity plugins directory (`~/.gemini/config/plugins/antigravity-superworker` by default, preserving runtime `data/`) and installs the bundled skills in your system locale (`en` or `zh`, overridable with `--lang en|zh`).

## Quick Start

1. Open your workspace in Antigravity and open the **Superworker** panel from the sidebar or auxiliary pane.
2. Run `/sw-route <your goal>` to initialize `.superworker/` and break your goal into planned DAG nodes.
3. Advance the pipeline from the **Superworker** panel or run `/sw-conduct` to drive ready nodes forward.

For a Codex node, start one shared Codex server with a Superworker plugin that advertises
automatic turn start and select `codex` on the pipeline or node. Inbound Codex doors default
`requireExplicitModel` to `true` (configurable), matching DSH and Antigravity. Codex starts each
assigned step using its existing permissions and records the session note on the shared ledger.
Each host handles its own completion, settlement, and advance.

## Development

The shared SuperWorker MCP implementation lives in `mcp/shared/`. Codex copies that directory during development. Both plugins ship their own copy and handle workspace selection and dispatch locally. Edit shared tool descriptions, argument handling and stdio here.

Pass the first command word in `word` and each remaining argument separately. For example, use `{"word":"config","args":["describe","code","test_tier","doc_sync"],"cwd":"/path/to/project"}`.

```sh
node --test tests/*.test.mjs
```

- Architecture, sidecar control plane, and sync scripts: [docs/architecture.md](docs/architecture.md)
- Bugs & feature requests: [GitHub Issues](https://github.com/infraredsqy/antigravity-superworker/issues)
