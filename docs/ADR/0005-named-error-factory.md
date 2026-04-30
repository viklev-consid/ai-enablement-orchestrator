# ADR-0005: `NamedError` factory and CLI-side `formatError` mapping

**Status:** Accepted
**Date:** 2026-04-30

## Context

We need:
- Typed domain errors with structured payloads (so handlers can react programmatically).
- A clean separation between domain semantics (what went wrong) and presentation (how the user is told).

## Decision

- A factory `NamedError(name, schema)` produces error classes whose constructor validates the `data` payload through a Zod schema.
- Concrete domain errors live in `src/cli/errors.ts`:
  - `DiscoveryFailedError({ repoPath, reason })` — fatal.
  - `AgentFailedError({ agentName, reason })` — non-fatal; logged and recorded on state.
  - `LLMValidationError({ agentName, zodErrors })` — non-fatal; treated as agent failure.
- Presentation lives in `formatError(error)` in the same file. The CLI is the only layer that turns errors into strings for users.
- Agent code throws domain errors. It does not log to `console`.

## Consequences

**Positive:**
- Errors carry structured data; handlers can branch on type.
- User-facing messages are centralised and easy to localise/customise.
- Zod-validated payloads prevent malformed error data from masking the real problem.

**Negative / trade-offs:**
- Slightly more boilerplate per new error type (a schema and a `formatError` branch).
