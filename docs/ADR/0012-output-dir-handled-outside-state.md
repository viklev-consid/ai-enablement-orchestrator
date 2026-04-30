# ADR-0012: `outputDir` is handled outside `WorkflowState`

**Status:** Accepted
**Date:** 2026-04-30

## Context

`ORCHESTRATION.md` stores `outputDir` as a field on `WorkflowState`. `CLAUDE.md` defines `WorkflowState` without that field. The two are inconsistent.

`WorkflowState` represents the **analysis result** — the data agents produce and consume. The output directory is a **runtime concern** of the reporting step: where to write the Markdown file. Mixing the two muddies the boundary between domain state and execution context.

## Decision

- `WorkflowState` does **not** include `outputDir` (matches `CLAUDE.md`).
- `outputDir` is captured by the CLI from the `--output` option and passed as a parameter to:
  - `runWorkflow(repoPath, { outputDir, verbose, ... })`, and
  - `runReportingAgent(state, outputDir)`.
- Agents other than Reporting do not see `outputDir` because they have no business writing files.
- `state.report.markdownPath` is set by the Reporting agent and is the canonical record of where the report was actually written.

## Consequences

**Positive:**
- Clear separation between domain state (what was analysed) and execution context (where to write).
- `WorkflowState` snapshots are portable across runs and useful for debugging without dragging filesystem paths along.
- Reporting can be re-targeted (e.g. write to multiple directories) without state changes.

**Negative / trade-offs:**
- One more parameter on `runWorkflow` and `runReportingAgent`. Negligible.

## Supersedes

The `outputDir`-on-state pattern shown in `ORCHESTRATION.md`'s `createInitialState`.
