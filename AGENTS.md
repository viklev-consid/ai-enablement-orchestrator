# Agent Specifications

Each agent is a TypeScript async function with the signature:

```typescript
async function run<AgentName>Agent(state: WorkflowState, client: Anthropic): Promise<void>
```

Agents read context from `state`, call the Claude API, and write results back to `state`. They never call other agents or read files directly.

---

## 1. Repository Discovery Agent

**File:** `src/agents/discovery.ts`

**Responsibility:**
Scan the repository and build a structured inventory of what exists. This is the only agent that uses filesystem tools directly — all other agents receive pre-extracted content via state.

**Input from state:**
- `state.repoPath`

**Tools used:**
- `glob.ts` — discover files by pattern
- `projectParser.ts` — parse package.json, tsconfig.json etc.
- `fileReader.ts` — read README and key config files

**Output to state:**
- `state.inventory` — full `RepositoryInventory` object

**Notes:**
- Runs deterministically — minimal or no LLM involvement
- Should complete quickly; provides the foundation for all other agents
- Directory tree should be truncated if very large (>500 lines)

---

## 2. Architecture Assessment Agent

**File:** `src/agents/architecture.ts`

**Responsibility:**
Analyse the structural organisation of the codebase. Identify layering, module boundaries, separation of concerns, and signs of inconsistent or ad-hoc structure.

**Input from state:**
- `state.inventory.directoryTree`
- `state.inventory.projectFiles`
- Selected source files (entry points, key modules)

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
- `state.inventory.configFiles` (read and injected)
- Selected source files (auth, API, middleware)
- `state.inventory.projectFiles` (for dependency info)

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
- Selected source files (a representative sample)
- `state.inventory.directoryTree`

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
- `state.inventory.testFiles` (read and injected)
- `state.inventory.pipelineFiles` (read and injected)
- `state.inventory.projectFiles`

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
- `state.inventory.pipelineFiles` (read and injected)
- `state.inventory.dockerFiles` (read and injected)
- `state.inventory.configFiles` (read and injected)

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
- `state.inventory.documentationFiles` (read and injected)
- `state.inventory.directoryTree`
- README content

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

**Responsibility:**
Generate the final report in Markdown format for both technical and business audiences.

**Input from state:**
- All of `WorkflowState`

**Output to state:**
- `state.report`

**Output to disk:**
- `<output-dir>/report.md`

**Report sections:**
1. Executive Summary
2. Repository Overview
3. Assessment Scorecard (per dimension)
4. Risk Register
5. Stabilisation Plan
6. AI Enablement Recommendations
7. Technical Appendix (raw findings)
