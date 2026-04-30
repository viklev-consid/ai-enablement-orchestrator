# ADR-0003: Shared `WorkflowState`, no inter-agent communication

**Status:** Accepted
**Date:** 2026-04-30

## Context

Multi-agent systems frequently devolve into hidden coupling: agents importing each other, exchanging messages, or holding shared singletons. This makes data flow opaque and tests fragile.

## Decision

- A single `WorkflowState` object is created per `analyze` invocation and passed explicitly to every agent.
- Agents read from `state` and write back to `state`. They never call other agents.
- The orchestrator (`src/orchestrator/workflow.ts`) is the only component that decides sequencing and parallelism.
- `WorkflowState` is mutated only by agents. The orchestrator and the CLI read from it but do not write to it (per `CLAUDE.md` rules).
- No module-level mutable state; no singletons; no caches shared across runs.

## Consequences

**Positive:**
- Data flow is explicit: every input and output is visible in the state shape.
- Each agent is independently testable by constructing a state object and asserting mutations.
- Parallel execution (Phase 5) is safe because each specialist writes to a distinct state field.

**Negative / trade-offs:**
- Slightly more verbose than passing fine-grained arguments.
- Concurrent writes to the same field are not protected — but the design ensures no two agents target the same field.
