# Orchestration Flow

## Overview

The workflow is controlled by `src/orchestrator/workflow.ts`. It runs agents in a fixed sequence, with specialist agents executing in parallel. All state is passed through a single `WorkflowState` object.

---

## Sequence

```
analyze <repoPath>
│
│  [Step 1 – Discovery]
├── runDiscoveryAgent(state)
│     Scans filesystem, builds RepositoryInventory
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
└── runReportingAgent(state)
      Generates Markdown report and writes to disk
      Writes → state.report
```

---

## Workflow Implementation Sketch

```typescript
// src/orchestrator/workflow.ts

export async function runWorkflow(
  repoPath: string,
  outputDir: string,
  client: Anthropic
): Promise<WorkflowState> {
  const state = createInitialState(repoPath, outputDir)

  await withSpinner('Discovering repository...', () =>
    runDiscoveryAgent(state, client)
  )

  await withSpinner('Running specialist analysis...', () =>
    Promise.all([
      runArchitectureAgent(state, client),
      runSecurityAgent(state, client),
      runCodeQualityAgent(state, client),
      runTestingAgent(state, client),
      runOperationsAgent(state, client),
      runDocumentationAgent(state, client),
    ])
  )

  await withSpinner('Consolidating risks...', () =>
    runConsolidationAgent(state, client)
  )

  await withSpinner('Planning stabilisation...', () =>
    runStabilisationAgent(state, client)
  )

  await withSpinner('Generating enablement recommendations...', () =>
    runEnablementAgent(state, client)
  )

  await withSpinner('Writing report...', () =>
    runReportingAgent(state, client)
  )

  return state
}
```

---

## State Initialisation

```typescript
// src/orchestrator/state.ts

export function createInitialState(
  repoPath: string,
  outputDir: string
): WorkflowState {
  return {
    repoPath,
    outputDir,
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
  }
}
```

---

## Error Handling

- Each agent call is wrapped in try/catch
- On agent failure: log the error, leave the relevant state field empty, continue the workflow
- The report agent handles partial state gracefully — missing sections are noted in the report
- The CLI exits with code 1 if discovery fails (nothing else can proceed without inventory)

---

## Context Management

To avoid exceeding context limits when passing file contents to agents:

- **Directory tree:** truncated to 500 lines if larger
- **Source files:** a sample of the most relevant files, not all files
- **Config files:** full content (usually small)
- **Test files:** a representative sample
- File selection logic lives in `src/tools/fileReader.ts`
