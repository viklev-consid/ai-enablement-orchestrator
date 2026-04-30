# Agent Specifications

Each agent is a TypeScript async function with the signature:

```typescript
async function run<AgentName>Agent(state: WorkflowState): Promise<void>
```

Agents read context from `state`, call the LLM via the Vercel AI SDK's `generateObject()` (see [ADR-0007](docs/ADR/0007-generateObject-over-generateText.md)), and write results back to `state`. They never call other agents.

Conventions (see `CLAUDE.md` and the linked ADRs):

- **No LLM client parameter.** Agents call `getModel()` from `src/config/models.ts` ([ADR-0001](docs/ADR/0001-use-vercel-ai-sdk-and-gateway.md)).
- **System prompts** live in `src/config/prompts.ts`, never inline in agent files.
- **Structured output only.** Every LLM call uses `generateObject({ schema })` with a Zod schema from `src/orchestrator/schemas.ts`.
- **Direct filesystem access.** The Discovery agent (and any future agent that needs files) uses `fs/promises` and `glob` directly — no `tools/` abstraction layer ([ADR-0004](docs/ADR/0004-agents-read-filesystem-directly.md)).
- **Failure handling.** Agents throw `LLMValidationError` or `AgentFailedError` on failure (see [ADR-0005](docs/ADR/0005-named-error-factory.md)); the workflow's `safeAgent` wrapper records the failure and continues ([ADR-0009](docs/ADR/0009-graceful-degradation.md)). Discovery is the sole exception — its failure aborts the run.

### Standard agent skeleton

```typescript
// src/agents/example.ts
import { generateObject } from 'ai'
import { z } from 'zod'
import { WorkflowState } from '../orchestrator/state'
import { FindingSchema } from '../orchestrator/schemas'
import { getModel } from '../config/models'
import { EXAMPLE_SYSTEM_PROMPT, buildExamplePrompt } from '../config/prompts'

export async function runExampleAgent(state: WorkflowState): Promise<void> {
  const { object } = await generateObject({
    model: getModel(),
    schema: z.object({ findings: z.array(FindingSchema) }),
    system: EXAMPLE_SYSTEM_PROMPT,
    prompt: buildExamplePrompt(state),
  })
  state.exampleFindings = object.findings
}
```

---

## 1. Repository Discovery Agent

**File:** `src/agents/discovery.ts`

**Responsibility:**
Scan the repository and build a structured inventory of what exists. The Discovery agent is the only agent that always reads the filesystem directly. It is deterministic by default and may be augmented with optional LLM summarisation (see [ADR-0008](docs/ADR/0008-discovery-deterministic-with-optional-llm.md)).

**Input from state:**
- `state.repoPath`

**Implementation:**
- Uses `fs/promises` and `glob` directly to enumerate solution/project/test/config/pipeline/docker/documentation files.
- Detects languages and frameworks from manifest files (e.g. `package.json`, `tsconfig.json`).
- Builds a directory tree string, truncated to ≤500 lines.
- When `options.summarise === true`, makes a single `generateText()` call to add a short narrative summary to the inventory.

**Output to state:**
- `state.inventory` — full `RepositoryInventory` object

**Failure mode:**
- Fatal. Throws `DiscoveryFailedError`; the workflow does not continue.

---

## 2. Architecture Assessment Agent

**File:** `src/agents/architecture.ts`

**Responsibility:**
Analyse the structural organisation of the codebase. Identify layering, module boundaries, separation of concerns, and signs of inconsistent or ad-hoc structure.

**Input from state:**
- `state.inventory.directoryTree`
- `state.inventory.projectFiles`
- A small sample of source files (entry points, key modules), read by the agent on demand.

**LLM call:**
- `generateObject({ schema: z.object({ findings: z.array(FindingSchema) }) })`

**Output to state:**
- `state.architectureFindings` — array of `Finding`

**Prompt focus:**
- Layer separation and module cohesion
- Coupling and dependency direction
- Signs of "vibe-coded" or inconsistent structure
- Scalability and maintainability signals

---

## 3. Security Assessment Agent

**File:** `src/agents/security.ts`

**Responsibility:**
Identify security risks in code and configuration. Flag potential secrets, insecure patterns, and misconfigured dependencies.

**Input from state:**
- `state.inventory.configFiles` (read by the agent)
- A sample of source files (auth, API, middleware), read by the agent on demand
- `state.inventory.projectFiles` (for dependency info)

**LLM call:**
- `generateObject({ schema: z.object({ findings: z.array(FindingSchema) }) })`

**Output to state:**
- `state.securityFindings` — array of `Finding`

**Prompt focus:**
- Hardcoded secrets or credentials
- Insecure default configurations
- Dependency vulnerability signals
- Authentication and authorisation patterns
- Input validation and injection risks

---

## 4. Code Quality Assessment Agent

**File:** `src/agents/codeQuality.ts`

**Responsibility:**
Assess general code health — naming consistency, duplication, complexity, and maintainability signals.

**Input from state:**
- A representative sample of source files (read by the agent)
- `state.inventory.directoryTree`

**LLM call:**
- `generateObject({ schema: z.object({ findings: z.array(FindingSchema) }) })`

**Output to state:**
- `state.codeQualityFindings` — array of `Finding`

**Prompt focus:**
- Naming consistency across the codebase
- Large files or functions
- Code duplication signals
- Hardcoded values
- Unclear or implicit dependencies

---

## 5. Testing & QA Assessment Agent

**File:** `src/agents/testing.ts`

**Responsibility:**
Evaluate the test strategy and test maturity of the project.

**Input from state:**
- `state.inventory.testFiles` (read by the agent)
- `state.inventory.pipelineFiles` (read by the agent)
- `state.inventory.projectFiles`

**LLM call:**
- `generateObject({ schema: z.object({ findings: z.array(FindingSchema) }) })`

**Output to state:**
- `state.testingFindings` — array of `Finding`

**Prompt focus:**
- Presence and coverage of unit, integration, and e2e tests
- Test file structure and quality
- Quality gates in CI/CD pipelines
- Testability of the codebase (tight coupling, DI usage etc.)

---

## 6. Operational Readiness Agent

**File:** `src/agents/operations.ts`

**Responsibility:**
Assess how ready the application is for reliable deployment and operation.

**Input from state:**
- `state.inventory.pipelineFiles` (read by the agent)
- `state.inventory.dockerFiles` (read by the agent)
- `state.inventory.configFiles` (read by the agent)

**LLM call:**
- `generateObject({ schema: z.object({ findings: z.array(FindingSchema) }) })`

**Output to state:**
- `state.operationsFindings` — array of `Finding`

**Prompt focus:**
- CI/CD pipeline maturity
- Environment configuration management
- Logging and observability signals
- Container and deployment hygiene
- Secret management approach

---

## 7. Documentation & Knowledge Risk Agent

**File:** `src/agents/documentation.ts`

**Responsibility:**
Evaluate how understandable and transferable the codebase is to a new team.

**Input from state:**
- `state.inventory.documentationFiles` (read by the agent)
- `state.inventory.directoryTree`
- README content (read by the agent)

**LLM call:**
- `generateObject({ schema: z.object({ findings: z.array(FindingSchema) }) })`

**Output to state:**
- `state.documentationFindings` — array of `Finding`

**Prompt focus:**
- README quality and completeness
- Presence of ADRs, runbooks, or architectural docs
- Inline code documentation
- Knowledge concentration risk (bus factor)
- Onboarding difficulty signals

---

## 8. Risk Consolidation Agent

**File:** `src/agents/consolidation.ts`

**Responsibility:**
Merge all specialist findings into a unified, deduplicated risk list with severity and impact assessments.

**Input from state:**
- All `*Findings` arrays from specialist agents

**LLM call:**
- `generateObject({ schema: z.object({ risks: z.array(RiskSchema) }) })`

**Output to state:**
- `state.risks` — array of `Risk`

**Prompt focus:**
- Group related findings across agents
- Assign severity and impact area
- Deduplicate overlapping observations
- Produce a coherent overall risk picture
- Prioritise by business impact, not just technical severity

---

## 9. Stabilisation Planning Agent

**File:** `src/agents/stabilisation.ts`

**Responsibility:**
Translate the risk list into a concrete, prioritised action plan for stabilising the codebase before or during a team takeover.

**Input from state:**
- `state.risks`

**LLM call:**
- `generateObject({ schema: StabilisationPlanSchema })`

**Output to state:**
- `state.stabilisationPlan`

**Prompt focus:**
- Identify blockers (must fix before takeover)
- Identify quick wins (high impact, low effort)
- Identify long-term improvements
- Produce a 30/60/90-day roadmap

---

## 10. AI Enablement Agent

**File:** `src/agents/enablement.ts`

**Responsibility:**
Recommend how the codebase and ways of working should evolve to support effective, controlled AI-assisted development.

**Input from state:**
- `state.inventory`
- `state.risks`
- `state.stabilisationPlan`

**LLM call:**
- `generateObject({ schema: z.object({ recommendations: z.array(EnablementRecommendationSchema) }) })`

**Output to state:**
- `state.enablementRecommendations`

**Prompt focus:**
- Code structure that supports AI-assisted development (clear modules, good naming, low coupling)
- Recommended guardrails and conventions
- Testing and review patterns for AI-generated code
- Tooling and workflow recommendations
- "Agent readiness" assessment

---

## 11. Reporting Agent

**File:** `src/agents/reporting.ts`

**Signature:**
```typescript
async function runReportingAgent(state: WorkflowState, outputDir: string): Promise<void>
```

**Responsibility:**
Render the final report in Markdown and write it to disk. Markdown is the only output format in v1 (see [ADR-0011](docs/ADR/0011-markdown-only-report-output.md)).

**Implementation:**
- Calls the pure renderer `renderReport(state)` from `reporting/markdown.ts`.
- Optionally calls `generateObject()` to produce concise executive and technical summaries from the consolidated state. If this LLM call fails, the agent falls back to a deterministic summary derived from `state` so the report is always written.
- Writes `<outputDir>/report.md`.

**Input from state:**
- All of `WorkflowState`, including `state.agentErrors`.

**Output to state:**
- `state.report` — `FinalReport` with `markdownPath`, `generatedAt`, and the executive/technical summaries.

**Output to disk:**
- `<outputDir>/report.md`

**Report sections:**
1. Executive Summary
2. Repository Overview
3. Assessment Scorecard (per dimension)
4. Risk Register
5. Stabilisation Plan
6. AI Enablement Recommendations
7. Technical Appendix (raw findings)

When agents have failed (`state.agentErrors` is non-empty), the renderer adds a "Known limitations of this report" notice listing the affected sections.
