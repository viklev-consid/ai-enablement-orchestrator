# Orchestration Flow

## Overview

The workflow is controlled by `src/orchestrator/workflow.ts`. It runs agents in a fixed sequence, with specialist agents executing in parallel. All state is passed through a single `WorkflowState` object.

Agents are invoked without an LLM client parameter — model configuration is centralised in `src/config/models.ts` and accessed via `getModel()` (see [ADR-0001](docs/ADR/0001-use-vercel-ai-sdk-and-gateway.md)). The output directory is a runtime concern passed alongside the workflow, not part of `WorkflowState` (see [ADR-0012](docs/ADR/0012-output-dir-handled-outside-state.md)).

---

## Sequence

```
analyze <repoPath>
│
│  [Step 1 – Discovery]
├── runDiscoveryAgent(state, options?)
│     Scans filesystem, builds RepositoryInventory
│     Optional LLM summarisation when options.summarise === true
│     Writes → state.inventory
│
│  [Step 2 – Specialist Analysis, parallel]
├── Promise.all([
│     runArchitectureAgent(state),       → state.architectureFindings
│     runSecurityAgent(state),           → state.securityFindings
│     runCodeQualityAgent(state),        → state.codeQualityFindings
│     runTestingAgent(state),            → state.testingFindings
│     runOperationsAgent(state),         → state.operationsFindings
│     runDocumentationAgent(state),      → state.documentationFindings
│   ])
│
│  [Step 3 – Consolidation]
├── runConsolidationAgent(state)
│     Merges all findings into unified risk list
│     Writes → state.risks
│
│  [Step 4 – Stabilisation]
├── runStabilisationAgent(state)
│     Translates risks into prioritised action plan
│     Writes → state.stabilisationPlan
│
│  [Step 5 – Enablement]
├── runEnablementAgent(state)
│     Produces AI enablement recommendations
│     Writes → state.enablementRecommendations
│
│  [Step 6 – Reporting]
└── runReportingAgent(state, outputDir)
      Renders Markdown via reporting/markdown.ts and writes to disk
      Writes → state.report
```

---

## Workflow Implementation Sketch

```typescript
// src/orchestrator/workflow.ts
import { withSpinner } from '../cli/ui'
import { createInitialState, WorkflowState } from './state'
import { runDiscoveryAgent } from '../agents/discovery'
import { runArchitectureAgent } from '../agents/architecture'
import { runSecurityAgent } from '../agents/security'
import { runCodeQualityAgent } from '../agents/codeQuality'
import { runTestingAgent } from '../agents/testing'
import { runOperationsAgent } from '../agents/operations'
import { runDocumentationAgent } from '../agents/documentation'
import { runConsolidationAgent } from '../agents/consolidation'
import { runStabilisationAgent } from '../agents/stabilisation'
import { runEnablementAgent } from '../agents/enablement'
import { runReportingAgent } from '../agents/reporting'

export interface WorkflowOptions {
  outputDir: string
  verbose?: boolean
  summarise?: boolean
}

export async function runWorkflow(
  repoPath: string,
  options: WorkflowOptions
): Promise<WorkflowState> {
  const state = createInitialState(repoPath)

  // Discovery is fatal on failure (see ADR-0009)
  await withSpinner('Discovering repository...', () =>
    runDiscoveryAgent(state, { summarise: options.summarise })
  )

  // Specialist agents run in parallel; failures are captured per agent
  await withSpinner('Running specialist analysis...', () =>
    Promise.all([
      safeAgent(state, 'architecture',   runArchitectureAgent),
      safeAgent(state, 'security',       runSecurityAgent),
      safeAgent(state, 'codeQuality',    runCodeQualityAgent),
      safeAgent(state, 'testing',        runTestingAgent),
      safeAgent(state, 'operations',     runOperationsAgent),
      safeAgent(state, 'documentation',  runDocumentationAgent),
    ])
  )

  await withSpinner('Consolidating risks...', () =>
    safeAgent(state, 'consolidation', runConsolidationAgent)
  )

  await withSpinner('Planning stabilisation...', () =>
    safeAgent(state, 'stabilisation', runStabilisationAgent)
  )

  await withSpinner('Generating enablement recommendations...', () =>
    safeAgent(state, 'enablement', runEnablementAgent)
  )

  // Reporting always runs — even on a fully degraded state
  await withSpinner('Writing report...', () =>
    runReportingAgent(state, options.outputDir)
  )

  return state
}

async function safeAgent(
  state: WorkflowState,
  name: string,
  fn: (state: WorkflowState) => Promise<void>
): Promise<void> {
  try {
    await fn(state)
  } catch (err) {
    state.agentErrors[name] = err instanceof Error ? err.message : String(err)
  }
}
```

Notes:
- `runDiscoveryAgent` lets its error propagate; the CLI maps it to `DiscoveryFailedError` and exits with code 1.
- All other agents are wrapped in `safeAgent`, which records the failure on `state.agentErrors` and lets the workflow continue (see [ADR-0009](docs/ADR/0009-graceful-degradation.md)).
- LLM calls inside agents use `generateObject()` from the Vercel AI SDK with a Zod schema; the SDK handles JSON parsing, validation and retries (see [ADR-0007](docs/ADR/0007-generateObject-over-generateText.md)).

---

## State Initialisation

```typescript
// src/orchestrator/state.ts
import type {
  RepositoryInventory,
  Finding,
  Risk,
  StabilisationPlan,
  EnablementRecommendation,
  FinalReport,
} from './schemas'

export interface WorkflowState {
  repoPath: string

  inventory: RepositoryInventory | null

  architectureFindings: Finding[]
  securityFindings: Finding[]
  codeQualityFindings: Finding[]
  testingFindings: Finding[]
  operationsFindings: Finding[]
  documentationFindings: Finding[]

  risks: Risk[]
  stabilisationPlan: StabilisationPlan | null
  enablementRecommendations: EnablementRecommendation[]

  report: FinalReport | null

  /** Per-agent failure messages, keyed by agent name. Empty = success. */
  agentErrors: Record<string, string>
}

export function createInitialState(repoPath: string): WorkflowState {
  return {
    repoPath,
    inventory: null,
    architectureFindings: [],
    securityFindings: [],
    codeQualityFindings: [],
    testingFindings: [],
    operationsFindings: [],
    documentationFindings: [],
    risks: [],
    stabilisationPlan: null,
    enablementRecommendations: [],
    report: null,
    agentErrors: {},
  }
}
```

`outputDir` is intentionally absent from `WorkflowState`; it is passed to `runWorkflow` and forwarded to `runReportingAgent`. The Reporting agent records the actual on-disk path in `state.report.markdownPath`.

---

## Error Handling

- The Discovery agent throws on failure → mapped to `DiscoveryFailedError` → CLI exits with code 1.
- Every other agent call is wrapped by `safeAgent`. Failures are recorded in `state.agentErrors[<agentName>]`; the workflow continues.
- Zod validation failures inside an agent should be thrown as `LLMValidationError` and are treated as agent failures by `safeAgent`.
- The Reporting agent handles partial state gracefully — missing or degraded sections are flagged in a "Known limitations of this report" section.

See [ADR-0005](docs/ADR/0005-named-error-factory.md) and [ADR-0009](docs/ADR/0009-graceful-degradation.md).

---

## Context Management

To avoid exceeding context limits when passing file content to agents, agents read files directly with `fs/promises` and `glob` (see [ADR-0004](docs/ADR/0004-agents-read-filesystem-directly.md)) and apply per-agent sampling rules:

- **Directory tree:** truncated to ≤500 lines.
- **Source files:** a small sample of the most relevant files for the agent's concern (e.g. entry points for Architecture, auth/middleware for Security).
- **Config files:** full content (typically small).
- **Test files:** a representative sample.

There is no shared `fileReader` abstraction. Each agent implements only the sampling logic it needs.
