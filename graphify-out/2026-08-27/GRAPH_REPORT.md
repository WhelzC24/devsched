# Graph Report - devsched  (2026-08-27)

## Corpus Check
- 204 files · ~179,024 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1243 nodes · 1693 edges · 181 communities (131 shown, 50 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.54)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e2777634`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Resources.tsx
- Route Designs
- devDependencies
- App.tsx
- tooltip.tsx
- Projects.tsx
- profiles
- compilerOptions
- Tasks.tsx
- 20260726_001_encrypt_profile_pii_with_vault_key.sql
- compilerOptions
- ProjectWorkspace.tsx
- useNotifications.ts
- CoursesOversightTab.tsx
- useAuth
- avatar.tsx
- input.tsx
- avatars.ts
- What You Must Do When Invoked
- dependencies
- academic-calendar.test.ts
- Layout.tsx
- 20260718_005_project_workspace.sql
- 20260718_003_course_workspace.sql
- CourseWorkspace.tsx
- Skeleton.tsx
- AdminDashboard.tsx
- DevSched — Repository instructions
- AnnouncementsTab.tsx
- public.prevent_profile_role_escalation
- public.respond_to_leader_transfer_request
- public.project_leader_transfer_requests
- dropdown.tsx
- PriorityMatrix.tsx
- DevSched
- Open Source Product References
- 20260607_001_tasks_projects_schema.sql
- mock-data-removal.test.ts
- 20260718_006_private_project_owner_trigger.sql
- 20260724_009_restrict_project_task_assignees_to_students.sql
- 20260606_001_auth_trigger.sql
- DevSched Data-Gathering Readiness Checklist
- supabase.ts
- Help.tsx
- tsconfig.json
- github
- public.member_of
- checkbox.tsx
- graphify reference: extra exports and benchmark
- 20260619_001_rls_select_broken_flows.sql
- dashboardGroupProjects.ts
- Courses.tsx
- Dashboard.tsx
- private.is_enrolled_in_section
- ProjectsOversightTab.tsx
- public.join_course_by_code
- toggle.tsx
- UsersTab.tsx
- graphify reference: query, path, explain
- button.tsx
- instructor/ScheduleTab.tsx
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
- DevSched — Product Specification
- DevSched Design Rationale
- vercel.json
- AuditLogsTab.tsx
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- RouteErrorBoundary
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- Profile.tsx
- admin/ScheduleTab.tsx
- InstallPrompt.tsx
- Preferences.tsx
- Core Roles
- main.tsx
- Foundations
- PageTransition.tsx
- Visual Identity
- extraction-spec.md
- Error & Offline States
- ProtectedRoute.tsx
- Patterns
- StudentTableOverview.tsx
- DevSched Design System
- table.tsx
- Invariants
- 20260826_002_profiles_avatar_url_rpc.sql
- DevSched Domain Glossary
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
1. `useAuth()` - 40 edges
2. `supabase` - 33 edges
3. `DevSched Design System` - 22 edges
4. `getProfiles()` - 21 edges
5. `compilerOptions` - 20 edges
6. `Route Designs` - 18 edges
7. `compilerOptions` - 16 edges
8. `DevSched Data-Gathering Readiness Checklist` - 14 edges
9. `AcademicCalendar()` - 13 edges
10. `DevSched Design Rationale` - 13 edges

## Surprising Connections (you probably didn't know these)
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `Progress()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/Progress.tsx → src/hooks/useAuth.ts
- `TaskCardBody()` --calls--> `taskContextLabel()`  [EXTRACTED]
  src/pages/Tasks.tsx → src/pages/taskContext.ts
- `AcademicCalendar()` --calls--> `useAuth()`  [EXTRACTED]
  src/components/AcademicCalendar.tsx → src/hooks/useAuth.ts
- `AcademicCalendar()` --calls--> `useTasks()`  [EXTRACTED]
  src/components/AcademicCalendar.tsx → src/hooks/useTasks.ts

## Import Cycles
- None detected.

## Communities (181 total, 50 thin omitted)

### Community 0 - "Resources.tsx"
Cohesion: 0.47
Nodes (4): categorize(), formatSize(), Resources(), UploadedFile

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
Cohesion: 0.13
Nodes (20): Select(), SelectItem(), SelectItemProps, SelectProps, buildProjectSummary(), clamp2, CourseOption, CourseSectionRef (+12 more)

### Community 6 - "profiles"
Cohesion: 0.11
Nodes (19): course_sections, enrollments, institutional_events, profiles, profiles_updated_at, set_profiles_updated_at(), auth.users, institutional_events (+11 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (28): DOM, src, vite/client, vite-plugin-pwa/client, vite-plugin-pwa/react, compilerOptions, allowImportingTsExtensions, baseUrl (+20 more)

### Community 8 - "Tasks.tsx"
Cohesion: 0.10
Nodes (18): Modal(), ModalProps, Textarea(), TextareaBaseProps, TextareaProps, mapCreateOptions(), Task, TaskCreateOptions (+10 more)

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
Cohesion: 0.10
Nodes (25): ListSkeleton(), TabTransition(), AppNotification, ChangeListener, changeListeners, getCurrentUserId(), NotificationInsertPayload, NotificationReadRow (+17 more)

### Community 13 - "CoursesOversightTab.tsx"
Cohesion: 0.17
Nodes (14): CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm, Enrollment, formatDate(), Profile (+6 more)

### Community 14 - "useAuth"
Cohesion: 0.26
Nodes (8): logAuditEvent(), ProfileRole, SessionState, useAuth(), CalendarTab(), DashboardTab(), StudentsTab(), InstructorDashboard()

### Community 15 - "avatar.tsx"
Cohesion: 0.18
Nodes (9): Avatar(), AvatarProps, AvatarSizeSpec, AvatarStack(), AvatarStackMember, AvatarStackProps, sizes, statusColors (+1 more)

### Community 16 - "input.tsx"
Cohesion: 0.22
Nodes (7): HintText(), HintTextProps, Input(), InputBaseProps, InputProps, Label(), LabelProps

### Community 18 - "avatars.ts"
Cohesion: 0.29
Nodes (11): ProfilePictureField(), ProfilePictureFieldProps, ACCEPT_ATTRIBUTE, ACCEPTED_AVATAR_TYPES, FILE_EXTENSIONS, importProviderAvatar(), MAX_AVATAR_BYTES, removeAvatar() (+3 more)

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "dependencies"
Cohesion: 0.05
Nodes (40): bootstrap, date-fns, @dnd-kit/core, @fontsource/kodchasan, framer-motion, lucide-react, allowScripts, esbuild@0.28.1 (+32 more)

### Community 22 - "Layout.tsx"
Cohesion: 0.07
Nodes (32): AuthLoading(), AuthLoadingProps, DEFAULT_MESSAGES, BottomNav(), BottomNavProps, PRIMARY_LINKS, PrimaryLink, DevSchedIcon() (+24 more)

### Community 23 - "20260718_005_project_workspace.sql"
Cohesion: 0.27
Nodes (9): public.add_project_owner_membership, add_project_owner_membership_trigger, private.can_manage_project(), private.is_project_member(), public.project_activity, public.project_comments, public.profiles, public.project_members (+1 more)

### Community 24 - "20260718_003_course_workspace.sql"
Cohesion: 0.27
Nodes (9): public, public.assignment_submissions, public.course_materials, public.course_posts, public.is_enrolled_in_section(), public.course_sections, public.enrollments, public.profiles (+1 more)

### Community 25 - "CourseWorkspace.tsx"
Cohesion: 0.05
Nodes (49): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), compareEntries(), DraggableChip(), DroppableDay(), EVENT_TYPES (+41 more)

### Community 26 - "Skeleton.tsx"
Cohesion: 0.25
Nodes (7): CalendarSkeleton(), CardSkeleton(), cardSurface, DashboardSkeleton(), KanbanSkeleton(), Progress(), TaskCounts

### Community 27 - "AdminDashboard.tsx"
Cohesion: 0.20
Nodes (7): RFC-4180, CalendarTab(), MetricCard, OverviewTab(), OverviewTabProps, CALENDAR_EVENT_TYPES, LiveEvent

### Community 28 - "DevSched — Repository instructions"
Cohesion: 0.18
Nodes (11): Before editing, Command execution, Database, DevSched — Repository instructions, Documentation routing, Editing, Maintenance, Operating principles (+3 more)

### Community 29 - "AnnouncementsTab.tsx"
Cohesion: 0.17
Nodes (13): announcementsService, NotificationInsert, Announcement, ANNOUNCEMENT_TYPES, AnnouncementAudience, AnnouncementsTab(), AnnouncementType, audienceLabels (+5 more)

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

### Community 34 - "PriorityMatrix.tsx"
Cohesion: 0.15
Nodes (12): SegmentedControl(), SegmentedControlOption, SegmentedControlProps, Card(), CardProps, variantStyles, classifyTask(), daysUntil() (+4 more)

### Community 35 - "DevSched"
Cohesion: 0.15
Nodes (13): Deployment, Design System, DevSched, Getting Started, Hostinger / cPanel (FTP), Main Modules, Repository Notes, Security And Data Model (+5 more)

### Community 36 - "Open Source Product References"
Cohesion: 0.40
Nodes (4): Classroom Reference: ClassroomIO, DevSched Direction, Open Source Product References, Project Tracking Reference: Plane

### Community 37 - "20260607_001_tasks_projects_schema.sql"
Cohesion: 0.60
Nodes (4): projects_updated_at, set_projects_updated_at(), set_tasks_updated_at(), tasks_updated_at

### Community 42 - "DevSched Data-Gathering Readiness Checklist"
Cohesion: 0.14
Nodes (14): Admin Workflow Script, Backend/Security Checks, Bug Severity Rules, Critical Pass Criteria, Demo Accounts, DevSched Data-Gathering Readiness Checklist, Freeze Rule, Goal (+6 more)

### Community 43 - "supabase.ts"
Cohesion: 0.18
Nodes (15): Skeleton(), getProfiles(), supabase, BottleneckInfo, BottleneckTask, DashboardStat, GroupProject, GroupProjectsOverview() (+7 more)

### Community 46 - "github"
Cohesion: 0.33
Nodes (5): GITHUB_PERSONAL_ACCESS_TOKEN, C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe, C:\Users\WHLZCY\.local\bin\github-mcp-server.exe, github, graphify

### Community 49 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 51 - "dashboardGroupProjects.ts"
Cohesion: 0.20
Nodes (10): DashboardGroupProject, DashboardMemberFace, DashboardMemberProfile, getDashboardGroupProjects(), progressColor(), ProjectMemberSummaryRow, ProjectSummaryRow, ProjectTaskSummaryRow (+2 more)

### Community 52 - "Courses.tsx"
Cohesion: 0.20
Nodes (11): profileName(), colorCycle, Course, CourseColor, Courses(), CourseSectionRow, emptyWorkspaceForm, EnrollmentCourseRow (+3 more)

### Community 53 - "Dashboard.tsx"
Cohesion: 0.27
Nodes (11): useTasks(), getCurrentProfile(), Dashboard(), daysFromToday(), InstitutionEvent, isOpenTask(), taskAction(), PriorityMatrix() (+3 more)

### Community 55 - "ProjectsOversightTab.tsx"
Cohesion: 0.24
Nodes (10): CourseSection, formatCourseName(), formatDate(), Profile, Project, ProjectMember, ProjectRow, ProjectsOversightTab() (+2 more)

### Community 62 - "UsersTab.tsx"
Cohesion: 0.43
Nodes (7): DecryptedProfile, getAdminProfiles(), departmentLabel(), ProfileRow, SortState, sortValue(), UsersTab()

### Community 63 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 64 - "button.tsx"
Cohesion: 0.22
Nodes (10): Button(), ButtonColor, ButtonProps, ButtonSize, colorClasses, CommonProps, gapClasses, LinkProps (+2 more)

### Community 65 - "instructor/ScheduleTab.tsx"
Cohesion: 0.32
Nodes (7): DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab(), WEEKDAY_NAMES, WEEKDAY_ORDER

### Community 66 - "is-react-component.ts"
Cohesion: 0.53
Nodes (5): isClassComponent(), isForwardRefComponent(), isFunctionComponent(), isReactComponent(), ReactComponent

### Community 135 - "DevSched — Product Specification"
Cohesion: 0.17
Nodes (12): Acceptance, Architecture and data flow, Authority, DevSched — Product Specification, In scope, Known limitations, Modules, Out of scope (+4 more)

### Community 136 - "DevSched Design Rationale"
Cohesion: 0.07
Nodes (28): Borders, Button, Card, Checkbox and Toggle, Component sourcing, DevSched Design Rationale, Elevation, Focus ring (+20 more)

### Community 137 - "vercel.json"
Cohesion: 0.33
Nodes (5): buildCommand, headers, outputDirectory, rewrites, $schema

### Community 138 - "AuditLogsTab.tsx"
Cohesion: 0.32
Nodes (6): Pagination(), PaginationProps, Table, AuditLog, AuditLogsTab(), SortState

### Community 139 - "graphify reference: add a URL and watch a folder"
Cohesion: 0.50
Nodes (3): For /graphify add, For --watch, graphify reference: add a URL and watch a folder

### Community 140 - "graphify reference: commit hook and native CLAUDE.md integration"
Cohesion: 0.50
Nodes (3): For git commit hook, For native CLAUDE.md integration, graphify reference: commit hook and native CLAUDE.md integration

### Community 141 - "graphify reference: incremental update and cluster-only"
Cohesion: 0.50
Nodes (3): For --cluster-only, For --update (incremental re-extraction), graphify reference: incremental update and cluster-only

### Community 142 - "RouteErrorBoundary"
Cohesion: 0.25
Nodes (3): RouteErrorBoundary, RouteErrorBoundaryProps, RouteErrorBoundaryState

### Community 146 - "Profile.tsx"
Cohesion: 0.28
Nodes (7): AVATAR_BG, courseName(), Profile(), SECTION_OPTIONS, sectionSelectValue(), StudentSectionRow, YEAR_OPTIONS

### Community 147 - "admin/ScheduleTab.tsx"
Cohesion: 0.53
Nodes (5): formatDate(), formatDateTime(), ScheduleTab(), ScheduleTabProps, ImportResult

### Community 148 - "InstallPrompt.tsx"
Cohesion: 0.60
Nodes (4): BeforeInstallPromptEvent, InstallPrompt(), isIos(), isStandalone()

### Community 149 - "Preferences.tsx"
Cohesion: 0.36
Nodes (8): applyDarkMode(), defaults, Preferences(), initDarkMode(), isDarkModeEnabled(), loadSettings(), persistSettings(), Setting

### Community 150 - "Core Roles"
Cohesion: 0.50
Nodes (4): Administrator, Core Roles, Instructor, Student

### Community 152 - "Foundations"
Cohesion: 0.50
Nodes (4): Borders, Elevation, Foundations, Radius usage

### Community 154 - "Visual Identity"
Cohesion: 0.67
Nodes (3): Component sourcing, Dark mode, Visual Identity

### Community 156 - "Error & Offline States"
Cohesion: 0.67
Nodes (3): Error boundaries, Error & Offline States, Offline as a component state

### Community 159 - "StudentTableOverview.tsx"
Cohesion: 0.12
Nodes (17): closeIsWhiteVariant, colorClasses, dotClasses, Pill(), PillColor, PillProps, sizeClasses, fillColors (+9 more)

### Community 160 - "DevSched Design System"
Cohesion: 0.11
Nodes (18): Admin Frontends, Component States, Deep Links Observed, DevSched Design System, Focus ring, Index, Instructor Frontends, Layout (+10 more)

### Community 161 - "table.tsx"
Cohesion: 0.18
Nodes (5): TableCellProps, TableContext, TableHeadProps, TableRootProps, TableRowProps

### Community 162 - "Invariants"
Cohesion: 0.33
Nodes (6): Academic language, never database shape, Features are described as DevSched modules, never as integrations, Invariants, Prioritisation is deterministic, never predictive, PWA qualification must survive every change, Row Level Security is load-bearing

### Community 163 - "20260826_002_profiles_avatar_url_rpc.sql"
Cohesion: 0.50
Nodes (3): public.get_admin_profiles_decrypted(), public.get_profiles_decrypted(), public.profiles

### Community 173 - "Shared Components"
Cohesion: 0.15
Nodes (13): Button, Card, Checkbox, Input, Modal, Pagination, Pill, ProfilePictureField (+5 more)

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
- **545 isolated node(s):** `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN`, `name`, `private` (+540 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **50 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `supabase.ts` to `Resources.tsx`, `Projects.tsx`, `Tasks.tsx`, `AuditLogsTab.tsx`, `ProjectWorkspace.tsx`, `useNotifications.ts`, `CoursesOversightTab.tsx`, `useAuth`, `avatars.ts`, `Profile.tsx`, `Layout.tsx`, `CourseWorkspace.tsx`, `Skeleton.tsx`, `AdminDashboard.tsx`, `AnnouncementsTab.tsx`, `StudentTableOverview.tsx`, `StudentsTab.tsx`, `Courses.tsx`, `Dashboard.tsx`, `ProjectsOversightTab.tsx`, `UsersTab.tsx`, `instructor/ScheduleTab.tsx`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `useAuth` to `Resources.tsx`, `App.tsx`, `Projects.tsx`, `Tasks.tsx`, `supabase.ts`, `ProjectWorkspace.tsx`, `avatars.ts`, `StudentsTab.tsx`, `Courses.tsx`, `Dashboard.tsx`, `Layout.tsx`, `Profile.tsx`, `CourseWorkspace.tsx`, `Skeleton.tsx`, `ProtectedRoute.tsx`, `StudentTableOverview.tsx`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Why does `DevSched Design System` connect `DevSched Design System` to `Route Designs`, `DevSched Design Rationale`, `Shared Components`, `Foundations`, `Visual Identity`, `Error & Offline States`, `Patterns`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **What connects `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN` to the rest of the system?**
  _545 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Route Designs` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07056451612903226 - nodes in this community are weakly interconnected._