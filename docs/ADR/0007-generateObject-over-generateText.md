# ADR-0007: `generateObject()` over `generateText()` for all structured LLM calls

**Status:** Accepted
**Date:** 2026-04-30

## Context

Every agent except (optionally) the Discovery agent produces structured output that the rest of the workflow consumes. Hand-rolled JSON parsing of LLM text output is error-prone: malformed JSON, prose preambles, and schema drift are routine.

The Vercel AI SDK provides `generateObject({ schema, ... })` which:
- Forces the model into a structured-output mode (where the provider supports it).
- Parses and validates the response against a Zod schema.
- Retries automatically on validation failure.

## Decision

- Every LLM call that produces domain data uses `generateObject()` with a Zod schema from `src/orchestrator/schemas.ts`.
- `generateText()` is reserved for the optional human-readable Discovery summarisation (see [ADR-0008](0008-discovery-deterministic-with-optional-llm.md)) and any future free-form prose needs.
- If `generateObject()` fails after the SDK's retries, the agent throws `LLMValidationError` (see [ADR-0005](0005-named-error-factory.md)).

## Consequences

**Positive:**
- One canonical pattern across all agents.
- No bespoke JSON-extraction code; no "the model added a markdown fence again" bugs.
- Validation is automatic and uses the same schemas as the rest of the codebase ([ADR-0002](0002-zod-schemas-as-source-of-truth.md)).

**Negative / trade-offs:**
- Tied to the SDK's structured-output abstraction. If we later switch SDKs, we need an equivalent. Mitigated by the SDK's broad provider coverage.
