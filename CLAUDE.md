# CLAUDE.md

## Project Overview

### What it does

This is a multi-agent CLI tool that analyses a locally cloned codebase and produces a structured assessment report. The report covers technical quality, security posture, operational readiness, risk prioritisation, stabilisation recommendations, and AI enablement readiness.

### The problem it solves

When consultants take over, audit, or quality-assure an existing software project, the first weeks are spent manually reading code, guessing at risk areas, and building a mental model of the codebase. This is slow, inconsistent, and heavily dependent on individual expertise. This tool automates that initial assessment by orchestrating multiple specialised AI agents — each focused on one concern (security, architecture, testing, etc.) — and consolidating their findings into a single actionable report. The result is a consistent, repeatable baseline that a consultant can produce in minutes instead of days.

---

## Tech Stack

| Purpose | Library |
|---|---|
| LLM | `ai` (Vercel AI SDK) + `@ai-sdk/gateway` (Vercel AI Gateway provider) |
| CLI | `yargs` |
| Validation | `zod` |
| Filesystem | `fs/promises` + `glob` |
| UX | `chalk` + `ora` |
| Config | `dotenv` |
| Testing | `vitest` + `@vitest/coverage-v8` |
| Dev runtime | `tsx` |

### Why these choices

- **`ai` + `@ai-sdk/gateway`** — Vercel AI SDK provides `generateObject()` which validates LLM responses against Zod schemas automatically, with built-in retry on invalid output. The AI Gateway provider routes requests through Vercel's hosted proxy, which adds cost tracking per agent (via tags), automatic fallbacks between providers (e.g. Claude → GPT-4o if Anthropic is down), budget enforcement, and a single API key (`AI_GATEWAY_API_KEY`) instead of one per provider. The gateway also enables model switching by changing a string (`'anthropic/claude-sonnet-4-20250514'` → `'openai/gpt-4o'`) without code changes.
- **`yargs`** — Mature, well-typed CLI framework. Provides positional args, options, help text, and validation out of the box. Combined with the `cmd<T,U>()` wrapper, it gives full type safety from builder to handler.
- **`zod`** — Runtime validation with automatic TypeScript type inference. Critical because every agent parses JSON from an LLM — Zod schemas are the single source of truth for both validation and static types. Also used directly by `generateObject()` for structured output validation.
- **`fs/promises` + `glob`** — Standard Node.js file I/O. No need for higher-level abstractions — the tool reads files and matches patterns, nothing more.
- **`chalk` + `ora`** — Terminal UX. `ora` provides spinners for long-running agent steps; `chalk` provides colour-coded output (red for errors, green for success, dim for info).
- **`dotenv`** — Loads `AI_GATEWAY_API_KEY` from `.env`. Simple, no config framework needed for a single secret.
- **`vitest`** — Fast, ESM-native test runner with built-in coverage via `@vitest/coverage-v8`. Aligns with the TypeScript-first approach.
- **`tsx`** — Runs TypeScript directly during development without a build step. Zero-config, fast feedback loop.

---

## Architecture Principles

- **Shared state, no direct agent communication** — All agents read from and write to a single `WorkflowState` object. No agent calls another agent. The orchestrator controls sequencing and parallelism. This makes the data flow explicit and each agent independently testable.
- **One responsibility per agent** — Each agent has a single assessment concern (security, architecture, testing, etc.). System prompts are scoped to that concern. This keeps prompts focused and results predictable.
- **CLI orchestrates, domain logic lives in services** — Command handlers parse arguments and format output. All business logic lives in the orchestrator and agent layer. The CLI is a thin shell that can be replaced without touching domain code.
- **Schemas are the source of truth** — Domain types are defined as Zod schemas, not TypeScript interfaces. Types are inferred with `z.infer<>`. Every LLM response is validated at the boundary before it enters the system.
- **Agents read files directly** — Agents use `fs/promises` and `glob` directly to read files from the target repository. No abstraction layer — the standard library is the abstraction. Testing uses fixture files in `tests/fixtures/`.
- **Fail gracefully, not silently** — Discovery failure is fatal (the pipeline cannot proceed without an inventory). Any other agent failure is logged as a typed `NamedError` and the workflow continues with partial results. The reporting agent handles incomplete state explicitly.
- **No global mutable state** — `WorkflowState` is created per run and passed explicitly. No singletons, no module-level variables, no shared caches between runs.
- **Derive, never hardcode** — File paths are always derived from `state.repoPath`. Prompt templates are parameterised. Nothing in the codebase assumes a specific repository structure.

---

## Project Structure

```
src/
  cli/
    index.ts              # Entry point, yargs setup
    cmd.ts                # Typsäker command wrapper
    errors.ts             # NamedError factory + FormatError
    commands/
      analyze.ts          # "analyze <path>" command

  orchestrator/
    workflow.ts           # Controls sequencing and parallelism
    state.ts              # Shared WorkflowState type and factory
    schemas.ts            # Zod schemas for all domain types (Finding, Risk, etc.)

  agents/
    discovery.ts          # Repository Discovery Agent
    architecture.ts       # Architecture Assessment Agent
    security.ts           # Security Assessment Agent
    codeQuality.ts        # Code Quality Assessment Agent
    testing.ts            # Testing & QA Assessment Agent
    operations.ts         # Operational Readiness Agent
    documentation.ts      # Documentation & Knowledge Risk Agent
    consolidation.ts      # Risk Consolidation Agent
    stabilisation.ts      # Stabilisation Planning Agent
    enablement.ts         # AI Enablement Agent
    reporting.ts          # Reporting Agent

  config/
    prompts.ts            # All system prompts, one export per agent
    models.ts             # Model configuration and gateway setup

reporting/
  markdown.ts             # Renders final WorkflowState to Markdown
  templates/              # Optional Markdown templates

tests/
  unit/                   # Unit tests for tools and state logic
  integration/            # Full workflow runs against fixture repo
  fixtures/
    sample-repo/          # Minimal fake repo for deterministic testing
```

---

## Workflow State

All agents read from and write to a single shared `WorkflowState` object. No agent calls another agent directly — they only mutate state.

```typescript
interface WorkflowState {
  repoPath: string

  // Set by Discovery Agent
  inventory: RepositoryInventory | null

  // Set by Specialist Agents
  architectureFindings: Finding[]
  securityFindings: Finding[]
  codeQualityFindings: Finding[]
  testingFindings: Finding[]
  operationsFindings: Finding[]
  documentationFindings: Finding[]

  // Set by Consolidation Agent
  risks: Risk[]

  // Set by Stabilisation Agent
  stabilisationPlan: StabilisationPlan | null

  // Set by Enablement Agent
  enablementRecommendations: EnablementRecommendation[]

  // Set by Reporting Agent
  report: FinalReport | null
}
```

Key types are defined as Zod schemas in `src/orchestrator/schemas.ts`. TypeScript types are inferred via `z.infer<>` — the schemas are the single source of truth and used both for LLM response validation and static typing.

```typescript
// src/orchestrator/schemas.ts
import { z } from 'zod'

export const Severity = z.enum(['critical', 'high', 'medium', 'low', 'info'])
export const Confidence = z.enum(['high', 'medium', 'low'])
export const Effort = z.enum(['low', 'medium', 'high'])
export const Priority = z.enum(['high', 'medium', 'low'])

export const RepositoryInventorySchema = z.object({
  detectedLanguages: z.array(z.string()),
  detectedFrameworks: z.array(z.string()),
  solutionFiles: z.array(z.string()),
  projectFiles: z.array(z.string()),
  testFiles: z.array(z.string()),
  configFiles: z.array(z.string()),
  pipelineFiles: z.array(z.string()),
  dockerFiles: z.array(z.string()),
  documentationFiles: z.array(z.string()),
  directoryTree: z.string(),
})

export const FindingSchema = z.object({
  sourceAgent: z.string(),
  category: z.string(),
  title: z.string(),
  description: z.string(),
  severity: Severity,
  confidence: Confidence,
  filePath: z.string().optional(),
  evidence: z.string().optional(),
})

export const RiskSchema = z.object({
  title: z.string(),
  description: z.string(),
  severity: Severity.exclude(['info']),
  impactArea: z.string(),
  recommendation: z.string(),
  relatedFindings: z.array(z.string()),
})

export const StabilisationActionSchema = z.object({
  title: z.string(),
  description: z.string(),
  priority: z.number(),
  effortEstimate: Effort,
  relatedRisks: z.array(z.string()),
})

export const StabilisationPlanSchema = z.object({
  blockers: z.array(StabilisationActionSchema),
  quickWins: z.array(StabilisationActionSchema),
  longTerm: z.array(StabilisationActionSchema),
  thirtyDayPlan: z.string(),
  sixtyDayPlan: z.string(),
  ninetyDayPlan: z.string(),
})

export const EnablementRecommendationSchema = z.object({
  title: z.string(),
  description: z.string(),
  category: z.string(),
  priority: Priority,
  rationale: z.string(),
})

export const FinalReportSchema = z.object({
  executiveSummary: z.string(),
  technicalSummary: z.string(),
  markdownPath: z.string(),
  generatedAt: z.string(),
})

// Inferred types — use these throughout the codebase
export type RepositoryInventory = z.infer<typeof RepositoryInventorySchema>
export type Finding = z.infer<typeof FindingSchema>
export type Risk = z.infer<typeof RiskSchema>
export type StabilisationPlan = z.infer<typeof StabilisationPlanSchema>
export type StabilisationAction = z.infer<typeof StabilisationActionSchema>
export type EnablementRecommendation = z.infer<typeof EnablementRecommendationSchema>
export type FinalReport = z.infer<typeof FinalReportSchema>
```

---

## Agent Pattern

Every agent follows the same structure:

```typescript
// agents/example.ts
import { generateObject } from 'ai'
import { gateway } from '@ai-sdk/gateway'
import { z } from 'zod'
import { WorkflowState } from '../orchestrator/state'
import { FindingSchema } from '../orchestrator/schemas'
import { getModel } from '../config/models'

export async function runExampleAgent(
  state: WorkflowState
): Promise<void> {
  // 1. Extract relevant context from state
  // 2. Build prompt with that context
  // 3. Call LLM via generateObject — validates against schema automatically
  const { object: findings } = await generateObject({
    model: getModel(),
    schema: z.object({ findings: z.array(FindingSchema) }),
    system: EXAMPLE_SYSTEM_PROMPT,
    prompt: buildPrompt(state),
  })
  // 4. Write validated results back to state
  state.exampleFindings = findings.findings
}
```

```typescript
// src/config/models.ts
import { gateway } from '@ai-sdk/gateway'

const DEFAULT_MODEL = 'anthropic/claude-sonnet-4-20250514'

export function getModel(modelId?: string) {
  return gateway(modelId ?? DEFAULT_MODEL)
}
```

- Agents never call other agents
- Agents read files directly using `fs/promises` and `glob` — no I/O abstraction layer
- System prompts live in `src/config/prompts.ts`, not inline in agents
- All LLM responses use `generateObject()` with a Zod schema — validation and retry on malformed output is handled by the AI SDK
- Agents receive no `client` parameter — model configuration is centralised in `src/config/models.ts`
- If `generateObject()` fails after retries, the agent should throw a `NamedError` (see Error Handling below)

---

## Orchestration Flow

```
analyze <path>
  │
  ├── Discovery Agent              (sequential)
  │
  ├── Specialist Agents            (parallel via Promise.all)
  │     ├── Architecture
  │     ├── Security
  │     ├── Code Quality
  │     ├── Testing & QA
  │     ├── Operational Readiness
  │     └── Documentation & Knowledge Risk
  │
  ├── Risk Consolidation Agent     (sequential)
  │
  ├── Stabilisation Agent          (sequential)
  │
  ├── Enablement Agent             (sequential)
  │
  └── Reporting Agent              (sequential)
```

---

## CLI Pattern

### Typsäker command wrapper

All yargs commands are wrapped with `cmd<T, U>()` for full type inference between builder and handler:

```typescript
// src/cli/cmd.ts
import type { CommandModule } from 'yargs'

type WithDoubleDash<T> = T & { '--'?: string[] }

export function cmd<T, U>(input: CommandModule<T, WithDoubleDash<U>>) {
  return input
}
```

```typescript
// src/cli/commands/analyze.ts
import { cmd } from '../cmd'
import { runWorkflow } from '../../orchestrator/workflow'

export default cmd({
  command: 'analyze <path>',
  describe: 'Analyse a codebase and generate assessment report',
  builder: (yargs) =>
    yargs
      .positional('path', { type: 'string', demandOption: true })
      .option('output', { type: 'string', default: './reports' })
      .option('verbose', { type: 'boolean', default: false }),
  handler: async (args) => {
    // CLI handler only orchestrates — no business logic here
    // 1. Parse and validate args
    // 2. Call workflow service
    // 3. Format output
    await runWorkflow(args.path, { output: args.output, verbose: args.verbose })
  },
})
```

### Strict separation

CLI handlers never contain business logic. They parse arguments, call a service function, and format output. All domain logic lives in `src/orchestrator/` and `src/agents/`.

---

## Error Handling

### NamedError factory

Domain errors are created via a factory that produces typed error objects with structured data:

```typescript
// src/cli/errors.ts
import { z } from 'zod'

export function NamedError<T extends string, S extends z.ZodType>(
  name: T,
  schema: S
) {
  return class extends Error {
    readonly name = name
    readonly data: z.infer<S>

    constructor(message: string, data: z.infer<S>) {
      super(message)
      this.data = schema.parse(data)
    }
  }
}

// Domain errors
export const DiscoveryFailedError = NamedError(
  'DiscoveryFailed',
  z.object({ repoPath: z.string(), reason: z.string() })
)

export const AgentFailedError = NamedError(
  'AgentFailed',
  z.object({ agentName: z.string(), reason: z.string() })
)

export const LLMValidationError = NamedError(
  'LLMValidationError',
  z.object({ agentName: z.string(), zodErrors: z.array(z.string()) })
)
```

### FormatError

The CLI layer maps domain errors to user-friendly messages. This keeps error semantics in the domain and presentation in the CLI:

```typescript
export function formatError(error: unknown): string {
  if (error instanceof DiscoveryFailedError) {
    return `Discovery failed for ${error.data.repoPath}: ${error.data.reason}\nThis is fatal — cannot continue without repository inventory.`
  }
  if (error instanceof AgentFailedError) {
    return `Agent "${error.data.agentName}" failed: ${error.data.reason}\nAnalysis will continue with partial results.`
  }
  if (error instanceof LLMValidationError) {
    return `LLM response from "${error.data.agentName}" failed validation:\n${error.data.zodErrors.join('\n')}`
  }
  return `Unexpected error: ${error instanceof Error ? error.message : String(error)}`
}
```

### Error strategy

- **Discovery failure** → fatal, exit with code 1
- **Specialist agent failure** → log warning, continue with partial state
- **Zod validation failure** → wrap in `LLMValidationError`, treat as agent failure

---

## CLI Usage

```bash
# Run analysis
npx codeaudit analyze ./path/to/repo

# With options
npx codeaudit analyze ./path/to/repo --output ./reports --verbose
```

---

## Commands

```bash
# Install dependencies
npm install

# Run in development
npx tsx src/cli/index.ts analyze ./path/to/repo

# Build
npm run build

# Run tests
npm test

# Run tests with coverage
npm run coverage
```

---

## Coding Conventions

### General
- Use `async/await` throughout — no raw Promise chains
- All agent functions are pure side-effectful functions on `WorkflowState`
- Prefer explicit TypeScript types over inference for function signatures
- Never hardcode file paths — always derive from `state.repoPath`
- Keep system prompts focused — one responsibility per agent

### Validation
- All domain types are defined as Zod schemas in `src/orchestrator/schemas.ts` — TypeScript types are inferred via `z.infer<>`
- All LLM calls use `generateObject()` with the corresponding Zod schema — the AI SDK handles JSON parsing, validation, and retry automatically
- Never call the LLM with `generateText()` when structured data is expected — always use `generateObject()`

### CLI
- CLI handlers orchestrate only — no business logic in command handlers
- All yargs commands use the `cmd<T, U>()` wrapper for type safety between builder and handler
- Domain errors use `NamedError` factory; user-facing messages use `formatError()` in the CLI layer

### UX
- Use `ora` for spinners during long-running steps
- Use `chalk` for coloured terminal output (errors red, success green, info dim)

---

## Rules

These are hard constraints. Do not bypass them without explicit approval.

- **Do not create config files beyond `.env.example`.** Configuration is done via environment variables.
- **Never commit directly to main.** Work in feature branches.
- **Do not add or swap dependencies without asking.**
- **Do not inline system prompts in agent files.** All prompts live in `src/config/prompts.ts`.
- **Do not add abstractions for single-use code.** No premature helpers, utilities, or wrapper functions.
- **Do not modify `WorkflowState` outside of agents.** Only agents write to state; the orchestrator and CLI read from it.
