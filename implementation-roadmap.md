# Implementation Roadmap

This roadmap breaks the AI Enablement Orchestrator into small, runnable phases. Each phase ends with:

1. A working CLI invocation that produces meaningful output.
2. A passing `npm test` run covering the new functionality.
3. A satisfied **Definition of Done** checklist (binary criteria).

`CLAUDE.md` is the authoritative source for architecture decisions. Where `ORCHESTRATION.md` and `AGENT_SPECIFICATIONS.md` disagree with it, the deltas are captured as ADRs in [docs/ADR/](docs/ADR/).

---

## Phase Summary

| # | Phase | Outcome |
|---|---|---|
| 0 | Project skeleton & tooling | CLI prints parsed args; vitest runs |
| 1 | Domain schemas, state, errors | Core types + error model unit-tested |
| 2 | Discovery agent (deterministic) | `analyze` prints repository inventory |
| 3 | Reporting agent + minimal pipeline | `analyze` writes a Markdown report to disk |
| 4 | First specialist agent (Architecture) via AI SDK | Report includes architecture findings (mocked in tests) |
| 5 | Remaining specialist agents in parallel | All six specialist sections, tolerant of agent failures |
| 6 | Consolidation, Stabilisation, Enablement | Report contains risks, plan, enablement recommendations |
| 7 | UX polish, optional LLM-augmented discovery, docs | Final user-facing tool with spinners, colours, README, `.env.example` |

---

## Conventions and Constraints (apply to every phase)

These are global. Do not violate without an ADR.

### Toolchain & runtime
- **Node:** `>=20.0.0` declared in `package.json` `engines.node`.
- **Package manager:** `npm` (lockfile committed). Do not introduce `pnpm`/`yarn`.
- **Modules:** `"type": "module"` in `package.json`. ESM throughout. Use `.js` import suffixes when targeting compiled output; `tsx` resolves them at dev time.
- **TypeScript:** `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `target: ES2022`, `module: ESNext`, `moduleResolution: Bundler`. No `any`. No `// @ts-ignore`.
- **Tests:** `vitest`. Test files: `tests/{unit,integration,smoke}/**/*.test.ts`. No co-located tests.

### File layout
- All paths in `CLAUDE.md` §"Project Structure" are canonical. Do not invent `src/lib/`, `src/utils/`, `src/helpers/`, or similar.
- Reports rendered by code in `reporting/markdown.ts` (top-level `reporting/`, not `src/reporting/`) — matches `CLAUDE.md`.

### Code rules
- **Schemas first.** Domain types are Zod schemas in `src/orchestrator/schemas.ts` with `z.infer<>` exports. No standalone `interface` for domain shapes.
- **Prompts in `src/config/prompts.ts` only.** Never inline a system prompt or `buildXPrompt` in an agent file.
- **`getModel()` only.** Agents never accept an LLM client parameter and never construct `gateway()` directly.
- **`generateObject()` for structured calls** (ADR-0007). `generateText()` only for the optional discovery summarisation (ADR-0008).
- **Errors.** Throw `NamedError` instances from `src/cli/errors.ts`. Never `throw new Error(...)` in agent or orchestrator code. Render with `formatError()` only at the CLI boundary.
- **Logging.** No `console.log` in `src/agents/`, `src/orchestrator/`, `reporting/`. Logging is a CLI concern.
- **Determinism.** Renderers and prompt builders are pure functions: no `Date.now()`, no `process.env`, no `fs`. Inject any time/IO from the caller.

### Testing rules
- `vi.mock('@ai-sdk/gateway')` is set up globally in `vitest.config.ts` setup files. Tests fail closed if a real call is attempted.
- `AI_GATEWAY_API_KEY` must be **unset** in the test environment.
- All `tests/fixtures/sample-repo/` content is committed; no test creates fixtures at runtime.

### Branching & commits
- One feature branch per phase: `phase-N-short-slug`.
- Conventional Commits (`feat:`, `test:`, `chore:`, `docs:`). One commit per phase minimum; squash on merge.

### Forbidden across all phases (unless explicitly added in a later phase)
- Adding any dependency not listed in `CLAUDE.md` §"Tech Stack".
- Adding configuration files beyond `.env.example`, `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`.
- Inline system prompts, `console.log` in domain code, `any`, `as unknown as X` casts.
- Writing files outside `<outputDir>` from any agent.

---

## Phase 0 — Project Skeleton & Tooling

**Goal:** A repo that compiles, runs, and tests — with a no-op CLI command in place.

### Required reading
- [CLAUDE.md](CLAUDE.md) — "Tech Stack", "Project Structure", "Commands", "Rules".
- [ADR-0001 — Vercel AI SDK + Gateway](docs/ADR/0001-use-vercel-ai-sdk-and-gateway.md) (informs dependency choices only; no SDK calls yet).
- [ADR-0006 — yargs with typed `cmd<T,U>()` wrapper](docs/ADR/0006-yargs-with-typed-cmd-wrapper.md).
- [ADR-0010 — Mock the AI SDK in tests](docs/ADR/0010-mock-ai-sdk-in-tests.md).

### Required artefacts (file → exports)
- `package.json` — fields: `"type": "module"`, `"engines": { "node": ">=20" }`, `"bin": { "codeaudit": "./dist/cli/index.js" }`, scripts: `dev`, `build`, `test`, `coverage`, `typecheck`.
- `tsconfig.json` — settings as listed in Conventions above; `outDir: "dist"`, `rootDir: "."`.
- `vitest.config.ts` — `setupFiles: ['tests/setup.ts']`, coverage provider `v8`.
- `tests/setup.ts` — global `vi.mock('@ai-sdk/gateway')`; assertion that `AI_GATEWAY_API_KEY` is unset.
- `.env.example` — single line `AI_GATEWAY_API_KEY=`.
- `.gitignore` — node_modules, dist, .env, coverage, reports.
- `src/cli/cmd.ts` — exports `cmd<T,U>(...)`.
- `src/cli/index.ts` — loads dotenv, builds yargs with `.strict()`, `.demandCommand(1)`, registers `analyze`, calls `.parseAsync()`. Top-level `try/catch` calling `formatError` (stub for now).
- `src/cli/commands/analyze.ts` — `analyze <path>` with options `--output` (default `./reports`), `--verbose` (default `false`). Handler logs the parsed args and exits 0.
- Empty directories committed via `.gitkeep`: `src/agents/`, `src/orchestrator/`, `src/config/`, `reporting/`, `tests/unit/`, `tests/integration/`, `tests/fixtures/sample-repo/`.

### Implementation notes
- Dependencies (runtime): `ai`, `@ai-sdk/gateway`, `yargs`, `zod`, `glob`, `chalk`, `ora`, `dotenv`. Dev: `typescript`, `tsx`, `vitest`, `@vitest/coverage-v8`, `@types/node`, `@types/yargs`.
- yargs entry point uses `hideBin(process.argv)` and `.parseAsync()`.

### Tests (verification)
- **Unit:** `cmd()` returns the input unchanged (identity at runtime; type-level test via a `satisfies CommandModule<...,...>` assertion in a `.test-d.ts` or inline).
- **Unit:** `analyze` builder declares `path` positional, `output` default `./reports`, `verbose` default `false`.
- **CLI smoke:** spawn `npx tsx src/cli/index.ts analyze ./tmp --output ./out`, assert exit code 0 and that args are echoed.
- **CLI smoke:** `npx tsx src/cli/index.ts --help` exits 0.

### Definition of Done
- [ ] `npm install` clean, no peer-dep warnings beyond known SDK ones.
- [ ] `npm run typecheck` passes.
- [ ] `npm test` passes with ≥ 1 unit test and the two smoke tests.
- [ ] `npx tsx src/cli/index.ts analyze ./anything` exits 0 and prints args.

### Do not
- Do not add ESLint/Prettier configs (out of scope for v1).
- Do not introduce a logger library — use `console` *only* at the CLI boundary.
- Do not implement any agent logic.

---

## Phase 1 — Domain Schemas, State, Errors

**Goal:** Encode the domain (Findings, Risks, Plan, Inventory, Report) and the error model. Nothing calls the LLM yet.

### Required reading
- [CLAUDE.md](CLAUDE.md) — "Workflow State" (full schema listing) and "Error Handling".
- [ORCHESTRATION.md](ORCHESTRATION.md) — "State Initialisation" (note `agentErrors` map; no `outputDir`).
- [ADR-0002 — Zod schemas as source of truth](docs/ADR/0002-zod-schemas-as-source-of-truth.md).
- [ADR-0003 — Shared `WorkflowState`, no inter-agent communication](docs/ADR/0003-shared-workflow-state.md).
- [ADR-0005 — `NamedError` factory and `formatError`](docs/ADR/0005-named-error-factory.md).
- [ADR-0012 — `outputDir` outside `WorkflowState`](docs/ADR/0012-output-dir-handled-outside-state.md).

### Required artefacts (file → exports)
- `src/orchestrator/schemas.ts` — schemas and inferred types (names exact):
  - `Severity`, `Confidence`, `Effort`, `Priority` (Zod enums)
  - `RepositoryInventorySchema` → type `RepositoryInventory`
  - `FindingSchema` → `Finding`
  - `RiskSchema` → `Risk`
  - `StabilisationActionSchema` → `StabilisationAction`
  - `StabilisationPlanSchema` → `StabilisationPlan`
  - `EnablementRecommendationSchema` → `EnablementRecommendation`
  - `FinalReportSchema` → `FinalReport`
- `src/orchestrator/state.ts` — `WorkflowState` interface (including `agentErrors: Record<string, string>`), `createInitialState(repoPath: string): WorkflowState`.
- `src/cli/errors.ts` — `NamedError(name, schema)` factory, `DiscoveryFailedError`, `AgentFailedError`, `LLMValidationError`, `formatError(error: unknown): string` (never throws, always returns non-empty string).
- `src/cli/index.ts` — top-level catch now uses real `formatError`; exits with code 1 on `DiscoveryFailedError`, code 0 otherwise (decisions about other exit codes deferred).

### Implementation notes
- `agentErrors` is part of `WorkflowState` from this phase forward — do not retrofit later.
- `createInitialState` returns plain values; no `Object.freeze`.
- `Risk.relatedFindings` references `Finding.title` strings (locked here so later phases don't rediscover this contract).

### Tests (verification)
- **Unit:** each schema accepts a representative valid object and rejects malformed input (bad enum, missing required field, wrong type).
- **Unit:** `createInitialState('/x').agentErrors` is `{}`; all array fields are `[]`; nullable fields are `null`.
- **Unit:** `NamedError(...)` validates `data` via the supplied schema and throws on bad data.
- **Unit:** each branch of `formatError` produces the documented message; the generic fallback handles `null`, `undefined`, plain objects.
- **Type-level:** `const _x: Finding = z.infer<typeof FindingSchema> satisfies Finding` (compile-time guard that schema↔type stay in sync).

### Definition of Done
- [ ] All schemas exported with the names above.
- [ ] `WorkflowState` includes `agentErrors`.
- [ ] `formatError` covers all three domain errors plus a generic fallback.
- [ ] Coverage on `src/orchestrator/schemas.ts`, `src/orchestrator/state.ts`, `src/cli/errors.ts` ≥ 95% statements/branches.

### Do not
- Do not add helper functions for "common" schema patterns — duplication is fine here.
- Do not add a `Findings` aggregate type or other higher-order shapes; agents write to specific state fields.

---

## Phase 2 — Discovery Agent (deterministic)

**Goal:** First real workflow step. No LLM yet — pure filesystem inventory.

### Required reading
- [AGENT_SPECIFICATIONS.md](AGENT_SPECIFICATIONS.md) §1 "Repository Discovery Agent".
- [ORCHESTRATION.md](ORCHESTRATION.md) — "Sequence" (Step 1) and "Context Management".
- [ADR-0004 — Agents read the filesystem directly](docs/ADR/0004-agents-read-filesystem-directly.md).
- [ADR-0008 — Discovery deterministic, optional LLM summarisation](docs/ADR/0008-discovery-deterministic-with-optional-llm.md) (deterministic core only in this phase).
- [ADR-0009 — Graceful degradation: only Discovery is fatal](docs/ADR/0009-graceful-degradation.md).

### Required artefacts (file → exports)
- `src/orchestrator/workflow.ts` — `runWorkflow(repoPath, options): Promise<WorkflowState>`. Calls `runDiscoveryAgent` only.
- `src/agents/discovery.ts` — `runDiscoveryAgent(state, options?: { summarise?: boolean }): Promise<void>`. The `summarise` branch is a no-op stub in this phase.
- `src/config/models.ts` — `getModel(modelId?: string)` wrapper around `gateway()`. Not yet called.
- `tests/fixtures/sample-repo/` — committed synthetic project: `package.json`, `tsconfig.json`, `src/index.ts`, `src/feature.ts`, `tests/feature.test.ts`, `README.md`, `.github/workflows/ci.yml`, `Dockerfile`, `.env.example`.

### Implementation notes — locked contracts
**Glob patterns** (apply in this exact order; first match wins for category):

| Category | Patterns |
|---|---|
| `solutionFiles` | `**/*.sln`, `pnpm-workspace.yaml`, `turbo.json`, `nx.json` |
| `projectFiles` | `**/package.json`, `**/*.csproj`, `**/pyproject.toml`, `**/Cargo.toml`, `**/go.mod` |
| `testFiles` | `**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts}`, `**/__tests__/**/*.{ts,tsx,js,jsx}` |
| `pipelineFiles` | `.github/workflows/**/*.{yml,yaml}`, `azure-pipelines.yml`, `.gitlab-ci.yml`, `Jenkinsfile`, `.circleci/config.yml` |
| `dockerFiles` | `**/Dockerfile*`, `**/docker-compose*.{yml,yaml}` |
| `configFiles` | `tsconfig*.json`, `.env*` (not `.env`), `vite.config.*`, `vitest.config.*`, `eslint.config.*`, `.eslintrc*`, `prettier.config.*`, `.prettierrc*`, `next.config.*`, `astro.config.*`, `nuxt.config.*` |
| `documentationFiles` | `**/*.md`, `docs/**/*` |

**Always-ignored paths** for every glob: `**/node_modules/**`, `**/.git/**`, `**/dist/**`, `**/build/**`, `**/.next/**`, `**/coverage/**`.

**Directory tree format:** ASCII tree, depth-first, sorted alphabetically (directories first), max depth 8, max 500 lines (suffix line ` … (truncated)` when exceeded). Same ignore list as above.

**Language detection:** priority is (1) presence of manifest files (e.g. `package.json` ⇒ JavaScript/TypeScript depending on `tsconfig.json`/`.ts` files; `Cargo.toml` ⇒ Rust; `pyproject.toml` ⇒ Python; `go.mod` ⇒ Go; `*.csproj` ⇒ C#); (2) extension counts as a tiebreaker only.

**Framework detection:** read `package.json` `dependencies` + `devDependencies` and match a fixed allow-list: `react`, `next`, `vue`, `nuxt`, `astro`, `svelte`, `express`, `fastify`, `nestjs`, `vitest`, `jest`, `playwright`, `cypress`. No regex on source files in this phase.

**File scan caps:** abort with `DiscoveryFailedError({ reason: "Repository too large (> 10000 files)" })` if total scanned files exceed 10 000 (after ignore filters).

**Repo root validation:** path exists, is a directory, is readable. Failure ⇒ `DiscoveryFailedError`.

### Tests (verification)
- **Unit:** language detection on synthetic manifests (TS, Python, Rust, mixed).
- **Unit:** framework detection from `package.json` (positive + negative).
- **Unit:** glob categorisation against an in-memory fixture; assert exact arrays.
- **Unit:** directory tree truncation past 500 lines; ignored paths absent.
- **Integration:** `runWorkflow('tests/fixtures/sample-repo')` returns a state where `inventory` matches a snapshot.
- **Integration:** `runWorkflow('/no/such/path')` throws `DiscoveryFailedError`; CLI smoke confirms exit code 1.
- **CLI smoke:** `analyze ./tests/fixtures/sample-repo --verbose` prints the inventory JSON.

### Runnable check
```bash
npx tsx src/cli/index.ts analyze ./tests/fixtures/sample-repo --verbose
```

### Definition of Done
- [ ] All seven file categories populated against the fixture repo and snapshot-tested.
- [ ] Truncation, ignore-list, and depth limits enforced and tested.
- [ ] Discovery failure exits 1; success exits 0.
- [ ] No LLM call (verified by global mock — zero invocations).

### Do not
- Do not introduce a `tools/` or `fileReader.ts` abstraction.
- Do not parse source files for language/framework detection in this phase.
- Do not call the LLM (the `--summarise` flag arrives in Phase 7).

---

## Phase 3 — Reporting Agent + Minimal Pipeline

**Goal:** First on-disk report. The pipeline now ends with a Markdown file, even if only the Repository Overview section is populated.

### Required reading
- [AGENT_SPECIFICATIONS.md](AGENT_SPECIFICATIONS.md) §11 "Reporting Agent".
- [ORCHESTRATION.md](ORCHESTRATION.md) — "Workflow Implementation Sketch" (Reporting always runs).
- [ADR-0011 — Markdown-only report output](docs/ADR/0011-markdown-only-report-output.md).
- [ADR-0009 — Graceful degradation](docs/ADR/0009-graceful-degradation.md) (renderer must handle empty/null fields).
- [ADR-0012 — `outputDir` outside `WorkflowState`](docs/ADR/0012-output-dir-handled-outside-state.md).

### Required artefacts
- `reporting/markdown.ts` — `renderReport(state: WorkflowState, generatedAt: string): string`. Pure: no `fs`, no `Date`, no `process.env`.
- `src/agents/reporting.ts` — `runReportingAgent(state, outputDir): Promise<void>`. `mkdir { recursive: true }` on `outputDir`; writes `<outputDir>/report.md`; sets `state.report`.
- `src/orchestrator/workflow.ts` — Discovery → Reporting.
- `src/cli/commands/analyze.ts` — on success, print the report path with `chalk.green`.

### Implementation notes — locked contracts
**Section headings (verbatim):**
```
# Repository Assessment Report

## 1. Executive Summary
## 2. Repository Overview
## 3. Assessment Scorecard
## 4. Risk Register
## 5. Stabilisation Plan
## 6. AI Enablement Recommendations
## 7. Technical Appendix
```

**Placeholder text for missing/empty sections:** `_Not yet collected._` (italic, exact string).

**Known limitations notice:** rendered immediately after the H1 when `state.agentErrors` is non-empty:
```
> **Known limitations of this report**
> The following agents failed during analysis: <comma-separated agent names>.
> Affected sections may be incomplete.
```

**`FinalReport` population:**
- `markdownPath = path.resolve(outputDir, 'report.md')`
- `generatedAt` injected from caller (the agent), not from the renderer
- `executiveSummary`, `technicalSummary` are deterministic strings derived from `state` in this phase (e.g. `"Analysis covered N project files across M languages."`)

**Output safety:** never write outside `outputDir`. Reject `outputDir` values containing `..` after `path.resolve` if they escape `process.cwd()` — fail with a thrown `Error` (not yet a `NamedError`; out of scope).

### Tests (verification)
- **Unit:** `renderReport(stateWithOnlyInventory, '2026-01-01T00:00:00Z')` snapshot.
- **Unit:** `renderReport` on fully empty state contains `_Not yet collected._` exactly six times.
- **Unit:** `renderReport` on state with `agentErrors` includes the limitations notice with the failing agent names.
- **Unit:** the renderer makes zero filesystem or `Date` calls (verified via `vi.spyOn`).
- **Integration:** end-to-end run on the fixture repo writes `report.md`; file exists; contains all seven `## ` headings; `state.report.markdownPath` is absolute.

### Runnable check
```bash
npx tsx src/cli/index.ts analyze ./tests/fixtures/sample-repo --output ./tmp-report
ls ./tmp-report/report.md
```

### Definition of Done
- [ ] Report file written for every successful run.
- [ ] Renderer is pure (test-enforced).
- [ ] All seven sections present, even on empty state.

### Do not
- Do not introduce templating libraries (`handlebars`, `mustache`). Plain string concatenation or template literals.
- Do not let the renderer touch the filesystem.

---

## Phase 4 — First Specialist Agent (Architecture) via AI SDK

**Goal:** Prove the LLM integration end-to-end with one specialist agent. Establish patterns the remaining specialists will copy.

### Required reading
- [CLAUDE.md](CLAUDE.md) — "Agent Pattern" (canonical skeleton).
- [AGENT_SPECIFICATIONS.md](AGENT_SPECIFICATIONS.md) — "Standard agent skeleton" and §2 "Architecture Assessment Agent".
- [ADR-0001 — Vercel AI SDK + Gateway](docs/ADR/0001-use-vercel-ai-sdk-and-gateway.md).
- [ADR-0007 — `generateObject()` over `generateText()`](docs/ADR/0007-generateObject-over-generateText.md).
- [ADR-0010 — Mock the AI SDK in tests](docs/ADR/0010-mock-ai-sdk-in-tests.md).
- [ADR-0005 — `NamedError` factory](docs/ADR/0005-named-error-factory.md).

### Required artefacts
- `src/config/prompts.ts` — `ARCHITECTURE_SYSTEM_PROMPT: string`, `buildArchitecturePrompt(state: WorkflowState): string` (pure function).
- `src/agents/architecture.ts` — `runArchitectureAgent(state): Promise<void>`.
- `tests/helpers/mockAi.ts` — `mockGenerateObject<T>(response: T | Error | ((args: unknown) => T | Promise<T>)): void` and a `resetAiMocks()` helper. Used by all later phases.
- `src/orchestrator/workflow.ts` — Discovery → Architecture → Reporting (still sequential).

### Implementation notes — locked contracts
- Schema for the call: `z.object({ findings: z.array(FindingSchema) })`. No bare arrays.
- Each `generateObject` call is wrapped with `AbortSignal.timeout(60_000)` and passes `experimental_telemetry: { functionId: 'architecture' }` (or equivalent tagging) so gateway cost tracking is per-agent.
- On `generateObject` throw, the agent throws `LLMValidationError({ agentName: 'architecture', zodErrors: [...] })` for Zod failures, otherwise `AgentFailedError({ agentName: 'architecture', reason })`.
- `buildArchitecturePrompt` does **not** include the strings `"JSON"`, `"return JSON"`, `` "```json" `` — schema mode handles structure. (Test enforces this.)
- File sampling: at most 20 source files, each truncated to 4 KB. Selection priority: entry-point files (heuristic: `src/index.*`, `src/main.*`, files referenced from `package.json` `main`/`module`/`exports`) then largest `.ts/.js` files by line count.

### Tests (verification)
- **Unit:** mocked `generateObject` returns valid `{ findings: [...] }`; assert `state.architectureFindings` is populated and equal.
- **Unit:** mocked `generateObject` throws a Zod-style error → agent throws `LLMValidationError` with `agentName: 'architecture'`.
- **Unit:** mocked `generateObject` throws a generic error → agent throws `AgentFailedError`.
- **Unit:** `buildArchitecturePrompt(state)` does not contain forbidden tokens (`"JSON"`, etc.).
- **Unit:** `buildArchitecturePrompt` is deterministic for a given state (called twice, identical output).
- **Integration:** full workflow with mocked LLM produces a report containing populated Architecture content.

### Runnable check
```bash
AI_GATEWAY_API_KEY=... npx tsx src/cli/index.ts analyze ./tests/fixtures/sample-repo
# Real call against gateway; report.md contains architecture findings
```

### Definition of Done
- [ ] One canonical agent pattern in place; subsequent specialists must copy it verbatim.
- [ ] `tests/helpers/mockAi.ts` is the single mocking entry point.
- [ ] Per-call `AbortSignal.timeout(60_000)` enforced.

### Do not
- Do not bypass schema mode by parsing JSON from `generateText`.
- Do not catch `generateObject` errors silently.
- Do not duplicate the prompt builder pattern in agent files.

---

## Phase 5 — Remaining Specialist Agents in Parallel

**Goal:** All six specialists running concurrently with graceful failure tolerance.

### Required reading
- [AGENT_SPECIFICATIONS.md](AGENT_SPECIFICATIONS.md) §3–§7.
- [ORCHESTRATION.md](ORCHESTRATION.md) — "Workflow Implementation Sketch" (`Promise.all` + `safeAgent`).
- [ADR-0003 — Shared `WorkflowState`](docs/ADR/0003-shared-workflow-state.md).
- [ADR-0009 — Graceful degradation](docs/ADR/0009-graceful-degradation.md).
- [ADR-0007 — `generateObject()`](docs/ADR/0007-generateObject-over-generateText.md).

### Required artefacts
- Prompts in `src/config/prompts.ts`: `SECURITY_*`, `CODE_QUALITY_*`, `TESTING_*`, `OPERATIONS_*`, `DOCUMENTATION_*` system prompts and `buildXPrompt` builders.
- Agent files: `src/agents/security.ts`, `codeQuality.ts`, `testing.ts`, `operations.ts`, `documentation.ts` — copy the Phase 4 pattern.
- `src/orchestrator/workflow.ts` — replace single architecture call with `Promise.all` over all six specialists, each wrapped by `safeAgent` (per `ORCHESTRATION.md`). No `p-limit` or other concurrency library — the fan-out is statically 6.
- `reporting/markdown.ts` — render six specialist sections; show "Agent failed: <reason>" placeholder when the agent's name is in `state.agentErrors`.

### Implementation notes — locked contracts
- **File sampling caps per agent:** max 20 source files, max 100 KB total per agent. Prompt builders truncate aggressively.
- **Prompt size budget:** `buildXPrompt(largeState)` ≤ 60 000 characters. Test asserts this.
- **Failure ordering in `agentErrors`:** insertion order = completion order of `Promise.all` (i.e. order in which failures resolved). Document this in `state.ts`.
- **Parallelism:** all six start simultaneously; no staggering, no rate-limiting in v1.

### Tests (verification)
- **Unit:** one happy-path test per specialist with mocked `generateObject`.
- **Unit:** each `buildXPrompt` does not contain forbidden tokens; each is deterministic.
- **Unit:** prompt-size-budget test per specialist using a synthetic large `WorkflowState`.
- **Integration:** failure-injection matrix (parameterised test): 0, 1, 3, 6 specialists fail. In every case the report writes successfully and `state.agentErrors` has the expected keys.
- **Integration:** report contains "Agent failed" notice for failed specialists and normal content for the rest.

### Runnable check
```bash
npx tsx src/cli/index.ts analyze ./tests/fixtures/sample-repo
# Report has all six specialist sections
```

### Definition of Done
- [ ] All six specialists implemented to the same pattern.
- [ ] `safeAgent` wrapper in `workflow.ts` matches `ORCHESTRATION.md`'s sketch exactly.
- [ ] Failure-injection matrix passes.
- [ ] Prompt-size-budget test passes per agent.

### Do not
- Do not add `p-limit`, `p-queue`, or any concurrency dependency.
- Do not let one specialist's failure cause `Promise.all` to reject (the wrapper catches per agent).
- Do not log warnings inside agents — the workflow's caller (CLI) is responsible.

---

## Phase 6 — Consolidation, Stabilisation, Enablement

**Goal:** Higher-level synthesis agents. The report now contains the cross-cutting outputs that justify the tool's existence.

### Required reading
- [AGENT_SPECIFICATIONS.md](AGENT_SPECIFICATIONS.md) §8, §9, §10.
- [CLAUDE.md](CLAUDE.md) — `RiskSchema`, `StabilisationPlanSchema`, `EnablementRecommendationSchema`.
- [ORCHESTRATION.md](ORCHESTRATION.md) — "Sequence" Steps 3–5.
- [ADR-0007](docs/ADR/0007-generateObject-over-generateText.md), [ADR-0009](docs/ADR/0009-graceful-degradation.md).

### Required artefacts
- Prompts: `CONSOLIDATION_*`, `STABILISATION_*`, `ENABLEMENT_*` in `src/config/prompts.ts`.
- Agent files: `src/agents/consolidation.ts`, `stabilisation.ts`, `enablement.ts`.
- Workflow: append three sequential `safeAgent` calls after the parallel block, before reporting.
- Renderer: fill Risk Register, Stabilisation Plan, AI Enablement Recommendations sections.

### Implementation notes — locked contracts
- **`Risk.relatedFindings` references `Finding.title`** (locked in Phase 1). Consolidation prompt instructs the model to use these exact titles.
- **Empty-input semantics:**
  - Consolidation with all findings empty ⇒ `state.risks = []`. Renderer writes `_No risks identified._` in the Risk Register.
  - Stabilisation with `risks = []` ⇒ `stabilisationPlan` populated with empty `blockers/quickWins/longTerm` arrays and 30/60/90-day strings explaining "no critical risks found".
  - Enablement always runs; tolerates `risks = []` and `stabilisationPlan = null`.
- **30/60/90-day format:** plain prose paragraphs (≤ 300 words each), not bullet lists. Locked here.
- Schemas:
  - Consolidation: `z.object({ risks: z.array(RiskSchema) })`
  - Stabilisation: `StabilisationPlanSchema` directly
  - Enablement: `z.object({ recommendations: z.array(EnablementRecommendationSchema) })`

### Tests (verification)
- **Unit:** each agent with mocked `generateObject` returning schema-valid output; assert state mutations.
- **Unit:** each agent handles empty upstream state without throwing (consolidation: empty findings; stabilisation: empty risks; enablement: null plan).
- **Unit:** renderer outputs `_No risks identified._` when `state.risks` is empty.
- **Integration:** full workflow on fixture repo with all LLM calls mocked writes a report containing all seven sections with non-placeholder content (except for naturally empty cases).

### Runnable check
```bash
npx tsx src/cli/index.ts analyze ./tests/fixtures/sample-repo
```

### Definition of Done
- [ ] Risk → Finding linkage uses `Finding.title` consistently.
- [ ] Empty-input semantics behave as locked above.
- [ ] All seven report sections render meaningful content on the fixture.

### Do not
- Do not introduce a `findingId` field; titles are the join key in v1.
- Do not branch the workflow on the presence of risks — the three agents always run.

---

## Phase 7 — UX Polish, Optional LLM-Augmented Discovery, Docs

**Goal:** Final v1 polish. The tool should feel finished.

### Required reading
- [CLAUDE.md](CLAUDE.md) — "UX", "CLI Usage", "Rules".
- [AGENT_SPECIFICATIONS.md](AGENT_SPECIFICATIONS.md) §1 (optional summarisation).
- [ADR-0008 — Discovery deterministic with optional LLM](docs/ADR/0008-discovery-deterministic-with-optional-llm.md).
- [ADR-0001 — Vercel AI SDK + Gateway](docs/ADR/0001-use-vercel-ai-sdk-and-gateway.md).

### Required artefacts
- `src/cli/ui.ts` — `withSpinner(label, fn)`. No-op when `verbose === true` or `process.stdout.isTTY === false`.
- Updates to `src/agents/discovery.ts` — implement the `summarise` branch using `generateText()` (no schema). Failure of this optional step is logged and **does not** fail discovery.
- `src/cli/commands/analyze.ts` — add `--summarise` flag (default `false`). When set without `AI_GATEWAY_API_KEY`, log a warning and proceed without summarisation.
- `README.md` — install, configure, run, examples, troubleshooting.
- `.env.example` — final, with comments.
- Build pipeline: `npm run build` produces `dist/` with executable shebang on `dist/cli/index.js` (`#!/usr/bin/env node`) and `chmod +x` post-build step in `package.json` script.

### Implementation notes — locked contracts
- Spinner suppression rules: verbose OR non-TTY ⇒ no spinner; just print the step label as `chalk.dim`.
- Colour conventions: errors `chalk.red`, success `chalk.green`, info `chalk.dim`, warnings `chalk.yellow`.
- Summarisation prompt: short — "Write a 3-sentence overview of this repository for a senior engineer." Output stored on `state.inventory.summary` (add nullable `summary?: string` to `RepositoryInventorySchema`; this is the only schema change in this phase).
- `--summarise` + missing `AI_GATEWAY_API_KEY`: warning to stderr, continue.

### Tests (verification)
- **Unit:** `withSpinner` is a no-op when `verbose=true` or `isTTY=false` (asserted by spying on `ora`).
- **Unit:** discovery summarisation calls `generateText` only when `--summarise` is true; default path makes zero LLM calls.
- **Unit:** discovery summarisation failure leaves `state.inventory.summary` unset and does not throw.
- **Integration:** `--verbose` end-to-end run produces stable, snapshot-able log output (no spinner frames).
- **CLI smoke:** `--help` output snapshot.
- **Build smoke:** `npm run build && node dist/cli/index.js --help` exits 0.

### Runnable check
```bash
npm run build
npx codeaudit analyze ./tests/fixtures/sample-repo --output ./reports --verbose
npx codeaudit analyze ./tests/fixtures/sample-repo --summarise
```

### Definition of Done
- [ ] `dist/cli/index.js` is executable after `npm run build`.
- [ ] `--summarise` works and is gated correctly when the API key is missing.
- [ ] README sufficient for a new user to install and run the tool.

### Do not
- Do not add other output formats (HTML/PDF/JSON) — out of scope for v1.
- Do not add a config file format (everything is CLI flags + env vars).

---

## Cross-Phase Quality Gates

Every phase must satisfy:

- `npm run typecheck` clean.
- `npm test` green; coverage thresholds enforced from Phase 1 onwards (target: 80% statements/branches on `src/orchestrator/`, `src/agents/`, `src/cli/errors.ts`, `reporting/`).
- No live LLM calls during `npm test` ([ADR-0010](docs/ADR/0010-mock-ai-sdk-in-tests.md)) — verified by global mock.
- No new dependencies added beyond `CLAUDE.md` §"Tech Stack" without an ADR.
- No `console.log` in `src/agents/`, `src/orchestrator/`, `reporting/`.

---

## Open Questions / Future Work

Deferred:

- Concurrency tuning when running specialists against very large repos (file-content sampling caps).
- Caching of LLM responses keyed on file hashes for re-runs.
- Multi-language repo heuristics beyond what the fixture covers.
- Alternate output formats (HTML, JSON) — out of scope for v1 but the renderer is structured to allow it.
- Stable identifiers for Findings (currently joined by `title`).
