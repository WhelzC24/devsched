# Graph Report - devsched  (2026-08-06)

## Corpus Check
- 197 files · ~115,824 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1192 nodes · 1470 edges · 164 communities (101 shown, 63 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 47 edges (avg confidence: 0.57)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4a347043`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Dashboard.tsx
- DevSched Design System
- devDependencies
- App.tsx
- illustrations/index.tsx
- Projects.tsx
- profiles
- compilerOptions
- Skeleton.tsx
- 20260726_001_encrypt_profile_pii_with_vault_key.sql
- compilerOptions
- ProjectWorkspace.tsx
- useNotifications.ts
- useAuth
- main.tsx
- badges.tsx
- background-patterns/index.tsx
- DevSched Domain Glossary
- empty-state.tsx
- What You Must Do When Invoked
- dependencies
- academic-calendar.test.ts
- AnnouncementsTab.tsx
- 20260718_005_project_workspace.sql
- 20260718_003_course_workspace.sql
- table.tsx
- dropdown.tsx
- avatar.tsx
- CRITICAL RULES - MUST FOLLOW
- AdminDashboard.tsx
- public.prevent_profile_role_escalation
- public.respond_to_leader_transfer_request
- public.project_leader_transfer_requests
- Layout.tsx
- Preferences.tsx
- DevSched
- Open Source Product References
- 20260607_001_tasks_projects_schema.sql
- mock-data-removal.test.ts
- 20260718_006_private_project_owner_trigger.sql
- 20260724_009_restrict_project_task_assignees_to_students.sql
- 20260606_001_auth_trigger.sql
- DevSched Data-Gathering Readiness Checklist
- PageTransition.tsx
- Help.tsx
- tsconfig.json
- mcp.json
- public.member_of
- nav-list.tsx
- graphify reference: extra exports and benchmark
- 20260619_001_rls_select_broken_flows.sql
- esbuild
- DevSched Readiness Tasks
- DevSched Readiness Roadmap
- private.is_enrolled_in_section
- CourseWorkspace.tsx
- public.join_course_by_code
- package.json
- button.tsx
- graphify reference: query, path, explain
- nav-account-card.tsx
- is-react-component.ts
- public.projects
- public.project_activity
- project_members
- course-workspace.test.ts
- projects
- tasks
- projects
- project-workspace.test.ts
- tasks
- projects
- projects
- tasks
- tasks
- admin-oversight.test.ts
- public.course_sections
- public.enrollments
- public.tasks
- public.course_sections
- public.tasks
- public.course_sections
- public.projects
- public.course_sections
- public.course_sections
- public.projects
- public.project_members
- scripts
- tooltip.tsx
- featured-icon.tsx
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- untitledui-logo.tsx
- cx.ts
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- nav-button.tsx
- dot-icon.tsx
- jsdom
- use-breakpoint.ts
- eslint-plugin-react-hooks
- eslint-plugin-react-refresh
- globals
- extraction-spec.md
- tailwindcss
- @tailwindcss/vite
- @testing-library/jest-dom
- @testing-library/react
- @types/react-dom
- typescript
- typescript-eslint
- vite
- @vitejs/plugin-react
- vitest

## God Nodes (most connected - your core abstractions)
1. `useAuth()` - 39 edges
2. `supabase` - 32 edges
3. `compilerOptions` - 20 edges
4. `getProfiles()` - 18 edges
5. `compilerOptions` - 16 edges
6. `DevSched Data-Gathering Readiness Checklist` - 14 edges
7. `DevSched Design System` - 13 edges
8. `Route Designs` - 13 edges
9. `AcademicCalendar()` - 12 edges
10. `CRITICAL RULES - MUST FOLLOW` - 12 edges

## Surprising Connections (you probably didn't know these)
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `PriorityMatrix()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/PriorityMatrix.tsx → src/pages/taskContext.ts
- `Tasks()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/Tasks.tsx → src/pages/taskContext.ts
- `AcademicCalendar()` --calls--> `useAuth()`  [EXTRACTED]
  src/components/AcademicCalendar.tsx → src/hooks/useAuth.ts
- `AcademicCalendar()` --calls--> `useTasks()`  [EXTRACTED]
  src/components/AcademicCalendar.tsx → src/hooks/useTasks.ts

## Import Cycles
- None detected.

## Communities (164 total, 63 thin omitted)

### Community 0 - "Dashboard.tsx"
Cohesion: 0.09
Nodes (31): mapCreateOptions(), Task, TaskCreateOptions, TaskPriority, TasksState, TaskStatus, TaskUpdateInput, useTasks() (+23 more)

### Community 1 - "DevSched Design System"
Cohesion: 0.04
Nodes (47): Admin Announcements, Admin Audit Log, Admin Calendar, Admin Class Schedules, Admin Course Oversight, Admin Frontends, Admin Overview, Admin Project Oversight (+39 more)

### Community 2 - "devDependencies"
Cohesion: 0.18
Nodes (11): eslint, @eslint/js, eslint-plugin-jsx-a11y, devDependencies, eslint, @eslint/js, eslint-plugin-jsx-a11y, @types/node (+3 more)

### Community 3 - "App.tsx"
Cohesion: 0.09
Nodes (20): AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, ForgotPassword, Help (+12 more)

### Community 4 - "illustrations/index.tsx"
Cohesion: 0.07
Nodes (14): BoxIllustration(), IllustrationProps, sizes, CloudIllustration(), IllustrationProps, sizes, CreditCardIllustration(), IllustrationProps (+6 more)

### Community 5 - "Projects.tsx"
Cohesion: 0.14
Nodes (16): ActivityItem, CourseOption, CourseSectionRef, EnrollmentCourseOptionRow, formatCourseName(), formatCourseOption(), Milestone, ProjectMemberRow (+8 more)

### Community 6 - "profiles"
Cohesion: 0.11
Nodes (19): course_sections, enrollments, institutional_events, profiles, profiles_updated_at, set_profiles_updated_at(), auth.users, institutional_events (+11 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (26): DOM, src, vite/client, compilerOptions, allowImportingTsExtensions, baseUrl, erasableSyntaxOnly, ignoreDeprecations (+18 more)

### Community 8 - "Skeleton.tsx"
Cohesion: 0.16
Nodes (12): CalendarSkeleton(), CardSkeleton(), DashboardSkeleton(), KanbanSkeleton(), Skeleton(), DeadlineEntry, formatDate(), InstitutionalEventRow (+4 more)

### Community 9 - "20260726_001_encrypt_profile_pii_with_vault_key.sql"
Cohesion: 0.18
Nodes (7): private.encrypt_profiles_pii_on_write, private.profile_pii_key(), profiles_encrypt_pii_on_write, public.get_admin_profiles_decrypted(), public.get_profiles_decrypted(), public.profiles, vault.decrypted_secrets

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 11 - "ProjectWorkspace.tsx"
Cohesion: 0.09
Nodes (26): BoardColumn, BoardTask, ProjectBoard(), Props, boardColumns, courseName(), CourseSection, EnrollmentStudentRow (+18 more)

### Community 12 - "useNotifications.ts"
Cohesion: 0.10
Nodes (25): ListSkeleton(), TabTransition(), AppNotification, ChangeListener, changeListeners, getCurrentUserId(), NotificationInsertPayload, NotificationReadRow (+17 more)

### Community 13 - "useAuth"
Cohesion: 0.06
Nodes (57): Props, ProtectedRoute(), logAuditEvent(), ProfileRole, SessionState, useAuth(), DecryptedProfile, getAdminProfiles() (+49 more)

### Community 14 - "main.tsx"
Cohesion: 0.47
Nodes (4): App(), theme, initDarkMode(), isDarkModeEnabled()

### Community 15 - "badges.tsx"
Cohesion: 0.12
Nodes (21): BadgeColors, BadgeTypeColors, BadgeTypes, BadgeTypeToColorMap, ExtractBadgeKeys, ExtractColorKeys, FlagTypes, IconComponentType (+13 more)

### Community 16 - "background-patterns/index.tsx"
Cohesion: 0.09
Nodes (10): Circle(), sizes, GridCheck(), sizes, Grid(), sizes, BackgroundPatternProps, patterns (+2 more)

### Community 18 - "empty-state.tsx"
Cohesion: 0.08
Nodes (13): AvatarGridProps, AvatarRadiusProps, AvatarRowProps, avatarSlots, EmptyState, FileTypeIconProps, gridStyles, HeaderProps (+5 more)

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "dependencies"
Cohesion: 0.04
Nodes (49): date-fns, @dnd-kit/core, @emotion/react, @emotion/styled, framer-motion, @hello-pangea/dnd, lucide-react, @mui/material (+41 more)

### Community 22 - "AnnouncementsTab.tsx"
Cohesion: 0.11
Nodes (18): announcementsService, NotificationInsert, projectMembersService, projectsService, tasksService, TaskUpdatePayload, Announcement, ANNOUNCEMENT_TYPES (+10 more)

### Community 23 - "20260718_005_project_workspace.sql"
Cohesion: 0.27
Nodes (9): public.add_project_owner_membership, add_project_owner_membership_trigger, private.can_manage_project(), private.is_project_member(), public.project_activity, public.project_comments, public.profiles, public.project_members (+1 more)

### Community 24 - "20260718_003_course_workspace.sql"
Cohesion: 0.27
Nodes (9): public, public.assignment_submissions, public.course_materials, public.course_posts, public.is_enrolled_in_section(), public.course_sections, public.enrollments, public.profiles (+1 more)

### Community 25 - "table.tsx"
Cohesion: 0.11
Nodes (9): Table, TableCard, TableCardHeaderProps, TableCellProps, TableContext, TableHeaderProps, TableHeadProps, TableRootProps (+1 more)

### Community 26 - "dropdown.tsx"
Cohesion: 0.08
Nodes (17): CheckboxBase(), CheckboxBaseProps, CheckboxProps, Dropdown, DropdownItemProps, DropdownMenuProps, DropdownPopoverProps, RadioButtonBase() (+9 more)

### Community 27 - "avatar.tsx"
Cohesion: 0.08
Nodes (20): Avatar(), AvatarProps, AvatarLabelGroupProps, styles, AvatarProfilePhotoProps, styles, tickSizeMap, styles (+12 more)

### Community 28 - "CRITICAL RULES - MUST FOLLOW"
Cohesion: 0.15
Nodes (12): CHANGE / EDIT MODE, CRITICAL RULES - MUST FOLLOW, DATABASE SCHEMA CHANGES, graphify, OMP TOOLING (USE THESE, NOT MANUAL EQUIVALENTS), PLANNING MODE, PONYTAIL / MINIMALISM POLICY, RESPONSES (+4 more)

### Community 29 - "AdminDashboard.tsx"
Cohesion: 0.06
Nodes (36): RFC-4180, AuditLog, AuditLogsTab(), CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm (+28 more)

### Community 30 - "public.prevent_profile_role_escalation"
Cohesion: 0.25
Nodes (5): public.prevent_profile_role_escalation(), public.course_sections, public.profiles, public.project_members, public.projects

### Community 31 - "public.respond_to_leader_transfer_request"
Cohesion: 0.33
Nodes (5): public.project_leader_transfer_requests, public.respond_to_leader_transfer_request(), public.profiles, public.project_members, public.projects

### Community 32 - "public.project_leader_transfer_requests"
Cohesion: 0.47
Nodes (5): public.project_leader_transfer_requests, public.respond_to_leader_transfer_request(), public.profiles, public.project_members, public.projects

### Community 33 - "Layout.tsx"
Cohesion: 0.11
Nodes (18): AuthLoading(), AuthLoadingProps, DEFAULT_MESSAGES, DevSchedIcon(), DevSchedIconProps, ACADEMIC_LINKS, ADMIN_LINKS, courseName() (+10 more)

### Community 34 - "Preferences.tsx"
Cohesion: 0.39
Nodes (6): applyDarkMode(), defaults, Preferences(), loadSettings(), persistSettings(), Setting

### Community 35 - "DevSched"
Cohesion: 0.12
Nodes (15): Administrator, Core Roles, Data-Gathering Readiness, Design System, DevSched, Getting Started, Instructor, Main Modules (+7 more)

### Community 36 - "Open Source Product References"
Cohesion: 0.40
Nodes (4): Classroom Reference: ClassroomIO, DevSched Direction, Open Source Product References, Project Tracking Reference: Plane

### Community 37 - "20260607_001_tasks_projects_schema.sql"
Cohesion: 0.60
Nodes (4): projects_updated_at, set_projects_updated_at(), set_tasks_updated_at(), tasks_updated_at

### Community 42 - "DevSched Data-Gathering Readiness Checklist"
Cohesion: 0.13
Nodes (14): Admin Workflow Script, Backend/Security Checks, Bug Severity Rules, Critical Pass Criteria, Demo Accounts, DevSched Data-Gathering Readiness Checklist, Freeze Rule, Goal (+6 more)

### Community 46 - "mcp.json"
Cohesion: 0.20
Nodes (9): GITHUB_PERSONAL_ACCESS_TOKEN, C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe, C:\Users\WHLZCY\.local\bin\github-mcp-server.exe, npx, @mui/mcp, github, graphify, mui-mcp (+1 more)

### Community 48 - "nav-list.tsx"
Cohesion: 0.31
Nodes (6): NavItemBase(), NavItemBaseProps, styles, NavListProps, NavItemDividerType, NavItemType

### Community 49 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 52 - "DevSched Readiness Tasks"
Cohesion: 0.20
Nodes (9): Active Rules, Current Status, Definition Of Done For A Workflow, DevSched Readiness Tasks, Fixed Blockers, Known Risks To Track, Manual Recheck Items, Next Workflow Passes (+1 more)

### Community 53 - "DevSched Readiness Roadmap"
Cohesion: 0.25
Nodes (7): Change Policy, DevSched Readiness Roadmap, Phase 1: Freeze And Baseline, Phase 2: Student Workflow Rehearsal, Phase 3: Instructor Workflow Rehearsal, Phase 4: Admin Workflow Rehearsal, Phase 5: Final Dress Rehearsal

### Community 55 - "CourseWorkspace.tsx"
Cohesion: 0.05
Nodes (41): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), compareEntries(), EVENT_TYPES, formatKey(), LEGEND_LABELS (+33 more)

### Community 61 - "package.json"
Cohesion: 0.29
Nodes (6): allowScripts, esbuild@0.28.1, name, private, type, version

### Community 62 - "button.tsx"
Cohesion: 0.38
Nodes (5): ButtonProps, CommonProps, LinkProps, Props, styles

### Community 63 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 66 - "is-react-component.ts"
Cohesion: 0.53
Nodes (5): isClassComponent(), isForwardRefComponent(), isFunctionComponent(), isReactComponent(), ReactComponent

### Community 135 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, preview

### Community 138 - "featured-icon.tsx"
Cohesion: 0.40
Nodes (3): FeaturedIconProps, iconsSizes, styles

### Community 139 - "graphify reference: add a URL and watch a folder"
Cohesion: 0.50
Nodes (3): For /graphify add, For --watch, graphify reference: add a URL and watch a folder

### Community 140 - "graphify reference: commit hook and native CLAUDE.md integration"
Cohesion: 0.50
Nodes (3): For git commit hook, For native CLAUDE.md integration, graphify reference: commit hook and native CLAUDE.md integration

### Community 141 - "graphify reference: incremental update and cluster-only"
Cohesion: 0.50
Nodes (3): For --cluster-only, For --update (incremental re-extraction), graphify reference: incremental update and cluster-only

## Knowledge Gaps
- **511 isolated node(s):** `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN`, `npx`, `@mui/mcp` (+506 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **63 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `useAuth` to `Dashboard.tsx`, `Layout.tsx`, `Projects.tsx`, `Skeleton.tsx`, `ProjectWorkspace.tsx`, `useNotifications.ts`, `AnnouncementsTab.tsx`, `CourseWorkspace.tsx`, `AdminDashboard.tsx`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `useAuth` to `Dashboard.tsx`, `Layout.tsx`, `App.tsx`, `Projects.tsx`, `ProjectWorkspace.tsx`, `CourseWorkspace.tsx`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Why does `Circle()` connect `background-patterns/index.tsx` to `Dashboard.tsx`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._
- **What connects `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN` to the rest of the system?**
  _511 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Dashboard.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08534850640113797 - nodes in this community are weakly interconnected._
- **Should `DevSched Design System` be split into smaller, more focused modules?**
  _Cohesion score 0.041666666666666664 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._