# ADR-0002: Zod schemas as the single source of truth for domain types

**Status:** Accepted
**Date:** 2026-04-30

## Context

Every value produced by the workflow either comes from the filesystem or from an LLM. Both sources are untrusted at the type level — file content can be malformed and LLM output can be inconsistent or hallucinated.

We need runtime validation at every domain boundary, while still benefitting from static TypeScript types.

## Decision

- Define every domain type (`Finding`, `Risk`, `RepositoryInventory`, `StabilisationPlan`, `EnablementRecommendation`, `FinalReport`, …) as a Zod schema in `src/orchestrator/schemas.ts`.
- Derive TypeScript types via `z.infer<typeof XSchema>` and export both the schema and the type.
- Pass the schema directly to `generateObject({ schema })` (see [ADR-0007](0007-generateObject-over-generateText.md)) so the SDK validates and retries on malformed responses.
- Use the same schemas to validate internal `NamedError` payloads (see [ADR-0005](0005-named-error-factory.md)).
- TypeScript `interface`s are reserved for application-level shapes (e.g. `WorkflowState`) that compose Zod-derived types.

## Consequences

**Positive:**
- One canonical definition per domain concept; no drift between runtime and compile time.
- LLM output is validated at the boundary; the rest of the codebase can trust types.
- Refactors propagate automatically through `z.infer`.

**Negative / trade-offs:**
- Slightly more verbose than plain `interface`s.
- Some advanced TypeScript patterns (conditional types, mapped types) become awkward — acceptable given the domain.
