# CRITICAL RULES - MUST FOLLOW

## RESPONSES

- Keep responses concise and to the point - unless the user asks otherwise

## PLANNING MODE

- Always ask clarifying questions
- Never assume design, tech stack or features
- Use deep-dive sub-agents to assist with research
- Use deep-dive sub-agents to review the different aspects of your plan before presenting to the user

## CHANGE / EDIT MODE

- Never implement features yourself when possible - use sub-agents!
- Identify changes from the plan that can be implemented in parallel, and use sub-agents to implement the features efficiently
- When using sub-agents to implement features, act as a coordinator only
- Use the best model for the task - premium models for complex tasks (like coding) and mid-tier models for simpler tasks, like documentation
- After completing features (large or small), always run commands like lint, type check and next build to check code quality
- Never blindly run `npm run dev`: first check whether a dev server is already running (e.g. `hub ps` or a listening port), and reuse it if so; only start one when none is running
- For browser automation, prefer the omp browser relay (`xd://browser` with `app: {relay: true}`) which drives the user's real Chrome via the OMP Browser Relay extension; target a specific tab with `app.target` (URL/title substring). Use it before the harness's headless/spawned browser modes.

## OMP TOOLING (USE THESE, NOT MANUAL EQUIVALENTS)

- **LSP (`xd://lsp`)** — MUST use for any symbol-aware work: `definition`, `type_definition`, `implementation`, `references`, `hover`, `rename`, `rename_file`, `code_actions`, `diagnostics`. Always run `references` before touching an exported symbol/hook/component prop — text search misses re-exports and shadowed names. Prefer `rename`/`rename_file` over hand-editing imports across files.
- **Debugger (`xd://debug`)** — use instead of scattering `console.log` + rerunning when chasing runtime/state bugs (e.g. stale closures, race conditions, wrong prop values). Supports breakpoints, stepping, and expression evaluation against a running Node/Vite process.
- **ast_edit (`xd://ast_edit`)** — use for structural codemods (e.g. renaming a hook signature across many call sites, deleting a deprecated prop everywhere) instead of regex-based find/replace.
- **graphify (`xd://mcp__graphify_*`, or the `graphify` CLI)** — query the knowledge graph (`graphify-out/graph.json`) before broad exploration; run `graphify update .` after non-trivial edits so the graph doesn't go stale (check `graphify-out/GRAPH_REPORT.md` timestamp if unsure).
- **hub (`xd://hub`)** — manage the dev server (`devsched-dev`) and any other long-running process through `hub ps` / `hub logs` / `hub restart` instead of raw `npm run dev` in bash; never leave an orphaned untracked `npm run dev` process running (it causes stale-port bugs).
- **browser relay (`xd://browser` with `app: {relay: true}`)** — primary browser-automation path for this project (drives the user's real Chrome via the installed OMP Browser Relay extension, adopting existing tabs without stealing focus); use `app.target` to pick a tab by URL/title substring, and fall back to headless mode only when the relay extension isn't connected.

## PONYTAIL / MINIMALISM POLICY

- Ponytail is enabled project-locally to encourage smaller diffs, reuse existing code, and avoid over-engineering.
- If Ponytail guidance conflicts with DevSched's thesis scope, Supabase/RLS safety, PWA requirements, UI design system, accessibility, tests, or visual verification, follow the DevSched-specific rule instead.
- Minimal means smallest correct production change, not skipping schema migrations, security policies, error handling, tests, or thesis-critical workflows.

## DATABASE SCHEMA CHANGES

- This project uses Supabase PostgreSQL migrations, not Drizzle.
- Whenever you change the database schema, create a new SQL migration under `supabase/migrations/` and apply it through the Supabase migration workflow or Supabase MCP migration tool.
- Never use Drizzle commands (`drizzle generate`, `drizzle migrate`, or `drizzle push`) for this project.
- Keep browser data access on `supabase-js`; do not introduce direct Postgres connection strings or server-only database clients into React/Vite code.

## THESIS ALIGNMENT

DevSched must remain aligned with the thesis document in `docs/[CHECKED 05.22] LANIBA & MAGALLEN CHAPTER 1-2.docx`:

- Thesis title: `DevSched: A Progressive Web Application for Centralized Academic Workload Optimization and Collaborative Project Tracking`.
- The system must qualify as a standalone Progressive Web Application for BISU Calape students, instructors, and administrators.
- The system must use its own centralized Supabase database; real-time API integration with external LMS/registrar systems is outside the thesis scope.
- Do not reintroduce Google Classroom API, Monday.com API, Moodle/Canvas/Blackboard API, or registrar API integrations unless the thesis scope is explicitly revised.
- Native Classroom-inspired features are allowed when implemented inside DevSched: courses, course posts, materials, assignments, submissions, grading, feedback, and roster views.
- Native Monday.com-inspired features are allowed when implemented inside DevSched: project boards, assignees, task statuses, comments, activity feed, member invites, workload, and progress tracking.
- Core thesis modules to preserve and improve: Administrative Module, Personalized Task Management Module, and Collaborative Module.
- Administrative Module should support institutional calendar/events, announcements, schedules, users, and centralized schedule/calendar management.
- Personalized Task Management Module should support task CRUD, deadlines, status tracking, priority matrix/Eisenhower-style prioritization, progress views, reminders/notifications, and calendar visibility.
- Collaborative Module should support shared project boards, team members/invites, assigned sub-tasks, progress tracking, group alerts/comments/activity, and instructor visibility into student workloads.
- PWA qualification matters: keep service worker/PWA support, responsive layouts, cross-platform browser use, and basic offline/cached access expectations intact.
- For thesis defensibility, prefer deterministic prioritization and explicit user-defined inputs over predictive AI/ML unless the thesis is revised.
- When adding or changing features, describe them as native DevSched modules, not external platform integrations, unless an actual approved integration exists.

## TESTING

- Use any testing tools, libraries available to the project for testing your changes
- Never assume your changes simply work, always test!
- If the project does not have any testing tools, scripts, MCP tools, skills, etc. available for testing, ask the user whether testing should be skipped.

## UI DESIGN

- Always follow the UI design system when creating or reviewing components or pages.
- Design System: `DESIGN.md`

## USER EXPERIENCE / FRIENDLINESS

- DevSched must be as user-friendly as possible for BISU Calape students, instructors, and administrators; optimize for clear academic workflows over technical/internal terminology.
- Every feature should make the next action obvious with plain labels, visible primary actions, helpful empty states, and clear success/error feedback.
- Avoid exposing raw implementation labels like `manager`, `member_id`, or database-oriented names in the UI when a user-facing label is clearer, such as `Group Leader`, `Instructor`, `Student`, `Assignment`, or `Submission`.
- For student-facing flows, reduce cognitive load: show due dates, status, priority, progress, and ownership clearly without requiring users to inspect multiple pages.
- For instructor/admin flows, keep monitoring and oversight easy: provide direct links to related course/project workspaces, members, submissions, activity, and deadlines.
- Maintain accessibility basics: associated labels, keyboard-usable controls, readable focus states, meaningful button text, and responsive layouts.
- For UX-sensitive changes, visually verify with the omp browser relay on the relevant role portal and check browser console/Supabase request failures.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

- **graphify** (`.omp/skills/graphify/SKILL.md`) - any input to knowledge graph. Trigger: `/graphify`

Rules:

- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- MANDATORY: run `graphify update .` after every set of file edits, before yielding to the user — never leave graphify-out/ stale at the end of a turn that touched files.
