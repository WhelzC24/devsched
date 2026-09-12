# Graph Report - devsched  (2026-08-19)

## Corpus Check
- 201 files · ~172,463 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1219 nodes · 1646 edges · 176 communities (127 shown, 49 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.54)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6bd49c2f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Dashboard.tsx
- Route Designs
- devDependencies
- App.tsx
- tooltip.tsx
- Projects.tsx
- profiles
- compilerOptions
- AdminDashboard.tsx
- 20260726_001_encrypt_profile_pii_with_vault_key.sql
- compilerOptions
- ProjectWorkspace.tsx
- useNotifications.ts
- table.tsx
- ProjectsOversightTab.tsx
- Tasks.tsx
- input.tsx
- DevSched Domain Glossary
- Profile.tsx
- What You Must Do When Invoked
- dependencies
- academic-calendar.test.ts
- Auth.tsx
- 20260718_005_project_workspace.sql
- 20260718_003_course_workspace.sql
- StudentTableOverview.tsx
- avatar.tsx
- profilePii.ts
- CRITICAL RULES - MUST FOLLOW
- AnnouncementsTab.tsx
- public.prevent_profile_role_escalation
- public.respond_to_leader_transfer_request
- public.project_leader_transfer_requests
- dropdown.tsx
- CoursesOversightTab.tsx
- DevSched
- Open Source Product References
- 20260607_001_tasks_projects_schema.sql
- mock-data-removal.test.ts
- 20260718_006_private_project_owner_trigger.sql
- 20260724_009_restrict_project_task_assignees_to_students.sql
- 20260606_001_auth_trigger.sql
- DevSched Data-Gathering Readiness Checklist
- DashboardTab.tsx
- Help.tsx
- tsconfig.json
- github
- public.member_of
- checkbox.tsx
- graphify reference: extra exports and benchmark
- 20260619_001_rls_select_broken_flows.sql
- supabase.ts
- DevSched Readiness Tasks
- DevSched Readiness Roadmap
- private.is_enrolled_in_section
- CourseWorkspace.tsx
- public.join_course_by_code
- toggle.tsx
- Courses.tsx
- graphify reference: query, path, explain
- button.tsx
- Skeleton.tsx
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
- vite.config.ts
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
- PriorityMatrix.tsx
- DevSched Design Rationale
- vercel.json
- Layout.tsx
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- admin/ScheduleTab.tsx
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- BottomNav.tsx
- segmented-control.tsx
- dashboardGroupProjects.ts
- Preferences.tsx
- RouteErrorBoundary
- InstallPrompt.tsx
- Foundations
- main.tsx
- Visual Identity
- extraction-spec.md
- Error & Offline States
- PageTransition.tsx
- Patterns
- DevSched Design System
- useAuth
- Shared Components
- accordion.tsx
- index.ts
- StudentsTab.tsx
- useOnlineStatus.ts
- usePushNotifications.ts
- 20260810_004_push_webhook.sql
- 20260810_002_notification_settings.sql
- private.check_due_date_reminders
- public.push_subscriptions
- public.get_push_vault_secret

## God Nodes (most connected - your core abstractions)
1. `useAuth()` - 39 edges
2. `supabase` - 32 edges
3. `DevSched Design System` - 22 edges
4. `compilerOptions` - 20 edges
5. `getProfiles()` - 19 edges
6. `Route Designs` - 18 edges
7. `compilerOptions` - 16 edges
8. `DevSched Data-Gathering Readiness Checklist` - 14 edges
9. `AcademicCalendar()` - 13 edges
10. `DevSched Design Rationale` - 13 edges

## Surprising Connections (you probably didn't know these)
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `SidebarLink_()` --calls--> `resolveNavTo()`  [EXTRACTED]
  src/components/Layout.tsx → src/components/navConfig.ts
- `PriorityMatrix()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/PriorityMatrix.tsx → src/pages/taskContext.ts
- `TaskCardBody()` --calls--> `taskContextLabel()`  [EXTRACTED]
  src/pages/Tasks.tsx → src/pages/taskContext.ts
- `Tasks()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/Tasks.tsx → src/pages/taskContext.ts

## Import Cycles
- None detected.

## Communities (176 total, 49 thin omitted)

### Community 0 - "Dashboard.tsx"
Cohesion: 0.33
Nodes (8): getCurrentProfile(), Dashboard(), daysFromToday(), InstitutionEvent, isOpenTask(), taskAction(), TaskContextInput, taskContextLabel()

### Community 1 - "Route Designs"
Cohesion: 0.11
Nodes (18): <a id="route-auth"></a>`/auth`, <a id="route-calendar"></a>Student `/calendar`, <a id="route-course-workspace"></a>`/courses/:courseId`, <a id="route-courses"></a>Student `/courses`, <a id="route-dashboard"></a>Student `/dashboard`, <a id="route-forgot-password"></a>`/auth/forgot-password`, <a id="route-help"></a>Student `/help`, <a id="route-notifications"></a>Student `/notifications` (+10 more)

### Community 2 - "devDependencies"
Cohesion: 0.05
Nodes (39): esbuild, eslint, @eslint/js, eslint-plugin-jsx-a11y, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom (+31 more)

### Community 3 - "App.tsx"
Cohesion: 0.07
Nodes (24): AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, ForgotPassword, Help (+16 more)

### Community 4 - "tooltip.tsx"
Cohesion: 0.22
Nodes (6): placementClass, TooltipButtonProps, TooltipProps, TooltipTriggerContext, TooltipTriggerContextValue, TooltipTriggerProps

### Community 5 - "Projects.tsx"
Cohesion: 0.11
Nodes (22): Modal(), ModalProps, Select(), SelectItem(), SelectItemProps, SelectProps, buildProjectSummary(), clamp2 (+14 more)

### Community 6 - "profiles"
Cohesion: 0.11
Nodes (19): course_sections, enrollments, institutional_events, profiles, profiles_updated_at, set_profiles_updated_at(), auth.users, institutional_events (+11 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (28): DOM, src, vite/client, vite-plugin-pwa/client, vite-plugin-pwa/react, compilerOptions, allowImportingTsExtensions, baseUrl (+20 more)

### Community 8 - "AdminDashboard.tsx"
Cohesion: 0.20
Nodes (7): RFC-4180, TabTransition(), MetricCard, OverviewTab(), OverviewTabProps, CALENDAR_EVENT_TYPES, LiveEvent

### Community 9 - "20260726_001_encrypt_profile_pii_with_vault_key.sql"
Cohesion: 0.18
Nodes (7): private.encrypt_profiles_pii_on_write, private.profile_pii_key(), profiles_encrypt_pii_on_write, public.get_admin_profiles_decrypted(), public.get_profiles_decrypted(), public.profiles, vault.decrypted_secrets

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 11 - "ProjectWorkspace.tsx"
Cohesion: 0.11
Nodes (24): boardColumns, clamp2, courseName(), CourseSection, deriveProjectStatus(), EnrollmentStudentRow, formatDate(), formatDateTime() (+16 more)

### Community 12 - "useNotifications.ts"
Cohesion: 0.12
Nodes (23): AppNotification, ChangeListener, changeListeners, getCurrentUserId(), NotificationInsertPayload, NotificationReadRow, NotificationType, notifyOthers() (+15 more)

### Community 13 - "table.tsx"
Cohesion: 0.12
Nodes (11): Pagination(), PaginationProps, Table, TableCellProps, TableContext, TableHeadProps, TableRootProps, TableRowProps (+3 more)

### Community 14 - "ProjectsOversightTab.tsx"
Cohesion: 0.24
Nodes (10): CourseSection, formatCourseName(), formatDate(), Profile, Project, ProjectMember, ProjectRow, ProjectsOversightTab() (+2 more)

### Community 15 - "Tasks.tsx"
Cohesion: 0.05
Nodes (42): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), compareEntries(), DraggableChip(), DroppableDay(), EVENT_TYPES (+34 more)

### Community 16 - "input.tsx"
Cohesion: 0.22
Nodes (7): HintText(), HintTextProps, Input(), InputBaseProps, InputProps, Label(), LabelProps

### Community 18 - "Profile.tsx"
Cohesion: 0.28
Nodes (7): AVATAR_BG, courseName(), Profile(), SECTION_OPTIONS, sectionSelectValue(), StudentSectionRow, YEAR_OPTIONS

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "dependencies"
Cohesion: 0.05
Nodes (40): bootstrap, date-fns, @dnd-kit/core, @fontsource/kodchasan, framer-motion, lucide-react, allowScripts, esbuild@0.28.1 (+32 more)

### Community 22 - "Auth.tsx"
Cohesion: 0.18
Nodes (11): AuthLoading(), AuthLoadingProps, DEFAULT_MESSAGES, DevSchedIcon(), DevSchedIconProps, consumeOAuthRedirectError(), Auth(), authCardStyle (+3 more)

### Community 23 - "20260718_005_project_workspace.sql"
Cohesion: 0.27
Nodes (9): public.add_project_owner_membership, add_project_owner_membership_trigger, private.can_manage_project(), private.is_project_member(), public.project_activity, public.project_comments, public.profiles, public.project_members (+1 more)

### Community 24 - "20260718_003_course_workspace.sql"
Cohesion: 0.27
Nodes (9): public, public.assignment_submissions, public.course_materials, public.course_posts, public.is_enrolled_in_section(), public.course_sections, public.enrollments, public.profiles (+1 more)

### Community 25 - "StudentTableOverview.tsx"
Cohesion: 0.11
Nodes (18): closeIsWhiteVariant, colorClasses, dotClasses, Pill(), PillColor, PillProps, sizeClasses, fillColors (+10 more)

### Community 26 - "avatar.tsx"
Cohesion: 0.18
Nodes (9): Avatar(), AvatarProps, AvatarSizeSpec, AvatarStack(), AvatarStackMember, AvatarStackProps, sizes, statusColors (+1 more)

### Community 27 - "profilePii.ts"
Cohesion: 0.42
Nodes (7): DecryptedProfile, getAdminProfiles(), departmentLabel(), ProfileRow, SortState, sortValue(), UsersTab()

### Community 28 - "CRITICAL RULES - MUST FOLLOW"
Cohesion: 0.15
Nodes (12): CHANGE / EDIT MODE, CRITICAL RULES - MUST FOLLOW, DATABASE SCHEMA CHANGES, graphify, OMP TOOLING (USE THESE, NOT MANUAL EQUIVALENTS), PLANNING MODE, PONYTAIL / MINIMALISM POLICY, RESPONSES (+4 more)

### Community 29 - "AnnouncementsTab.tsx"
Cohesion: 0.19
Nodes (12): announcementsService, Announcement, ANNOUNCEMENT_TYPES, AnnouncementAudience, AnnouncementsTab(), AnnouncementType, audienceLabels, isAnnouncementType() (+4 more)

### Community 30 - "public.prevent_profile_role_escalation"
Cohesion: 0.25
Nodes (5): public.prevent_profile_role_escalation(), public.course_sections, public.profiles, public.project_members, public.projects

### Community 31 - "public.respond_to_leader_transfer_request"
Cohesion: 0.33
Nodes (5): public.project_leader_transfer_requests, public.respond_to_leader_transfer_request(), public.profiles, public.project_members, public.projects

### Community 32 - "public.project_leader_transfer_requests"
Cohesion: 0.47
Nodes (5): public.project_leader_transfer_requests, public.respond_to_leader_transfer_request(), public.profiles, public.project_members, public.projects

### Community 33 - "dropdown.tsx"
Cohesion: 0.11
Nodes (16): Dropdown, DropdownContext, DropdownContextValue, DropdownItem(), DropdownItemProps, DropdownMenuContext, DropdownMenuContextValue, DropdownMenuProps (+8 more)

### Community 34 - "CoursesOversightTab.tsx"
Cohesion: 0.17
Nodes (14): CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm, Enrollment, formatDate(), Profile (+6 more)

### Community 35 - "DevSched"
Cohesion: 0.11
Nodes (18): Administrator, Core Roles, Data-Gathering Readiness, Deployment, Design System, DevSched, Getting Started, Hostinger / cPanel (FTP) (+10 more)

### Community 36 - "Open Source Product References"
Cohesion: 0.40
Nodes (4): Classroom Reference: ClassroomIO, DevSched Direction, Open Source Product References, Project Tracking Reference: Plane

### Community 37 - "20260607_001_tasks_projects_schema.sql"
Cohesion: 0.60
Nodes (4): projects_updated_at, set_projects_updated_at(), set_tasks_updated_at(), tasks_updated_at

### Community 42 - "DevSched Data-Gathering Readiness Checklist"
Cohesion: 0.13
Nodes (14): Admin Workflow Script, Backend/Security Checks, Bug Severity Rules, Critical Pass Criteria, Demo Accounts, DevSched Data-Gathering Readiness Checklist, Freeze Rule, Goal (+6 more)

### Community 43 - "DashboardTab.tsx"
Cohesion: 0.16
Nodes (15): Skeleton(), getProfiles(), BottleneckInfo, BottleneckTask, DashboardStat, DashboardTab(), GroupProject, GroupProjectsOverview() (+7 more)

### Community 46 - "github"
Cohesion: 0.33
Nodes (5): GITHUB_PERSONAL_ACCESS_TOKEN, C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe, C:\Users\WHLZCY\.local\bin\github-mcp-server.exe, github, graphify

### Community 49 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 51 - "supabase.ts"
Cohesion: 0.22
Nodes (9): NotificationInsert, supabase, DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab(), WEEKDAY_NAMES (+1 more)

### Community 52 - "DevSched Readiness Tasks"
Cohesion: 0.20
Nodes (9): Active Rules, Current Status, Definition Of Done For A Workflow, DevSched Readiness Tasks, Fixed Blockers, Known Risks To Track, Manual Recheck Items, Next Workflow Passes (+1 more)

### Community 53 - "DevSched Readiness Roadmap"
Cohesion: 0.25
Nodes (7): Change Policy, DevSched Readiness Roadmap, Phase 1: Freeze And Baseline, Phase 2: Student Workflow Rehearsal, Phase 3: Instructor Workflow Rehearsal, Phase 4: Admin Workflow Rehearsal, Phase 5: Final Dress Rehearsal

### Community 55 - "CourseWorkspace.tsx"
Cohesion: 0.09
Nodes (27): RealtimeEvent, RealtimeRefreshSubscription, useRealtimeRefresh(), UseRealtimeRefreshOptions, AssignmentForm, AssignmentSubmission, CourseMaterial, CoursePost (+19 more)

### Community 62 - "Courses.tsx"
Cohesion: 0.20
Nodes (11): profileName(), colorCycle, Course, CourseColor, Courses(), CourseSectionRow, emptyWorkspaceForm, EnrollmentCourseRow (+3 more)

### Community 63 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 64 - "button.tsx"
Cohesion: 0.22
Nodes (10): Button(), ButtonColor, ButtonProps, ButtonSize, colorClasses, CommonProps, gapClasses, LinkProps (+2 more)

### Community 65 - "Skeleton.tsx"
Cohesion: 0.24
Nodes (9): CalendarSkeleton(), CardSkeleton(), cardSurface, KanbanSkeleton(), ListSkeleton(), categorize(), formatSize(), Resources() (+1 more)

### Community 66 - "is-react-component.ts"
Cohesion: 0.53
Nodes (5): isClassComponent(), isForwardRefComponent(), isFunctionComponent(), isReactComponent(), ReactComponent

### Community 135 - "PriorityMatrix.tsx"
Cohesion: 0.20
Nodes (10): Card(), CardProps, variantStyles, classifyTask(), daysUntil(), PriorityMatrix(), QuadrantDef, quadrantDefs (+2 more)

### Community 136 - "DevSched Design Rationale"
Cohesion: 0.07
Nodes (27): Borders, Button, Card, Checkbox and Toggle, Component sourcing, DevSched Design Rationale, Elevation, Focus ring (+19 more)

### Community 137 - "vercel.json"
Cohesion: 0.33
Nodes (5): buildCommand, headers, outputDirectory, rewrites, $schema

### Community 138 - "Layout.tsx"
Cohesion: 0.14
Nodes (13): ACADEMIC_LINKS, ADMIN_LINKS, courseName(), CourseSection, getInitials(), INSTRUCTOR_LINKS, Layout(), MAIN_LINKS (+5 more)

### Community 139 - "graphify reference: add a URL and watch a folder"
Cohesion: 0.50
Nodes (3): For /graphify add, For --watch, graphify reference: add a URL and watch a folder

### Community 140 - "graphify reference: commit hook and native CLAUDE.md integration"
Cohesion: 0.50
Nodes (3): For git commit hook, For native CLAUDE.md integration, graphify reference: commit hook and native CLAUDE.md integration

### Community 141 - "graphify reference: incremental update and cluster-only"
Cohesion: 0.50
Nodes (3): For --cluster-only, For --update (incremental re-extraction), graphify reference: incremental update and cluster-only

### Community 142 - "admin/ScheduleTab.tsx"
Cohesion: 0.53
Nodes (5): formatDate(), formatDateTime(), ScheduleTab(), ScheduleTabProps, ImportResult

### Community 146 - "BottomNav.tsx"
Cohesion: 0.36
Nodes (8): BottomNav(), BottomNavProps, PRIMARY_LINKS, PrimaryLink, getCurrentTab(), resolveNavTo(), Role, ROLE_ACCENT

### Community 147 - "segmented-control.tsx"
Cohesion: 0.50
Nodes (3): SegmentedControl(), SegmentedControlOption, SegmentedControlProps

### Community 148 - "dashboardGroupProjects.ts"
Cohesion: 0.24
Nodes (8): DashboardGroupProject, getDashboardGroupProjects(), progressColor(), ProjectMemberSummaryRow, ProjectSummaryRow, ProjectTaskSummaryRow, projectRoot, testDir

### Community 149 - "Preferences.tsx"
Cohesion: 0.36
Nodes (8): applyDarkMode(), defaults, Preferences(), initDarkMode(), isDarkModeEnabled(), loadSettings(), persistSettings(), Setting

### Community 150 - "RouteErrorBoundary"
Cohesion: 0.25
Nodes (3): RouteErrorBoundary, RouteErrorBoundaryProps, RouteErrorBoundaryState

### Community 151 - "InstallPrompt.tsx"
Cohesion: 0.60
Nodes (4): BeforeInstallPromptEvent, InstallPrompt(), isIos(), isStandalone()

### Community 152 - "Foundations"
Cohesion: 0.50
Nodes (4): Borders, Elevation, Foundations, Radius usage

### Community 154 - "Visual Identity"
Cohesion: 0.67
Nodes (3): Component sourcing, Dark mode, Visual Identity

### Community 156 - "Error & Offline States"
Cohesion: 0.67
Nodes (3): Error boundaries, Error & Offline States, Offline as a component state

### Community 160 - "DevSched Design System"
Cohesion: 0.11
Nodes (18): Admin Frontends, Component States, Deep Links Observed, DevSched Design System, Focus ring, Index, Instructor Frontends, Layout (+10 more)

### Community 171 - "useAuth"
Cohesion: 0.22
Nodes (10): Props, ProtectedRoute(), DashboardSkeleton(), logAuditEvent(), ProfileRole, SessionState, useAuth(), InstructorDashboard() (+2 more)

### Community 173 - "Shared Components"
Cohesion: 0.17
Nodes (12): Button, Card, Checkbox, Input, Modal, Pagination, Pill, Select (+4 more)

### Community 174 - "accordion.tsx"
Cohesion: 0.33
Nodes (3): Accordion, AccordionItemProps, AccordionProps

### Community 178 - "index.ts"
Cohesion: 0.20
Nodes (5): admin, NotificationRecord, NotificationSettingsRow, PushSubscriptionRow, WebhookPayload

### Community 179 - "StudentsTab.tsx"
Cohesion: 0.23
Nodes (10): SortableHead(), SortableHeadProps, nextSortState(), SortDirection, SortState, EnrollmentRow, SectionRow, SortColumn (+2 more)

### Community 181 - "useOnlineStatus.ts"
Cohesion: 0.83
Nodes (3): getSnapshot(), subscribe(), useOnlineStatus()

### Community 184 - "usePushNotifications.ts"
Cohesion: 0.39
Nodes (7): getPermission(), isPushSupported(), NotificationSettingsRow, PushNotificationSettings, PushNotificationsState, urlBase64ToUint8Array(), usePushNotifications()

### Community 186 - "20260810_004_push_webhook.sql"
Cohesion: 0.33
Nodes (4): private.notify_push_webhook, notifications_push_webhook, private.push_webhook_secret(), vault.decrypted_secrets

### Community 190 - "private.check_due_date_reminders"
Cohesion: 0.83
Nodes (3): private.check_due_date_reminders(), private.task_reminder_log, public.tasks

## Knowledge Gaps
- **538 isolated node(s):** `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN`, `name`, `private` (+533 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **49 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useAuth()` connect `useAuth` to `Dashboard.tsx`, `Skeleton.tsx`, `App.tsx`, `Projects.tsx`, `Layout.tsx`, `DashboardTab.tsx`, `ProjectWorkspace.tsx`, `Tasks.tsx`, `Profile.tsx`, `StudentsTab.tsx`, `supabase.ts`, `CourseWorkspace.tsx`, `StudentTableOverview.tsx`, `Courses.tsx`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Why does `supabase` connect `supabase.ts` to `Dashboard.tsx`, `Projects.tsx`, `AdminDashboard.tsx`, `Layout.tsx`, `ProjectWorkspace.tsx`, `useNotifications.ts`, `table.tsx`, `ProjectsOversightTab.tsx`, `Tasks.tsx`, `Profile.tsx`, `Auth.tsx`, `StudentTableOverview.tsx`, `profilePii.ts`, `CoursesOversightTab.tsx`, `useAuth`, `DashboardTab.tsx`, `StudentsTab.tsx`, `CourseWorkspace.tsx`, `Courses.tsx`, `Skeleton.tsx`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Why does `RouteErrorBoundary` connect `RouteErrorBoundary` to `App.tsx`?**
  _High betweenness centrality (0.006) - this node is a cross-community bridge._
- **What connects `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN` to the rest of the system?**
  _538 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Route Designs` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07056451612903226 - nodes in this community are weakly interconnected._