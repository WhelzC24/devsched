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
- Design System: @DESIGN.md

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
