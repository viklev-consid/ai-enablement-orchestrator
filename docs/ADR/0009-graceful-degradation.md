# ADR-0009: Graceful degradation — only Discovery is fatal

**Status:** Accepted
**Date:** 2026-04-30

## Context

LLM calls and analysis steps fail intermittently. A consultant running the tool against an unfamiliar codebase still benefits from a partial report — five out of six specialist insights is more useful than no report at all.

The Discovery agent is different: every downstream agent depends on `state.inventory`. Without it, no analysis is possible.

## Decision

- **Discovery failure is fatal.** Throw `DiscoveryFailedError`; the CLI exits with code 1.
- **Any other agent failure is non-fatal.** The orchestrator catches the error, wraps it in `AgentFailedError`, records it on `state.agentErrors[agentName]`, leaves the corresponding state field at its initial empty value, and continues.
- The **Reporting agent always runs**, even if every specialist failed. It produces a report that explicitly notes which sections are missing or degraded.
- LLM validation failures (`LLMValidationError`) are treated as a category of agent failure — same handling.
- Failures are surfaced to the user via:
  - A coloured warning during the run (`chalk.yellow`).
  - A "Known limitations of this report" section listing failed agents.

## Consequences

**Positive:**
- Maximises the value of a single run; transient LLM hiccups do not waste a full analysis.
- Report consumers can see exactly what is missing instead of a generic "something failed".

**Negative / trade-offs:**
- Users may overlook a degraded report. Mitigated by prominent warning output and the "Known limitations" section.
- Slightly more state plumbing (`agentErrors` map).
