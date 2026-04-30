# ADR-0001: Use Vercel AI SDK with AI Gateway provider

**Status:** Accepted
**Date:** 2026-04-30

## Context

Earlier drafts of the design (`ORCHESTRATION.md`, `AGENT_SPECIFICATIONS.md`) describe agents that take an `Anthropic` SDK client as a parameter. `CLAUDE.md` supersedes this and selects the Vercel AI SDK (`ai`) together with the `@ai-sdk/gateway` provider.

We need:
- Structured output from LLMs (validated against Zod schemas).
- The ability to switch models without code changes.
- Built-in retry on malformed structured responses.
- A single API key, cost tracking and budget enforcement.
- Provider failover (e.g. Anthropic → OpenAI) without per-agent code changes.

## Decision

Use:
- `ai` (Vercel AI SDK) for the `generateObject()` API and Zod-schema validation.
- `@ai-sdk/gateway` as the model provider, configured with a single `AI_GATEWAY_API_KEY`.
- Centralised model selection in `src/config/models.ts` exporting a `getModel(modelId?)` helper.
- Default model: `anthropic/claude-sonnet-4-20250514`.
- Agents do **not** receive an LLM client as a parameter; they call `getModel()` themselves.

## Consequences

**Positive:**
- Model swaps are a string change, not a code change.
- Validation, retries and structured output are SDK responsibilities, not ours.
- Single secret to manage; observability and cost tracking come from the gateway.

**Negative / trade-offs:**
- Hard dependency on Vercel's hosted gateway. If the gateway is unavailable, all agents fail. Mitigation: `getModel()` is the only place that constructs the model — replacing it with a direct provider is a localised change.
- Slight indirection vs. calling Anthropic directly.

## Supersedes

The Anthropic-client-as-parameter pattern shown in `ORCHESTRATION.md` and `AGENT_SPECIFICATIONS.md`.
