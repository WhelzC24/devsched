# Graph Report - devsched  (2026-07-18)

## Corpus Check
- 123 files · ~69,130 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 728 nodes · 871 edges · 96 communities (43 shown, 53 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.63)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4737dfe9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- AcademicCalendar.tsx
- DevSched Design System
- devDependencies
- App.tsx
- Dashboard.tsx
- Component Catalogue
- What You Must Do When Invoked
- compilerOptions
- useAuth
- Drizzle ORM Integration Design
- compilerOptions
- Layout.tsx
- supabase.ts
- services.ts
- shadcn/ui Components
- components.json
- index.ts
- dependencies
- InstructorDashboard.tsx
- Drizzle ORM Integration Implementation Plan
- package.json
- Preferences.tsx
- CRITICAL RULES - MUST FOLLOW
- graphify reference: extra exports and benchmark
- sheet.tsx
- Frontend Design
- card.tsx
- dialog.tsx
- graphify reference: query, path, explain
- AnnouncementsTab.tsx
- Courses.tsx
- opencode.json
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- React + TypeScript + Vite
- badge.tsx
- button.tsx
- mock-data-removal.test.ts
- graphify.js
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- scroll-area.tsx
- ScheduleTab.tsx
- Help.tsx
- tsconfig.json
- supabase.ts
- clsx
- date-fns
- drizzle-orm
- framer-motion
- @hello-pangea/dnd
- @hookform/resolvers
- lucide-react
- extraction-spec.md
- Route Designs
- @radix-ui/react-avatar
- @radix-ui/react-checkbox
- @radix-ui/react-collapsible
- @radix-ui/react-context-menu
- @radix-ui/react-dialog
- @radix-ui/react-dropdown-menu
- @radix-ui/react-progress
- @radix-ui/react-scroll-area
- @radix-ui/react-select
- @radix-ui/react-separator
- @radix-ui/react-slot
- @radix-ui/react-switch
- @radix-ui/react-tabs
- @radix-ui/react-tooltip
- react
- react-dom
- react-hook-form
- useProjects.ts
- recharts
- sonner
- tailwind-merge
- @tanstack/react-table
- project-workspace.test.ts
- @tiptap/extension-placeholder
- @tiptap/extension-underline
- @tiptap/react
- OverviewTab.tsx
- uuid
- vite-plugin-pwa
- zod
- zustand
- input.tsx
- separator.tsx
- textarea.tsx
- AnnouncementsTab.tsx
- InstructorDashboard.tsx
- class-variance-authority

## God Nodes (most connected - your core abstractions)
1. `supabase` - 31 edges
2. `useAuth()` - 30 edges
3. `compilerOptions` - 20 edges
4. `compilerOptions` - 16 edges
5. `Component Catalogue` - 16 edges
6. `DevSched Design System` - 15 edges
7. `Route Designs` - 14 edges
8. `What You Must Do When Invoked` - 12 edges
9. `useTasks()` - 10 edges
10. `/graphify` - 10 edges

## Surprising Connections (you probably didn't know these)
- `ProjectsTab()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/instructor/ProjectsTab.tsx → src/hooks/useAuth.ts
- `AdminDashboard()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/AdminDashboard.tsx → src/pages/Calendar.tsx
- `OverviewTab()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/admin/OverviewTab.tsx → src/pages/Calendar.tsx
- `ScheduleTab()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/instructor/ScheduleTab.tsx → src/pages/Calendar.tsx
- `InstructorDashboard()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/InstructorDashboard.tsx → src/pages/Calendar.tsx

## Import Cycles
- None detected.

## Communities (96 total, 53 thin omitted)

### Community 0 - "AcademicCalendar.tsx"
Cohesion: 0.06
Nodes (46): IndexRedirect(), AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), EVENT_TYPES, formatKey(), LEGEND_LABELS (+38 more)

### Community 1 - "DevSched Design System"
Cohesion: 0.04
Nodes (45): Accessibility, Admin Announcements, Admin Audit Log, Admin Calendar, Admin Class Schedules, Admin Frontends, Admin Overview, Admin Users (+37 more)

### Community 2 - "devDependencies"
Cohesion: 0.05
Nodes (41): esbuild, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom, devDependencies (+33 more)

### Community 3 - "App.tsx"
Cohesion: 0.07
Nodes (22): AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, Help, InstructorDashboard (+14 more)

### Community 4 - "Dashboard.tsx"
Cohesion: 0.13
Nodes (20): AppNotification, ChangeListener, changeListeners, NotificationType, notifyOthers(), subscribeToChanges(), useNotifications(), getRecentAlerts() (+12 more)

### Community 5 - "Component Catalogue"
Cohesion: 0.08
Nodes (22): Avatar, Badge, Button, Card, Component Catalogue, Dialog, Dropdown Menu, Form (+14 more)

### Community 6 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (26): DOM, src, vite/client, compilerOptions, allowImportingTsExtensions, baseUrl, erasableSyntaxOnly, ignoreDeprecations (+18 more)

### Community 8 - "useAuth"
Cohesion: 0.20
Nodes (9): compaction, auto, prune, mcp, supabase, $schema, enabled, type (+1 more)

### Community 9 - "Drizzle ORM Integration Design"
Cohesion: 0.12
Nodes (13): AuthLoadingProps, DEFAULT_MESSAGES, DevSchedIcon(), DevSchedIconProps, ACADEMIC_LINKS, ADMIN_LINKS, getInitials(), INSTRUCTOR_LINKS (+5 more)

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 12 - "supabase.ts"
Cohesion: 0.16
Nodes (15): boardColumns, formatDate(), formatDateTime(), initials(), InviteForm, normalizeProfile(), priorityClasses, Profile (+7 more)

### Community 14 - "shadcn/ui Components"
Cohesion: 0.11
Nodes (19): Colour overrides, Customising Components, Dialog Width Override, External Dependencies, Feature Components (install as needed), Foundation (install first), Installation Order, Known Gotchas (+11 more)

### Community 15 - "components.json"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+8 more)

### Community 16 - "index.ts"
Cohesion: 0.24
Nodes (9): AuditEventType, AuditLog, Notification, NotificationType, Profile, ProfileRole, Task, TaskPriority (+1 more)

### Community 17 - "dependencies"
Cohesion: 0.18
Nodes (11): framer-motion, @hello-pangea/dnd, dependencies, framer-motion, @hello-pangea/dnd, react-router-dom, @tanstack/react-query, @tanstack/react-virtual (+3 more)

### Community 18 - "InstructorDashboard.tsx"
Cohesion: 0.29
Nodes (7): DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab(), WEEKDAY_NAMES, WEEKDAY_ORDER

### Community 20 - "package.json"
Cohesion: 0.17
Nodes (11): allowScripts, esbuild@0.28.1, name, private, scripts, build, dev, lint (+3 more)

### Community 21 - "Preferences.tsx"
Cohesion: 0.25
Nodes (8): queryClient, applyDarkMode(), defaults, initDarkMode(), loadSettings(), persistSettings(), Preferences(), Setting

### Community 22 - "CRITICAL RULES - MUST FOLLOW"
Cohesion: 0.20
Nodes (9): CHANGE / EDIT MODE, CRITICAL RULES - MUST FOLLOW, DATABASE SCHEMA CHANGES, graphify, PLANNING MODE, RESPONSES, TESTING, THESIS ALIGNMENT (+1 more)

### Community 23 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 24 - "sheet.tsx"
Cohesion: 0.22
Nodes (6): SheetContent, SheetContentProps, SheetDescription, SheetOverlay, SheetTitle, sheetVariants

### Community 25 - "Frontend Design"
Cohesion: 0.29
Nodes (6): Design principles, Frontend Design, Ground it in the subject, More on writing in design, Process: brainstorm, explore, plan, critique, build, critique again, Restraint and self-critique

### Community 26 - "card.tsx"
Cohesion: 0.29
Nodes (6): Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle

### Community 27 - "dialog.tsx"
Cohesion: 0.29
Nodes (4): DialogContent, DialogDescription, DialogOverlay, DialogTitle

### Community 28 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 29 - "AnnouncementsTab.tsx"
Cohesion: 0.13
Nodes (10): ProjectMember, ProjectMembersState, Project, ProjectsState, ProjectStatus, projectMembersService, projectsService, tasksService (+2 more)

### Community 30 - "Courses.tsx"
Cohesion: 0.29
Nodes (4): colorCycle, colorMap, Course, CourseSectionRow

### Community 31 - "opencode.json"
Cohesion: 0.29
Nodes (6): compaction, auto, prune, plugin, $schema, .opencode/plugins/graphify.js

### Community 32 - "graphify reference: add a URL and watch a folder"
Cohesion: 0.50
Nodes (3): For /graphify add, For --watch, graphify reference: add a URL and watch a folder

### Community 33 - "graphify reference: commit hook and native CLAUDE.md integration"
Cohesion: 0.50
Nodes (3): For git commit hook, For native CLAUDE.md integration, graphify reference: commit hook and native CLAUDE.md integration

### Community 34 - "graphify reference: incremental update and cluster-only"
Cohesion: 0.50
Nodes (3): For --cluster-only, For --update (incremental re-extraction), graphify reference: incremental update and cluster-only

### Community 35 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + TypeScript + Vite

### Community 36 - "badge.tsx"
Cohesion: 0.67
Nodes (3): Badge(), BadgeProps, badgeVariants

### Community 37 - "button.tsx"
Cohesion: 0.50
Nodes (3): Button, ButtonProps, buttonVariants

### Community 46 - "supabase.ts"
Cohesion: 0.20
Nodes (4): supabase, BottleneckInfo, BottleneckTask, DashboardStat

### Community 51 - "@hello-pangea/dnd"
Cohesion: 0.28
Nodes (4): CalendarTab(), ScheduleTabProps, UsersTab(), LiveEvent

### Community 82 - "OverviewTab.tsx"
Cohesion: 0.29
Nodes (5): OverviewTab(), OverviewTabProps, AdminDashboard(), Calendar(), InstructorDashboard()

### Community 92 - "AnnouncementsTab.tsx"
Cohesion: 0.33
Nodes (3): announcementsService, Announcement, TYPE_CONFIG

### Community 95 - "class-variance-authority"
Cohesion: 0.18
Nodes (13): AssignmentForm, AssignmentSubmission, CourseMaterial, CoursePost, CourseSection, CourseTask, CourseWorkspace(), Enrollment (+5 more)

## Knowledge Gaps
- **399 isolated node(s):** `$schema`, `.opencode/plugins/graphify.js`, `auto`, `prune`, `$schema` (+394 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **53 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `dependencies` to `Layout.tsx`, `services.ts`, `Drizzle ORM Integration Implementation Plan`, `package.json`, `ScheduleTab.tsx`, `clsx`, `date-fns`, `drizzle-orm`, `framer-motion`, `@hookform/resolvers`, `lucide-react`, `Route Designs`, `@radix-ui/react-avatar`, `@radix-ui/react-checkbox`, `@radix-ui/react-collapsible`, `@radix-ui/react-context-menu`, `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-progress`, `@radix-ui/react-scroll-area`, `@radix-ui/react-select`, `@radix-ui/react-separator`, `@radix-ui/react-slot`, `@radix-ui/react-switch`, `@radix-ui/react-tabs`, `@radix-ui/react-tooltip`, `react`, `react-dom`, `react-hook-form`, `recharts`, `sonner`, `tailwind-merge`, `@tanstack/react-table`, `@tiptap/extension-placeholder`, `@tiptap/extension-underline`, `@tiptap/react`, `uuid`, `vite-plugin-pwa`, `zod`, `zustand`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Why does `supabase` connect `supabase.ts` to `AcademicCalendar.tsx`, `Dashboard.tsx`, `Drizzle ORM Integration Design`, `supabase.ts`, `OverviewTab.tsx`, `@hello-pangea/dnd`, `InstructorDashboard.tsx`, `InstructorDashboard.tsx`, `AnnouncementsTab.tsx`, `Courses.tsx`, `class-variance-authority`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `AcademicCalendar.tsx` to `App.tsx`, `Drizzle ORM Integration Design`, `supabase.ts`, `supabase.ts`, `AnnouncementsTab.tsx`, `class-variance-authority`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **What connects `$schema`, `.opencode/plugins/graphify.js`, `auto` to the rest of the system?**
  _399 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AcademicCalendar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05747126436781609 - nodes in this community are weakly interconnected._
- **Should `DevSched Design System` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._