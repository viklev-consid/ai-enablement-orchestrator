# ADR-0006: yargs with typed `cmd<T,U>()` wrapper

**Status:** Accepted
**Date:** 2026-04-30

## Context

yargs provides a mature CLI framework but its TypeScript inference between `builder` and `handler` requires care. We want full type safety from option declaration to handler argument access, without per-command duplication.

We also need a strict separation between CLI plumbing and domain logic.

## Decision

- Use `yargs` for parsing.
- Wrap every command module with `cmd<T, U>()` (defined in `src/cli/cmd.ts`):

  ```ts
  export function cmd<T, U>(input: CommandModule<T, WithDoubleDash<U>>) {
    return input
  }
  ```

- Each command lives in its own file under `src/cli/commands/` and is a default export of `cmd({...})`.
- Command handlers parse arguments, call a service function (typically in `src/orchestrator/`), and format output. They contain **no business logic**.
- Errors are thrown by the domain layer and rendered via `formatError` (see [ADR-0005](0005-named-error-factory.md)) in a top-level catch in `src/cli/index.ts`.

## Consequences

**Positive:**
- Builder option types flow into the handler `args` parameter automatically.
- Adding a command is a single-file change.
- The CLI shell is replaceable (e.g. by an HTTP adapter) without touching domain code.

**Negative / trade-offs:**
- Developers must remember to use `cmd()` instead of writing a raw `CommandModule` literal — enforced by code review and the existing examples.
