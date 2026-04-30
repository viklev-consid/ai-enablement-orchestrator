# ADR-0010: Mock the AI SDK in automated tests

**Status:** Accepted
**Date:** 2026-04-30

## Context

Calling a real LLM gateway in CI introduces:
- Cost on every PR.
- Flakiness from rate limits and provider outages.
- Non-determinism in assertions.
- A network requirement for the test suite.

The agents we want to test are deterministic functions of `(state, mocked LLM response) → state mutation`. The LLM behaviour itself is the SDK's concern.

## Decision

- Automated tests (unit and integration) **never** call the real gateway.
- A test helper `tests/helpers/mockAi.ts` stubs `generateObject()` (and, where used, `generateText()`) via `vi.mock`/`vi.spyOn`.
- Each agent test asserts on the prompt passed to the mocked SDK and on the state mutation produced by a configured mock response.
- The CI environment must **not** define `AI_GATEWAY_API_KEY`; tests fail closed if they accidentally try to make a real call.
- Optional, manually-triggered live smoke tests live under `tests/smoke/` and run only when explicitly invoked (e.g. `npm run test:smoke`). They are not part of `npm test`.

## Consequences

**Positive:**
- Fast, deterministic, free CI.
- Tests document the prompt → output contract for each agent.
- Schema regressions are caught locally without spending tokens.

**Negative / trade-offs:**
- Mocks can drift from real model behaviour. Mitigated by the optional smoke tests and by the SDK's own validation guaranteeing schema-conformant output in production.
