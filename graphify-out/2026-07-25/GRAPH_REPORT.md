# Graph Report - devsched  (2026-07-25)

## Corpus Check
- 142 files · ~83,456 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 737 nodes · 981 edges · 50 communities (39 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 11 edges (avg confidence: 0.66)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `95c49b82`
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
- ScheduleTab.tsx
- InstructorDashboard.tsx
- Profile.tsx
- package.json
- InstructorDashboard.tsx
- CRITICAL RULES - MUST FOLLOW
- graphify reference: extra exports and benchmark
- Resources.tsx
- Frontend Design
- ScheduleTab.tsx
- StudentTableOverview.tsx
- graphify reference: query, path, explain
- AnnouncementsTab.tsx
- Resources.tsx
- opencode.json
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- React + TypeScript + Vite
- ScheduleTab.tsx
- mock-data-removal.test.ts
- graphify.js
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- Help.tsx
- tsconfig.json
- GroupProjectsOverview.tsx
- extraction-spec.md
- useProjects.ts
- project-workspace.test.ts
- AnnouncementsTab.tsx

## God Nodes (most connected - your core abstractions)
1. `useAuth()` - 35 edges
2. `supabase` - 32 edges
3. `compilerOptions` - 20 edges
4. `getProfiles()` - 19 edges
5. `compilerOptions` - 16 edges
6. `Component Catalogue` - 16 edges
7. `Route Designs` - 16 edges
8. `DevSched Design System` - 15 edges
9. `What You Must Do When Invoked` - 12 edges
10. `CRITICAL RULES - MUST FOLLOW` - 11 edges

## Surprising Connections (you probably didn't know these)
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `DashboardTab()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/instructor/DashboardTab.tsx → src/hooks/useAuth.ts
- `AssignmentsTab()` --calls--> `getProfiles()`  [EXTRACTED]
  src/pages/instructor/AssignmentsTab.tsx → src/lib/profilePii.ts
- `AdminDashboard()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/AdminDashboard.tsx → src/pages/Calendar.tsx
- `OverviewTab()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/admin/OverviewTab.tsx → src/pages/Calendar.tsx

## Import Cycles
- None detected.

## Communities (50 total, 11 thin omitted)

### Community 0 - "AcademicCalendar.tsx"
Cohesion: 0.09
Nodes (30): Props, ProtectedRoute(), logAuditEvent(), ProfileRole, SessionState, useAuth(), getCurrentProfile(), Dashboard() (+22 more)

### Community 1 - "DevSched Design System"
Cohesion: 0.12
Nodes (16): `/auth`, `/courses/:courseId`, `/projects/:projectId`, Route Designs, Student `/calendar`, Student `/courses`, Student `/dashboard`, Student `/help` (+8 more)

### Community 2 - "devDependencies"
Cohesion: 0.05
Nodes (39): esbuild, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom, devDependencies (+31 more)

### Community 3 - "App.tsx"
Cohesion: 0.06
Nodes (31): AdminDashboard, App(), Auth, Calendar, Courses, CourseWorkspace, Dashboard, Help (+23 more)

### Community 4 - "Dashboard.tsx"
Cohesion: 0.12
Nodes (22): AppNotification, ChangeListener, changeListeners, NotificationInsertPayload, NotificationReadRow, NotificationType, notifyOthers(), subscribeToChanges() (+14 more)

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
Cohesion: 0.17
Nodes (11): compaction, auto, prune, mcp, supabase, plugin, $schema, enabled (+3 more)

### Community 9 - "CourseWorkspace.tsx"
Cohesion: 0.12
Nodes (20): AssignmentForm, AssignmentSubmission, CourseMaterial, CoursePost, CourseProject, CourseSection, CourseTask, CourseWorkspace() (+12 more)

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
Cohesion: 0.09
Nodes (29): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), EVENT_TYPES, formatKey(), LEGEND_LABELS, MOCKUP_COLORS (+21 more)

### Community 14 - "shadcn/ui Components"
Cohesion: 0.14
Nodes (16): ActivityItem, CourseOption, CourseSectionRef, EnrollmentCourseOptionRow, formatCourseName(), formatCourseOption(), Milestone, ProjectMemberRow (+8 more)

### Community 15 - "components.json"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+8 more)

### Community 16 - "DevSched Design System"
Cohesion: 0.06
Nodes (34): Accessibility, Admin Announcements, Admin Audit Log, Admin Calendar, Admin Class Schedules, Admin Course Oversight, Admin Frontends, Admin Overview (+26 more)

### Community 17 - "ScheduleTab.tsx"
Cohesion: 0.20
Nodes (10): profileName(), colorCycle, colorMap, Course, Courses(), CourseSectionRow, emptyWorkspaceForm, EnrollmentCourseRow (+2 more)

### Community 18 - "InstructorDashboard.tsx"
Cohesion: 0.17
Nodes (15): getAdminProfiles(), CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm, Enrollment, formatDate() (+7 more)

### Community 19 - "Profile.tsx"
Cohesion: 0.24
Nodes (10): CourseSection, formatCourseName(), formatDate(), Profile, Project, ProjectMember, ProjectRow, ProjectsOversightTab() (+2 more)

### Community 20 - "package.json"
Cohesion: 0.06
Nodes (32): date-fns, framer-motion, @hello-pangea/dnd, lucide-react, allowScripts, esbuild@0.28.1, dependencies, date-fns (+24 more)

### Community 21 - "InstructorDashboard.tsx"
Cohesion: 0.36
Nodes (6): DecryptedProfile, getProfiles(), EnrollmentRow, singleSection(), Student, StudentsTab()

### Community 22 - "CRITICAL RULES - MUST FOLLOW"
Cohesion: 0.17
Nodes (11): CHANGE / EDIT MODE, CRITICAL RULES - MUST FOLLOW, DATABASE SCHEMA CHANGES, graphify, PLANNING MODE, PONYTAIL / MINIMALISM POLICY, RESPONSES, TESTING (+3 more)

### Community 23 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 24 - "Resources.tsx"
Cohesion: 0.25
Nodes (5): BottleneckInfo, BottleneckTask, DashboardStat, DashboardTab(), HeatmapCell

### Community 25 - "Frontend Design"
Cohesion: 0.29
Nodes (6): Design principles, Frontend Design, Ground it in the subject, More on writing in design, Process: brainstorm, explore, plan, critique, build, critique again, Restraint and self-critique

### Community 26 - "ScheduleTab.tsx"
Cohesion: 0.14
Nodes (12): OverviewTab(), AdminDashboard(), Calendar(), CalendarTab(), DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry (+4 more)

### Community 27 - "StudentTableOverview.tsx"
Cohesion: 0.29
Nodes (4): EnrollmentRow, OverviewRow, StudentRow, TaskRow

### Community 28 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 29 - "AnnouncementsTab.tsx"
Cohesion: 0.06
Nodes (35): announcementsService, NotificationInsert, projectMembersService, projectsService, tasksService, TaskUpdatePayload, Announcement, ANNOUNCEMENT_TYPES (+27 more)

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

### Community 37 - "ScheduleTab.tsx"
Cohesion: 0.24
Nodes (7): supabase, AuditLog, CalendarTab(), OverviewTabProps, ProfileRow, UsersTab(), LiveEvent

### Community 48 - "GroupProjectsOverview.tsx"
Cohesion: 0.33
Nodes (4): GroupProject, ProjectMemberRow, ProjectRow, TaskStatusRow

## Knowledge Gaps
- **423 isolated node(s):** `$schema`, `.opencode/plugins/graphify.js`, `auto`, `prune`, `$schema` (+418 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `ScheduleTab.tsx` to `AcademicCalendar.tsx`, `Dashboard.tsx`, `CourseWorkspace.tsx`, `Layout.tsx`, `supabase.ts`, `services.ts`, `shadcn/ui Components`, `GroupProjectsOverview.tsx`, `ScheduleTab.tsx`, `InstructorDashboard.tsx`, `Profile.tsx`, `InstructorDashboard.tsx`, `Resources.tsx`, `ScheduleTab.tsx`, `StudentTableOverview.tsx`, `AnnouncementsTab.tsx`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `AcademicCalendar.tsx` to `App.tsx`, `CourseWorkspace.tsx`, `Layout.tsx`, `supabase.ts`, `services.ts`, `shadcn/ui Components`, `ScheduleTab.tsx`, `Resources.tsx`, `ScheduleTab.tsx`, `AnnouncementsTab.tsx`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Why does `getProfiles()` connect `InstructorDashboard.tsx` to `CourseWorkspace.tsx`, `Layout.tsx`, `shadcn/ui Components`, `GroupProjectsOverview.tsx`, `ScheduleTab.tsx`, `Profile.tsx`, `Resources.tsx`, `StudentTableOverview.tsx`, `AnnouncementsTab.tsx`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **What connects `$schema`, `.opencode/plugins/graphify.js`, `auto` to the rest of the system?**
  _423 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AcademicCalendar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08636977058029689 - nodes in this community are weakly interconnected._
- **Should `DevSched Design System` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._