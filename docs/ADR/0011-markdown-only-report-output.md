# ADR-0011: Markdown-only report output for v1

**Status:** Accepted
**Date:** 2026-04-30

## Context

The report needs to serve two audiences (technical and business) and to be useful both standalone and as input to other tooling. We considered Markdown, HTML, PDF, and JSON.

## Decision

- v1 emits **a single Markdown file** (`<outputDir>/report.md`) with the seven sections specified in `AGENT_SPECIFICATIONS.md` §11.
- The renderer (`reporting/markdown.ts`) is a pure function `renderReport(state) => string`; the agent (`src/agents/reporting.ts`) is the only component that touches the filesystem.
- The renderer is structured to make adding alternate output formats (HTML, JSON) a non-breaking addition later — but no such formats are implemented in v1.

## Consequences

**Positive:**
- Markdown renders well in GitHub, IDEs and most documentation systems; it is also trivially convertible to HTML/PDF downstream.
- Pure rendering function is trivially snapshot-testable.
- Keeps v1 scope focused.

**Negative / trade-offs:**
- No machine-readable output yet. If another tool needs to consume findings programmatically, it currently has to parse Markdown or call the orchestrator as a library. Acceptable for v1.
