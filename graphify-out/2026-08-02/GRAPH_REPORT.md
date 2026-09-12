# Graph Report - devsched  (2026-08-02)

## Corpus Check
- 150 files · ~83,857 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 713 nodes · 978 edges · 58 communities (46 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.65)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a0b7b760`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Dashboard.tsx
- Route Designs
- devDependencies
- App.tsx
- useNotifications.ts
- Component Catalogue
- What You Must Do When Invoked
- compilerOptions
- opencode.json
- profiles
- compilerOptions
- ProjectWorkspace.tsx
- Layout.tsx
- useAuth
- Projects.tsx
- components.json
- DevSched Design System
- DevSched Domain Glossary
- AdminDashboard.tsx
- What You Must Do When Invoked
- dependencies
- academic-calendar.test.ts
- CRITICAL RULES - MUST FOLLOW
- graphify reference: extra exports and benchmark
- 20260726_001_encrypt_profile_pii_with_vault_key.sql
- Frontend Design
- 20260718_005_project_workspace.sql
- graphify reference: extra exports and benchmark
- graphify reference: query, path, explain
- AnnouncementsTab.tsx
- 20260718_003_course_workspace.sql
- DevSched
- Open Source Product References
- mock-data-removal.test.ts
- DevSched Data-Gathering Readiness Checklist
- Admin Frontends
- Help.tsx
- tsconfig.json
- Shared Components
- Core Tokens
- Navigation
- graphify reference: query, path, explain
- DevSched Readiness Tasks
- DevSched Readiness Roadmap
- CourseWorkspace.tsx
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- CLAUDE.md
- .claude/CLAUDE.md
- .claude/skills/graphify/references/extraction-spec.md
- course-workspace.test.ts
- project-workspace.test.ts
- admin-oversight.test.ts

## God Nodes (most connected - your core abstractions)
1. `useAuth()` - 39 edges
2. `supabase` - 31 edges
3. `compilerOptions` - 20 edges
4. `getProfiles()` - 16 edges
5. `compilerOptions` - 16 edges
6. `Route Designs` - 16 edges
7. `DevSched Design System` - 15 edges
8. `DevSched Data-Gathering Readiness Checklist` - 14 edges
9. `What You Must Do When Invoked` - 12 edges
10. `DevSched` - 12 edges

## Surprising Connections (you probably didn't know these)
- `OverviewTab()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/admin/OverviewTab.tsx → src/pages/Calendar.tsx
- `Progress()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/Progress.tsx → src/hooks/useAuth.ts
- `AdminDashboard()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/AdminDashboard.tsx → src/pages/Calendar.tsx
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `AcademicCalendar()` --calls--> `useAuth()`  [EXTRACTED]
  src/components/AcademicCalendar.tsx → src/hooks/useAuth.ts

## Import Cycles
- None detected.

## Communities (58 total, 12 thin omitted)

### Community 0 - "Dashboard.tsx"
Cohesion: 0.08
Nodes (32): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), compareEntries(), EVENT_TYPES, formatKey(), LEGEND_LABELS (+24 more)

### Community 1 - "Route Designs"
Cohesion: 0.12
Nodes (16): `/auth`, `/courses/:courseId`, `/projects/:projectId`, Route Designs, Student `/calendar`, Student `/courses`, Student `/dashboard`, Student `/help` (+8 more)

### Community 2 - "devDependencies"
Cohesion: 0.05
Nodes (41): esbuild, eslint, @eslint/js, eslint-plugin-jsx-a11y, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom (+33 more)

### Community 3 - "App.tsx"
Cohesion: 0.09
Nodes (19): AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, Help, InstructorDashboard (+11 more)

### Community 4 - "useNotifications.ts"
Cohesion: 0.11
Nodes (23): AppNotification, ChangeListener, changeListeners, getCurrentUserId(), NotificationInsertPayload, NotificationReadRow, NotificationType, notifyOthers() (+15 more)

### Community 5 - "Component Catalogue"
Cohesion: 0.16
Nodes (11): CalendarSkeleton(), CardSkeleton(), DashboardSkeleton(), KanbanSkeleton(), TableSkeleton(), EnrollmentRow, OverviewRow, SectionRow (+3 more)

### Community 6 - "What You Must Do When Invoked"
Cohesion: 0.23
Nodes (9): RFC-4180, CalendarTab(), formatDate(), formatDateTime(), ScheduleTab(), ScheduleTabProps, CALENDAR_EVENT_TYPES, ImportResult (+1 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (26): DOM, src, vite/client, compilerOptions, allowImportingTsExtensions, baseUrl, erasableSyntaxOnly, ignoreDeprecations (+18 more)

### Community 8 - "opencode.json"
Cohesion: 0.17
Nodes (11): Skeleton(), AdminDashboard(), Calendar(), DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab() (+3 more)

### Community 9 - "profiles"
Cohesion: 0.27
Nodes (8): App(), applyDarkMode(), defaults, Preferences(), initDarkMode(), loadSettings(), persistSettings(), Setting

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 11 - "ProjectWorkspace.tsx"
Cohesion: 0.08
Nodes (29): BoardColumn, BoardTask, Props, RealtimeEvent, RealtimeRefreshSubscription, useRealtimeRefresh(), UseRealtimeRefreshOptions, boardColumns (+21 more)

### Community 12 - "Layout.tsx"
Cohesion: 0.07
Nodes (30): AuthLoadingProps, DEFAULT_MESSAGES, DevSchedIcon(), DevSchedIconProps, ACADEMIC_LINKS, ADMIN_LINKS, courseName(), getInitials() (+22 more)

### Community 13 - "useAuth"
Cohesion: 0.15
Nodes (16): IndexRedirect(), Props, ProtectedRoute(), logAuditEvent(), ProfileRole, SessionState, useAuth(), getProfiles() (+8 more)

### Community 14 - "Projects.tsx"
Cohesion: 0.14
Nodes (16): ActivityItem, CourseOption, CourseSectionRef, EnrollmentCourseOptionRow, formatCourseName(), formatCourseOption(), Milestone, ProjectMemberRow (+8 more)

### Community 15 - "components.json"
Cohesion: 0.20
Nodes (10): profileName(), colorCycle, colorMap, Course, Courses(), CourseSectionRow, emptyWorkspaceForm, EnrollmentCourseRow (+2 more)

### Community 16 - "DevSched Design System"
Cohesion: 0.17
Nodes (11): Accessibility, App Shell, DevSched Design System, Implementation Sources, Instructor Frontends, Layout System, Motion, Playwright Coverage (+3 more)

### Community 18 - "AdminDashboard.tsx"
Cohesion: 0.17
Nodes (14): CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm, Enrollment, formatDate(), Profile (+6 more)

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "dependencies"
Cohesion: 0.06
Nodes (34): date-fns, @dnd-kit/core, framer-motion, @hello-pangea/dnd, lucide-react, allowScripts, esbuild@0.28.1, dependencies (+26 more)

### Community 22 - "CRITICAL RULES - MUST FOLLOW"
Cohesion: 0.24
Nodes (10): CourseSection, formatCourseName(), formatDate(), Profile, Project, ProjectMember, ProjectRow, ProjectsOversightTab() (+2 more)

### Community 23 - "graphify reference: extra exports and benchmark"
Cohesion: 0.25
Nodes (5): CalendarTab(), EnrollmentRow, SectionRow, Student, TaskRow

### Community 24 - "20260726_001_encrypt_profile_pii_with_vault_key.sql"
Cohesion: 0.32
Nodes (4): supabase, AuditLog, OverviewTab(), OverviewTabProps

### Community 25 - "Frontend Design"
Cohesion: 0.38
Nodes (5): courseName(), Profile(), SECTION_OPTIONS, sectionSelectValue(), StudentSectionRow

### Community 26 - "20260718_005_project_workspace.sql"
Cohesion: 0.53
Nodes (4): DecryptedProfile, getAdminProfiles(), ProfileRow, UsersTab()

### Community 27 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 28 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (4): GroupProject, ProjectMemberRow, ProjectRow, TaskStatusRow

### Community 29 - "AnnouncementsTab.tsx"
Cohesion: 0.11
Nodes (18): announcementsService, NotificationInsert, projectMembersService, projectsService, tasksService, TaskUpdatePayload, Announcement, ANNOUNCEMENT_TYPES (+10 more)

### Community 30 - "20260718_003_course_workspace.sql"
Cohesion: 0.50
Nodes (4): ListSkeleton(), formatSize(), Resources(), UploadedFile

### Community 35 - "DevSched"
Cohesion: 0.12
Nodes (15): Administrator, Core Roles, Data-Gathering Readiness, Design System, DevSched, Getting Started, Instructor, Main Modules (+7 more)

### Community 36 - "Open Source Product References"
Cohesion: 0.40
Nodes (4): Classroom Reference: ClassroomIO, DevSched Direction, Open Source Product References, Project Tracking Reference: Plane

### Community 42 - "DevSched Data-Gathering Readiness Checklist"
Cohesion: 0.13
Nodes (14): Admin Workflow Script, Backend/Security Checks, Bug Severity Rules, Critical Pass Criteria, Demo Accounts, DevSched Data-Gathering Readiness Checklist, Freeze Rule, Goal (+6 more)

### Community 43 - "Admin Frontends"
Cohesion: 0.22
Nodes (9): Admin Announcements, Admin Audit Log, Admin Calendar, Admin Class Schedules, Admin Course Oversight, Admin Frontends, Admin Overview, Admin Project Oversight (+1 more)

### Community 46 - "Shared Components"
Cohesion: 0.25
Nodes (8): Buttons, Cards, Empty States, Inputs, Shared Components, Tables, Tags, Badges, Pills, UX Language

### Community 48 - "Core Tokens"
Cohesion: 0.67
Nodes (3): Core Tokens, Dark Palette, Light Palette

### Community 49 - "Navigation"
Cohesion: 0.67
Nodes (3): Navigation, Role-Specific Nav, Sidebar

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

### Community 59 - "graphify reference: add a URL and watch a folder"
Cohesion: 0.50
Nodes (3): For /graphify add, For --watch, graphify reference: add a URL and watch a folder

### Community 60 - "graphify reference: commit hook and native CLAUDE.md integration"
Cohesion: 0.50
Nodes (3): For git commit hook, For native CLAUDE.md integration, graphify reference: commit hook and native CLAUDE.md integration

### Community 61 - "graphify reference: incremental update and cluster-only"
Cohesion: 0.50
Nodes (3): For --cluster-only, For --update (incremental re-extraction), graphify reference: incremental update and cluster-only

### Community 64 - "CLAUDE.md"
Cohesion: 0.17
Nodes (11): CHANGE / EDIT MODE, CRITICAL RULES - MUST FOLLOW, DATABASE SCHEMA CHANGES, graphify, PLANNING MODE, PONYTAIL / MINIMALISM POLICY, RESPONSES, TESTING (+3 more)

## Knowledge Gaps
- **407 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+402 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `20260726_001_encrypt_profile_pii_with_vault_key.sql` to `Dashboard.tsx`, `useNotifications.ts`, `Component Catalogue`, `What You Must Do When Invoked`, `opencode.json`, `ProjectWorkspace.tsx`, `Layout.tsx`, `useAuth`, `Projects.tsx`, `components.json`, `AdminDashboard.tsx`, `CRITICAL RULES - MUST FOLLOW`, `graphify reference: extra exports and benchmark`, `Frontend Design`, `20260718_005_project_workspace.sql`, `graphify reference: query, path, explain`, `AnnouncementsTab.tsx`, `20260718_003_course_workspace.sql`, `CourseWorkspace.tsx`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `useAuth` to `Dashboard.tsx`, `App.tsx`, `Component Catalogue`, `opencode.json`, `ProjectWorkspace.tsx`, `Layout.tsx`, `Projects.tsx`, `components.json`, `graphify reference: extra exports and benchmark`, `CourseWorkspace.tsx`, `Frontend Design`, `20260718_003_course_workspace.sql`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `dependencies`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _407 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Dashboard.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07948717948717948 - nodes in this community are weakly interconnected._
- **Should `Route Designs` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._