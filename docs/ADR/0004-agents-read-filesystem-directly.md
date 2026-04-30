# ADR-0004: Agents read the filesystem directly (no `tools/` abstraction layer)

**Status:** Accepted
**Date:** 2026-04-30

## Context

`AGENT_SPECIFICATIONS.md` mentions helper modules under `src/tools/` (`glob.ts`, `projectParser.ts`, `fileReader.ts`). `CLAUDE.md` removes that layer and states "Agents read files directly using `fs/promises` and `glob` directly — no abstraction layer".

The tool reads files and matches glob patterns. There is no need to mock the filesystem or swap implementations — fixture directories under `tests/fixtures/` provide deterministic test inputs.

## Decision

- Agents (currently only the Discovery agent) use `fs/promises` and `glob` directly.
- No `src/tools/` directory.
- Tests exercise real filesystem behaviour against `tests/fixtures/sample-repo/`.
- If a future agent needs file reads beyond Discovery, it does the same — no shared helper unless three or more callers actually need it (per `CLAUDE.md`'s "no premature abstractions" rule).

## Consequences

**Positive:**
- Less code to maintain, less indirection.
- Filesystem behaviour is exercised end-to-end in tests, not mocked away.

**Negative / trade-offs:**
- If we later need to support virtual filesystems (e.g. analysing a tarball without extracting), this becomes a bigger refactor — accepted because YAGNI.

## Supersedes

The `src/tools/` layer described in `AGENT_SPECIFICATIONS.md`.
