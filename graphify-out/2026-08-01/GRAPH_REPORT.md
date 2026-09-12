# Graph Report - devsched  (2026-08-01)

## Corpus Check
- 168 files · ~97,651 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 866 nodes · 1100 edges · 72 communities (55 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.65)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `17b745a5`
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
- CourseWorkspace.tsx
- compilerOptions
- Layout.tsx
- supabase.ts
- services.ts
- shadcn/ui Components
- components.json
- DevSched Design System
- DevSched Domain Glossary
- InstructorDashboard.tsx
- What You Must Do When Invoked
- package.json
- InstructorDashboard.tsx
- CRITICAL RULES - MUST FOLLOW
- graphify reference: extra exports and benchmark
- Dashboard.tsx
- Frontend Design
- ScheduleTab.tsx
- ProjectsOversightTab.tsx
- graphify reference: query, path, explain
- AnnouncementsTab.tsx
- Resources.tsx
- opencode.json
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- React + TypeScript + Vite
- PriorityMatrix.tsx
- Profile.tsx
- mock-data-removal.test.ts
- graphify.js
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- DevSched Data-Gathering Readiness Checklist
- Admin Frontends
- Help.tsx
- tsconfig.json
- Shared Components
- profilePii.ts
- Core Tokens
- Navigation
- AdminDashboard.tsx
- graphify reference: query, path, explain
- DevSched Readiness Tasks
- DevSched Readiness Roadmap
- extraction-spec.md
- CourseWorkspace.tsx
- ProjectBoard.tsx
- useRealtimeRefresh.ts
- GroupProjectsOverview.tsx
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- CLAUDE.md
- CLAUDE.md
- extraction-spec.md
- useProjects.ts
- project-workspace.test.ts
- AnnouncementsTab.tsx

## God Nodes (most connected - your core abstractions)
1. `useAuth()` - 37 edges
2. `supabase` - 31 edges
3. `compilerOptions` - 20 edges
4. `getProfiles()` - 16 edges
5. `compilerOptions` - 16 edges
6. `Component Catalogue` - 16 edges
7. `Route Designs` - 16 edges
8. `DevSched Design System` - 15 edges
9. `DevSched Data-Gathering Readiness Checklist` - 14 edges
10. `What You Must Do When Invoked` - 12 edges

## Surprising Connections (you probably didn't know these)
- `OverviewTab()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/admin/OverviewTab.tsx → src/pages/Calendar.tsx
- `DashboardTab()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/instructor/DashboardTab.tsx → src/hooks/useAuth.ts
- `AdminDashboard()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/AdminDashboard.tsx → src/pages/Calendar.tsx
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `AcademicCalendar()` --calls--> `useAuth()`  [EXTRACTED]
  src/components/AcademicCalendar.tsx → src/hooks/useAuth.ts

## Import Cycles
- None detected.

## Communities (72 total, 17 thin omitted)

### Community 0 - "AcademicCalendar.tsx"
Cohesion: 0.08
Nodes (32): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), compareEntries(), EVENT_TYPES, formatKey(), LEGEND_LABELS (+24 more)

### Community 1 - "DevSched Design System"
Cohesion: 0.12
Nodes (16): `/auth`, `/courses/:courseId`, `/projects/:projectId`, Route Designs, Student `/calendar`, Student `/courses`, Student `/dashboard`, Student `/help` (+8 more)

### Community 2 - "devDependencies"
Cohesion: 0.05
Nodes (39): esbuild, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom, devDependencies (+31 more)

### Community 3 - "App.tsx"
Cohesion: 0.06
Nodes (30): AdminDashboard, App(), Auth, Calendar, Courses, CourseWorkspace, Dashboard, Help (+22 more)

### Community 4 - "Dashboard.tsx"
Cohesion: 0.11
Nodes (23): AppNotification, ChangeListener, changeListeners, getCurrentUserId(), NotificationInsertPayload, NotificationReadRow, NotificationType, notifyOthers() (+15 more)

### Community 5 - "Component Catalogue"
Cohesion: 0.05
Nodes (41): Avatar, Badge, Button, Card, Component Catalogue, Dialog, Dropdown Menu, Form (+33 more)

### Community 6 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (26): DOM, src, vite/client, compilerOptions, allowImportingTsExtensions, baseUrl, erasableSyntaxOnly, ignoreDeprecations (+18 more)

### Community 8 - "useAuth"
Cohesion: 0.12
Nodes (16): compaction, auto, prune, mcp, playwriter, supabase, command, enabled (+8 more)

### Community 9 - "CourseWorkspace.tsx"
Cohesion: 0.24
Nodes (5): supabase, AuditLog, OverviewTab(), OverviewTabProps, HeatmapCell

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 11 - "Layout.tsx"
Cohesion: 0.11
Nodes (22): boardColumns, courseName(), CourseSection, EnrollmentStudentRow, formatDate(), formatDateTime(), initials(), InviteForm (+14 more)

### Community 12 - "supabase.ts"
Cohesion: 0.11
Nodes (16): AuthLoadingProps, DEFAULT_MESSAGES, DevSchedIcon(), DevSchedIconProps, ACADEMIC_LINKS, ADMIN_LINKS, courseName(), getInitials() (+8 more)

### Community 13 - "services.ts"
Cohesion: 0.18
Nodes (11): getProfiles(), EnrollmentRow, SectionRow, Student, StudentsTab(), TaskRow, EnrollmentRow, OverviewRow (+3 more)

### Community 14 - "shadcn/ui Components"
Cohesion: 0.14
Nodes (16): ActivityItem, CourseOption, CourseSectionRef, EnrollmentCourseOptionRow, formatCourseName(), formatCourseOption(), Milestone, ProjectMemberRow (+8 more)

### Community 15 - "components.json"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+8 more)

### Community 16 - "DevSched Design System"
Cohesion: 0.17
Nodes (11): Accessibility, App Shell, DevSched Design System, Implementation Sources, Instructor Frontends, Layout System, Motion, Playwright Coverage (+3 more)

### Community 18 - "InstructorDashboard.tsx"
Cohesion: 0.07
Nodes (33): RFC-4180, CalendarTab(), CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm, Enrollment (+25 more)

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "package.json"
Cohesion: 0.06
Nodes (34): date-fns, @dnd-kit/core, framer-motion, @hello-pangea/dnd, lucide-react, allowScripts, esbuild@0.28.1, dependencies (+26 more)

### Community 22 - "CRITICAL RULES - MUST FOLLOW"
Cohesion: 0.17
Nodes (11): CHANGE / EDIT MODE, CRITICAL RULES - MUST FOLLOW, DATABASE SCHEMA CHANGES, graphify, PLANNING MODE, PONYTAIL / MINIMALISM POLICY, RESPONSES, TESTING (+3 more)

### Community 23 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 24 - "Dashboard.tsx"
Cohesion: 0.18
Nodes (14): getCurrentProfile(), Dashboard(), daysFromToday(), InstitutionEvent, isOpenTask(), taskAction(), DashboardGroupProject, getDashboardGroupProjects() (+6 more)

### Community 25 - "Frontend Design"
Cohesion: 0.29
Nodes (6): Design principles, Frontend Design, Ground it in the subject, More on writing in design, Process: brainstorm, explore, plan, critique, build, critique again, Restraint and self-critique

### Community 26 - "ScheduleTab.tsx"
Cohesion: 0.15
Nodes (11): AdminDashboard(), Calendar(), CalendarTab(), DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab() (+3 more)

### Community 27 - "ProjectsOversightTab.tsx"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 28 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 29 - "AnnouncementsTab.tsx"
Cohesion: 0.11
Nodes (18): announcementsService, NotificationInsert, projectMembersService, projectsService, tasksService, TaskUpdatePayload, Announcement, ANNOUNCEMENT_TYPES (+10 more)

### Community 30 - "Resources.tsx"
Cohesion: 0.20
Nodes (10): profileName(), colorCycle, colorMap, Course, Courses(), CourseSectionRow, emptyWorkspaceForm, EnrollmentCourseRow (+2 more)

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
Cohesion: 0.12
Nodes (15): Administrator, Core Roles, Data-Gathering Readiness, Design System, DevSched, Getting Started, Instructor, Main Modules (+7 more)

### Community 36 - "PriorityMatrix.tsx"
Cohesion: 0.40
Nodes (4): Classroom Reference: ClassroomIO, DevSched Direction, Open Source Product References, Project Tracking Reference: Plane

### Community 37 - "Profile.tsx"
Cohesion: 0.38
Nodes (5): courseName(), Profile(), SECTION_OPTIONS, sectionSelectValue(), StudentSectionRow

### Community 42 - "DevSched Data-Gathering Readiness Checklist"
Cohesion: 0.13
Nodes (14): Admin Workflow Script, Backend/Security Checks, Bug Severity Rules, Critical Pass Criteria, Demo Accounts, DevSched Data-Gathering Readiness Checklist, Freeze Rule, Goal (+6 more)

### Community 43 - "Admin Frontends"
Cohesion: 0.22
Nodes (9): Admin Announcements, Admin Audit Log, Admin Calendar, Admin Class Schedules, Admin Course Oversight, Admin Frontends, Admin Overview, Admin Project Oversight (+1 more)

### Community 46 - "Shared Components"
Cohesion: 0.25
Nodes (8): Buttons, Cards, Empty States, Inputs, Shared Components, Tables, Tags, Badges, Pills, UX Language

### Community 47 - "profilePii.ts"
Cohesion: 0.19
Nodes (12): IndexRedirect(), Props, ProtectedRoute(), logAuditEvent(), ProfileRole, SessionState, useAuth(), Progress() (+4 more)

### Community 48 - "Core Tokens"
Cohesion: 0.67
Nodes (3): Core Tokens, Dark Palette, Light Palette

### Community 49 - "Navigation"
Cohesion: 0.67
Nodes (3): Navigation, Role-Specific Nav, Sidebar

### Community 50 - "AdminDashboard.tsx"
Cohesion: 0.53
Nodes (4): DecryptedProfile, getAdminProfiles(), ProfileRow, UsersTab()

### Community 51 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 52 - "DevSched Readiness Tasks"
Cohesion: 0.20
Nodes (9): Active Rules, Current Status, Definition Of Done For A Workflow, DevSched Readiness Tasks, Fixed Blockers, Known Risks To Track, Manual Recheck Items, Next Workflow Passes (+1 more)

### Community 53 - "DevSched Readiness Roadmap"
Cohesion: 0.25
Nodes (7): Change Policy, DevSched Readiness Roadmap, Phase 1: Freeze And Baseline, Phase 2: Student Workflow Rehearsal, Phase 3: Instructor Workflow Rehearsal, Phase 4: Admin Workflow Rehearsal, Phase 5: Final Dress Rehearsal

### Community 55 - "CourseWorkspace.tsx"
Cohesion: 0.11
Nodes (21): AssignmentForm, AssignmentSubmission, CourseMaterial, CoursePost, CourseProject, CourseSection, CourseTask, CourseWorkspace() (+13 more)

### Community 56 - "ProjectBoard.tsx"
Cohesion: 0.40
Nodes (3): BoardColumn, BoardTask, Props

### Community 57 - "useRealtimeRefresh.ts"
Cohesion: 0.40
Nodes (4): RealtimeEvent, RealtimeRefreshSubscription, useRealtimeRefresh(), UseRealtimeRefreshOptions

### Community 58 - "GroupProjectsOverview.tsx"
Cohesion: 0.18
Nodes (8): BottleneckInfo, BottleneckTask, DashboardStat, DashboardTab(), GroupProject, ProjectMemberRow, ProjectRow, TaskStatusRow

### Community 59 - "graphify reference: add a URL and watch a folder"
Cohesion: 0.50
Nodes (3): For /graphify add, For --watch, graphify reference: add a URL and watch a folder

### Community 60 - "graphify reference: commit hook and native CLAUDE.md integration"
Cohesion: 0.50
Nodes (3): For git commit hook, For native CLAUDE.md integration, graphify reference: commit hook and native CLAUDE.md integration

### Community 61 - "graphify reference: incremental update and cluster-only"
Cohesion: 0.50
Nodes (3): For --cluster-only, For --update (incremental re-extraction), graphify reference: incremental update and cluster-only

## Knowledge Gaps
- **515 isolated node(s):** `$schema`, `.opencode/plugins/graphify.js`, `auto`, `prune`, `$schema` (+510 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `CourseWorkspace.tsx` to `AcademicCalendar.tsx`, `ScheduleTab.tsx`, `Dashboard.tsx`, `Profile.tsx`, `Layout.tsx`, `supabase.ts`, `services.ts`, `shadcn/ui Components`, `profilePii.ts`, `AdminDashboard.tsx`, `InstructorDashboard.tsx`, `CourseWorkspace.tsx`, `Dashboard.tsx`, `useRealtimeRefresh.ts`, `GroupProjectsOverview.tsx`, `AnnouncementsTab.tsx`, `Resources.tsx`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `profilePii.ts` to `AcademicCalendar.tsx`, `App.tsx`, `ScheduleTab.tsx`, `Profile.tsx`, `Layout.tsx`, `supabase.ts`, `services.ts`, `shadcn/ui Components`, `CourseWorkspace.tsx`, `Dashboard.tsx`, `GroupProjectsOverview.tsx`, `Resources.tsx`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **What connects `$schema`, `.opencode/plugins/graphify.js`, `auto` to the rest of the system?**
  _515 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AcademicCalendar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07948717948717948 - nodes in this community are weakly interconnected._
- **Should `DevSched Design System` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._