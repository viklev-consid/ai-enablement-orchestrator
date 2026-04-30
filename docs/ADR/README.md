# Architecture Decision Records

This directory contains ADRs for the AI Enablement Orchestrator. Each ADR records a single architectural decision, its context, and consequences.

ADRs follow a lightweight format: **Context · Decision · Consequences · Status**.

## Index

| # | Title | Status |
|---|---|---|
| [0001](0001-use-vercel-ai-sdk-and-gateway.md) | Use Vercel AI SDK with AI Gateway provider | Accepted |
| [0002](0002-zod-schemas-as-source-of-truth.md) | Zod schemas as the single source of truth for domain types | Accepted |
| [0003](0003-shared-workflow-state.md) | Shared `WorkflowState`, no inter-agent communication | Accepted |
| [0004](0004-agents-read-filesystem-directly.md) | Agents read the filesystem directly (no `tools/` abstraction layer) | Accepted |
| [0005](0005-named-error-factory.md) | `NamedError` factory and CLI-side `formatError` mapping | Accepted |
| [0006](0006-yargs-with-typed-cmd-wrapper.md) | yargs with typed `cmd<T,U>()` wrapper | Accepted |
| [0007](0007-generateObject-over-generateText.md) | `generateObject()` over `generateText()` for all structured LLM calls | Accepted |
| [0008](0008-discovery-deterministic-with-optional-llm.md) | Discovery agent is deterministic core with optional LLM summarisation | Accepted |
| [0009](0009-graceful-degradation.md) | Graceful degradation: only Discovery is fatal | Accepted |
| [0010](0010-mock-ai-sdk-in-tests.md) | Mock the AI SDK in automated tests | Accepted |
| [0011](0011-markdown-only-report-output.md) | Markdown-only report output for v1 | Accepted |
| [0012](0012-output-dir-handled-outside-state.md) | `outputDir` is handled outside `WorkflowState` | Accepted |

## Conventions

- File names: `NNNN-kebab-case-title.md`, four-digit zero-padded number.
- New ADRs increment the next number; never rewrite history — supersede with a new ADR.
- Keep each ADR under one page where possible.
