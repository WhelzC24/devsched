# Serena-Only Repository Knowledge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (\`- [ ]\`) syntax for tracking.

**Goal:** Replace DevSched's active Graphify workflow and generated repository graph with Serena language-server retrieval and curated Serena memories.

**Architecture:** Serena becomes the sole active repository-understanding tool. Its language servers provide live symbol and reference retrieval, while small source-backed memories retain durable project conventions across sessions. Graphify's generated outputs, hook, local skill, and active documentation references are removed; historical plans and specifications remain unchanged as records of past work.

**Tech Stack:** Serena 1.7.0, TypeScript language server, HTML/CSS/SCSS/JSON/YAML/Markdown/Bash/PowerShell/Python language servers, Codex MCP, Vite React TypeScript, Supabase, Vitest.

**Spec:** User request in this conversation: use Serena completely without Graphify, while migrating the useful repository knowledge carefully.

## Global Constraints

- Do not copy generated Graphify graph JSON, caches, reports, labels, or HTML into Serena memories.
- Derive every Serena memory from current source documents and code; do not record credentials, tokens, or temporary QA data.
- Keep historical mentions of Graphify in dated plans and specifications as an audit trail; remove only active workflow references.
- Preserve unrelated working-tree changes, including portal QA work and Supabase migrations.
- Do not commit, push, publish, or deploy unless the user explicitly authorizes it.
- Do not retain an enabled language server that prevents Serena project activation.
- The original local-only scope avoided Graphify's broad uninstaller. The user later confirmed no other project uses it and explicitly authorized global removal, so remove its platform integrations, generated output, and `uv` tool package as part of Task 4.

## Review Focus

- \`powershell\` is configured while \`pwsh\` is unavailable: Serena fails its entire language-server manager. Task 1 installs and verifies PowerShell 7 before the health gate.
- Generated Graphify summaries may be stale or inferred: Task 2 creates memories only from current source documents and verifies their content.
- A Graphify pre-tool hook may remain after output deletion: Task 3 removes the hook configuration and proves no active instruction or hook refers to Graphify.
- Historical plans may still mention Graphify: Task 3 preserves them rather than rewriting historical evidence.
- Serena memories may accidentally include secrets or temporary test data: Task 2 searches each created memory for sensitive patterns and QA labels.

---

## File Structure

### Serena configuration and durable knowledge

- Modify: \`.serena/project.yml\`: retain \`project_name: "devsched"\` and configure only language servers that can start successfully.
- Create: \`.serena/memories/architecture/system-map.md\`: architecture and major module boundaries from the current source and README.
- Create: \`.serena/memories/domain/task-authority.md\`: task-scope, membership, and role-boundary rules from \`docs/superpowers/specs/2026-09-20-project-task-authority-design.md\`.
- Create: \`.serena/memories/workflow/verification-and-deployment.md\`: validation, Supabase, Helium, and Hostinger workflow rules from \`AGENTS.md\`, \`README.md\`, and \`.github/workflows/deploy.yml\`.
- Retain and refine: \`.serena/memories/project/overview.md\`: compact entry point for the other memories.

### Removal of active Graphify integration

- Modify: \`AGENTS.md\`: replace the active Graphify section with Serena retrieval, memory, and verification guidance.
- Modify: \`README.md\`: replace Graphify tooling references and the \`graphify update .\` command with Serena setup and retrieval guidance.
- Delete: \`.codex/hooks.json\`: it contains only the Graphify pre-tool hook.
- Delete: \`.codex/skills/graphify/\`: project-local Graphify skill and references.
- Delete: \`graphify-out/\`: 360 tracked generated graph files, 35 dated backups, caches, reports, JSON, and HTML output.

### Planning record

- Create: \`docs/superpowers/plans/2026-09-23-serena-only-repository-knowledge.md\`: this migration plan.

## Tasks

### Task 1: Make Serena's configured language servers healthy

**Files:**
- Modify: \`.serena/project.yml\`
- Verify: Serena CLI project health check and index

**Consumes:** DevSched source extensions and the existing \`.serena/project.yml\`.

**Produces:** A Serena project whose configured language servers all start, with a current symbol index.

- [ ] **Step 1: Install the missing PowerShell runtime required by Serena's PowerShell language server**

Run in an elevated or user-authorized terminal:

\`\`\`powershell
winget install --id Microsoft.PowerShell --exact --source winget --accept-source-agreements --accept-package-agreements
\`\`\`

- [ ] **Step 2: Start a fresh terminal and prove \`pwsh\` is available**

\`\`\`powershell
pwsh -NoLogo -NoProfile -Command '$PSVersionTable.PSVersion.Major'
\`\`\`

Expected: \`7\` or a newer major version.

- [ ] **Step 3: Configure the project language-server list**

Set \`.serena/project.yml\` to this exact supported list:

\`\`\`yaml
language_servers:
- typescript
- html
- scss
- json
- yaml
- markdown
- bash
- powershell
- python
\`\`\`

- [ ] **Step 4: Run Serena's health check**

\`\`\`powershell
$env:PYTHONIOENCODING = 'utf-8'
serena project health-check .
\`\`\`

Expected: exit code \`0\`; no language-server initialization failure.

- [ ] **Step 5: Pre-index the project and verify symbol retrieval**

\`\`\`powershell
$env:PYTHONIOENCODING = 'utf-8'
serena project index .
\`\`\`

Then use Serena's \`get_symbols_overview\` on \`src/pages/Tasks.tsx\` and \`find_referencing_symbols\` on the retrieved \`Tasks\` symbol. Expected: both tools return project symbols without Graphify.

### Task 2: Build source-backed Serena memories

**Files:**
- Create: \`.serena/memories/architecture/system-map.md\`
- Create: \`.serena/memories/domain/task-authority.md\`
- Create: \`.serena/memories/workflow/verification-and-deployment.md\`
- Modify: \`.serena/memories/project/overview.md\`

**Consumes:** \`README.md\`, \`AGENTS.md\`, \`DESIGN.md\`, \`.github/workflows/deploy.yml\`, the task-authority design specification, and Serena's onboarded memory conventions.

**Produces:** A small linked memory set that replaces durable project orientation formerly inferred from Graphify artifacts.

- [ ] **Step 1: Run Serena onboarding before adding the permanent memory set**

Call \`mcp__serena__onboarding\` once, then read the generated \`memory_maintenance\` memory. Expected: Serena records its memory naming and maintenance conventions.

- [ ] **Step 2: Write \`architecture/system-map\` from current project sources**

Record the React/Vite/Supabase architecture, source roots, feature boundaries, shared components and hooks, and the distinction between application code and agent configuration. Reference \`mem:project/overview\` where useful. Do not describe Graphify output or copy graph node lists.

- [ ] **Step 3: Write \`domain/task-authority\` from the task-authority specification**

Record personal-task versus course-project scope, student-only project membership, group-leader assignment authority, instructor oversight limits, announcements, comments, activity, and realtime notification rules. Reference \`mem:architecture/system-map\`.

- [ ] **Step 4: Write \`workflow/verification-and-deployment\` from active workflow files**

Record \`npm test\`, \`npm run gate\`, \`npm run test:db\` for database logic, Chrome DevTools MCP with Helium for visual QA, Supabase MCP for live database changes, and the master-branch Hostinger deployment workflow. Reference \`mem:project/overview\`.

- [ ] **Step 5: Update \`project/overview\` to link to the focused memories**

Keep it short: stack, application purpose, main validation commands, and links to \`mem:architecture/system-map\`, \`mem:domain/task-authority\`, and \`mem:workflow/verification-and-deployment\`.

- [ ] **Step 6: Verify memory content and safety**

Use \`list_memories\` and \`read_memory\` for every expected memory. Then run:

\`\`\`powershell
rg -n -i '(supabase.*(key|password|token)|vite_.*key|qa helium|temporary qa)' .serena/memories
\`\`\`

Expected: no credentials, tokens, passwords, or temporary QA records. Any result must be removed before continuing.

### Task 3: Replace active Graphify instructions and automation with Serena guidance

**Files:**
- Modify: \`AGENTS.md\`
- Modify: \`README.md\`
- Delete: \`.codex/hooks.json\`
- Delete: \`.codex/skills/graphify/\`

**Consumes:** The healthy Serena setup from Task 1 and memory layout from Task 2.

**Produces:** Active project documentation and Codex automation that direct agents to Serena only.

- [ ] **Step 1: Replace the \`## graphify\` section in \`AGENTS.md\` with \`## Serena\`**

The replacement must require agents to activate the DevSched Serena project, call Serena's instructions before using Serena tools, use symbol overviews and reference lookups for code navigation, use Serena memories for durable project knowledge, and run normal application validation after edits. It must not instruct agents to run Graphify or update \`graphify-out/\`.

- [ ] **Step 2: Update active README tooling and verification text**

Replace these Graphify statements:

\`\`\`text
Graphify for codebase graph updates
graphify update .
Graphify remains the codebase graph tool.
\`\`\`

with concise Serena wording that explains semantic repository navigation, project memories, and LSP-backed refactoring. Preserve application, deployment, and verification commands unrelated to Graphify.

- [ ] **Step 3: Remove the Graphify hook and local skill**

\`\`\`powershell
git rm -- .codex/hooks.json
git rm -r -- .codex/skills/graphify
\`\`\`

Expected: only the Graphify pre-tool hook and project-local Graphify skill files are staged for deletion.

- [ ] **Step 4: Prove no active configuration or instruction references Graphify**

\`\`\`powershell
rg -n -i '\bgraphify\b' AGENTS.md README.md .codex
\`\`\`

Expected: no results. Do not search or edit \`docs/superpowers/specs/\` or dated historical plans for this check; their historical references remain intact.

### Task 4: Remove generated Graphify artifacts after the Serena memory gate

**Files:**
- Delete: \`graphify-out/\`

**Consumes:** Verified Serena memories from Task 2 and removed active Graphify instructions from Task 3.

**Produces:** No Graphify graph, cache, backup, report, or visualization remains in the DevSched working tree.

**Authorized scope update:** The user confirmed that no other project uses Graphify and authorized its complete removal. In addition to the DevSched artifacts, run `graphify uninstall --purge` to remove detected platform integrations and then `uv tool uninstall graphifyy` to remove the installed package and its executables.

- [ ] **Step 1: Confirm the exact deletion target remains inside the repository**

\`\`\`powershell
$target = (Resolve-Path -LiteralPath graphify-out).Path
$root = (Resolve-Path -LiteralPath .).Path
if (-not $target.StartsWith("$root\", [StringComparison]::OrdinalIgnoreCase)) { throw "Refusing to delete outside repository: $target" }
$target
\`\`\`

Expected: \`C:\\Users\\WHLZCY\\reactjs_projects\\devsched\\graphify-out\`.

- [ ] **Step 2: Remove tracked artifacts and remaining generated files**

\`\`\`powershell
git rm -r -- graphify-out
Remove-Item -LiteralPath graphify-out -Recurse -Force -ErrorAction SilentlyContinue
\`\`\`

Expected: \`Test-Path graphify-out\` returns \`False\`; unrelated files remain untouched.

- [ ] **Step 3: Verify Graphify data is absent**

\`\`\`powershell
Test-Path graphify-out
git status --short
\`\`\`

Expected: \`False\`, followed by only intentional Graphify deletions and Serena migration additions or edits.

### Task 5: Validate the Serena-only workflow

**Files:**
- Verify: \`.serena/project.yml\`, \`.serena/memories/\`, \`AGENTS.md\`, \`README.md\`, \`.codex/\`, and the working tree

**Consumes:** Tasks 1 through 4.

**Produces:** Evidence that Serena replaces Graphify without changing DevSched application behavior.

**Execution correction:** This migration exposed two portability defects in
`scripts/validate.sh`: Git Bash could select a Python 3.7 installation without
`tomllib`, and this repository uses `ci.yml` instead of `validate.yml`. The
validator now falls back to the managed `uv` Python when needed and accepts the
repository's established CI workflow name, while retaining its configuration
checks.

- [ ] **Step 1: Run Serena and repository configuration validation**

\`\`\`powershell
$env:PYTHONIOENCODING = 'utf-8'
serena project health-check .
bash scripts/validate.sh
git diff --check
\`\`\`

Expected: all commands exit \`0\`.

- [ ] **Step 2: Run application regression checks**

\`\`\`powershell
npm test
npm run test:db
\`\`\`

Expected: all existing tests pass; no application code behavior changes are introduced by the migration.

- [ ] **Step 3: Run the required review gate**

\`\`\`powershell
codex review --uncommitted
\`\`\`

Expected: no actionable defect. Resolve an actionable finding, rerun its affected check, and repeat the review until no actionable finding remains.

- [ ] **Step 4: Restart or reconnect the Serena MCP server and verify the live project**

Open Codex's MCP status after reconnecting Serena. Expected: project name \`devsched\`, all configured language servers healthy, curated memories available, and no Graphify tool, hook, or output used by the project workflow.

## Self-Review

- **Spec coverage:** Tasks 1 and 5 make Serena operational; Task 2 migrates durable knowledge; Task 3 removes active Graphify integration; Task 4 removes generated artifacts after migration evidence exists.
- **Placeholder scan:** Every changed, created, and deleted path is named. Commands and expected outcomes are specified for each validation step.
- **Type consistency:** This migration changes configuration and documentation only; it introduces no runtime interfaces.
- **Review Focus:** The PowerShell startup failure, stale generated knowledge, leftover automation, historical documentation, and memory-sensitive-data risks each have a dedicated validation step.

## Execution Handoff

The first task requires installing PowerShell 7 because Serena's configured PowerShell language server cannot start without \`pwsh\`. The migration deletes 360 tracked generated Graphify files only after the Serena memory gate passes.
