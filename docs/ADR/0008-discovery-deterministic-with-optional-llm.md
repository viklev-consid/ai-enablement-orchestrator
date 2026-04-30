# ADR-0008: Discovery agent is deterministic, with optional LLM summarisation

**Status:** Accepted
**Date:** 2026-04-30

## Context

The Discovery agent is the foundation of every other agent. It must be:
- Fast (it runs first, before parallel specialists).
- Reliable (failure aborts the run, see [ADR-0009](0009-graceful-degradation.md)).
- Reproducible across runs of the same repository.

LLM calls are slow, costly and non-deterministic. They have no place in the core inventory step.

However, a short LLM-generated narrative summary of the repository is genuinely useful in the report's Repository Overview section.

## Decision

- The core of `runDiscoveryAgent` is **purely deterministic**: filesystem traversal, glob matching, `package.json`/`tsconfig.json` parsing, directory tree generation. No LLM call.
- An **optional** LLM summarisation step augments the inventory with a short narrative, gated by the `--summarise` CLI flag. Off by default.
- When enabled, the summarisation step uses `generateText()` (free-form prose, no schema) and writes to a dedicated `inventory.summary` field. Failure of this optional step is logged but does **not** fail discovery.

## Consequences

**Positive:**
- Default `analyze` runs are fast and free of LLM cost on the first step.
- Tests can exercise discovery fully without mocking the AI SDK.
- The summarisation feature is opt-in and isolated.

**Negative / trade-offs:**
- Two code paths in Discovery, but the optional path is clearly fenced.
