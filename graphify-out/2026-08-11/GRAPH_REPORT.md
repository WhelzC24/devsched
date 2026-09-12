# Graph Report - devsched  (2026-08-11)

## Corpus Check
- 232 files · ~184,386 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1383 nodes · 1793 edges · 201 communities (134 shown, 67 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 51 edges (avg confidence: 0.56)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a18a9d14`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Tasks.tsx
- Route Designs
- devDependencies
- App.tsx
- illustrations/index.tsx
- Projects.tsx
- profiles
- compilerOptions
- StudentsTab.tsx
- 20260726_001_encrypt_profile_pii_with_vault_key.sql
- compilerOptions
- ProjectWorkspace.tsx
- useNotifications.ts
- useAuth
- range-calendar.tsx
- badges.tsx
- background-patterns/index.tsx
- DevSched Domain Glossary
- empty-state.tsx
- What You Must Do When Invoked
- dependencies
- academic-calendar.test.ts
- card.tsx
- 20260718_005_project_workspace.sql
- 20260718_003_course_workspace.sql
- table.tsx
- dropdown.tsx
- avatar.tsx
- CRITICAL RULES - MUST FOLLOW
- AnnouncementsTab.tsx
- public.prevent_profile_role_escalation
- public.respond_to_leader_transfer_request
- public.project_leader_transfer_requests
- Layout.tsx
- CoursesOversightTab.tsx
- DevSched
- Open Source Product References
- 20260607_001_tasks_projects_schema.sql
- mock-data-removal.test.ts
- 20260718_006_private_project_owner_trigger.sql
- 20260724_009_restrict_project_task_assignees_to_students.sql
- 20260606_001_auth_trigger.sql
- DevSched Data-Gathering Readiness Checklist
- Dashboard.tsx
- Help.tsx
- tsconfig.json
- github
- public.member_of
- nav-list.tsx
- graphify reference: extra exports and benchmark
- 20260619_001_rls_select_broken_flows.sql
- AdminDashboard.tsx
- DevSched Readiness Tasks
- DevSched Readiness Roadmap
- private.is_enrolled_in_section
- CourseWorkspace.tsx
- public.join_course_by_code
- package.json
- button.tsx
- graphify reference: query, path, explain
- nav-account-card.tsx
- PriorityMatrix.tsx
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
- DashboardTab.tsx
- input.tsx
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
- tabs.tsx
- eslint-plugin-react-hooks
- eslint-plugin-react-refresh
- Preferences.tsx
- Courses.tsx
- extraction-spec.md
- tailwindcss
- @tailwindcss/vite
- @testing-library/jest-dom
- @testing-library/react
- DevSched Design System
- @types/react-dom
- typescript
- typescript-eslint
- vite
- @vitejs/plugin-react
- vitest
- Admin Frontends
- Profile.tsx
- select.tsx
- Buttons
- accordion.tsx
- ProjectsOversightTab.tsx
- profilePii.ts
- Navigation
- index.ts
- StudentTableOverview.tsx
- Shared Components
- useOnlineStatus.ts
- Core Tokens
- usePushNotifications.ts
- textarea.tsx
- 20260810_004_push_webhook.sql
- services.ts
- InstallPrompt.tsx
- 20260810_002_notification_settings.sql
- private.check_due_date_reminders
- public.push_subscriptions
- public.get_push_vault_secret
- PageTransition.tsx
- admin/ScheduleTab.tsx
- ProtectedRoute.tsx
- @types/react
- pill.tsx
- OfflineIndicator.tsx
- globals

## God Nodes (most connected - your core abstractions)
1. `useAuth()` - 39 edges
2. `supabase` - 32 edges
3. `compilerOptions` - 20 edges
4. `getProfiles()` - 19 edges
5. `Route Designs` - 18 edges
6. `compilerOptions` - 16 edges
7. `DevSched Design System` - 16 edges
8. `DevSched Data-Gathering Readiness Checklist` - 14 edges
9. `AcademicCalendar()` - 12 edges
10. `CourseWorkspace()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `InstructorDashboard()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/InstructorDashboard.tsx → src/hooks/useAuth.ts
- `PriorityMatrix()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/PriorityMatrix.tsx → src/pages/taskContext.ts
- `TaskCardBody()` --calls--> `taskContextLabel()`  [EXTRACTED]
  src/pages/Tasks.tsx → src/pages/taskContext.ts
- `Tasks()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/Tasks.tsx → src/pages/taskContext.ts

## Import Cycles
- None detected.

## Communities (201 total, 67 thin omitted)

### Community 0 - "Tasks.tsx"
Cohesion: 0.16
Nodes (14): mapCreateOptions(), Task, TaskCreateOptions, TaskPriority, TasksState, TaskStatus, TaskUpdateInput, useTasks() (+6 more)

### Community 1 - "Route Designs"
Cohesion: 0.11
Nodes (18): `/auth`, `/auth/forgot-password`, `/courses/:courseId`, `/offline`, `/projects/:projectId`, Route Designs, Student `/calendar`, Student `/courses` (+10 more)

### Community 2 - "devDependencies"
Cohesion: 0.18
Nodes (11): esbuild, eslint, @eslint/js, eslint-plugin-jsx-a11y, devDependencies, esbuild, eslint, @eslint/js (+3 more)

### Community 3 - "App.tsx"
Cohesion: 0.08
Nodes (23): AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, ForgotPassword, Help (+15 more)

### Community 4 - "illustrations/index.tsx"
Cohesion: 0.07
Nodes (14): BoxIllustration(), IllustrationProps, sizes, CloudIllustration(), IllustrationProps, sizes, CreditCardIllustration(), IllustrationProps (+6 more)

### Community 5 - "Projects.tsx"
Cohesion: 0.12
Nodes (20): fillColors, ProgressBar(), ProgressBarColor, ProgressBarProps, trackSizes, buildProjectSummary(), CourseOption, CourseSectionRef (+12 more)

### Community 6 - "profiles"
Cohesion: 0.11
Nodes (19): course_sections, enrollments, institutional_events, profiles, profiles_updated_at, set_profiles_updated_at(), auth.users, institutional_events (+11 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (28): DOM, src, vite/client, vite-plugin-pwa/client, vite-plugin-pwa/react, compilerOptions, allowImportingTsExtensions, baseUrl (+20 more)

### Community 8 - "StudentsTab.tsx"
Cohesion: 0.14
Nodes (13): DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab(), WEEKDAY_NAMES, WEEKDAY_ORDER, EnrollmentRow (+5 more)

### Community 9 - "20260726_001_encrypt_profile_pii_with_vault_key.sql"
Cohesion: 0.18
Nodes (7): private.encrypt_profiles_pii_on_write, private.profile_pii_key(), profiles_encrypt_pii_on_write, public.get_admin_profiles_decrypted(), public.get_profiles_decrypted(), public.profiles, vault.decrypted_secrets

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 11 - "ProjectWorkspace.tsx"
Cohesion: 0.11
Nodes (23): boardColumns, courseName(), CourseSection, deriveProjectStatus(), EnrollmentStudentRow, formatDate(), formatDateTime(), initials() (+15 more)

### Community 12 - "useNotifications.ts"
Cohesion: 0.12
Nodes (22): AppNotification, ChangeListener, changeListeners, getCurrentUserId(), NotificationInsertPayload, NotificationReadRow, NotificationType, notifyOthers() (+14 more)

### Community 13 - "useAuth"
Cohesion: 0.22
Nodes (13): logAuditEvent(), ProfileRole, SessionState, useAuth(), supabase, HeatmapCell, WorkloadHeatmap(), Progress() (+5 more)

### Community 14 - "range-calendar.tsx"
Cohesion: 0.10
Nodes (15): Calendar(), CalendarProps, CalendarCell(), CalendarCellProps, DatePicker(), DatePickerProps, highlightedDates, DateRangePickerProps (+7 more)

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
Nodes (45): date-fns, @dnd-kit/core, @fontsource/kodchasan, framer-motion, @internationalized/date, lucide-react, dependencies, date-fns (+37 more)

### Community 22 - "card.tsx"
Cohesion: 0.13
Nodes (10): Card(), CardFooterProps, CardHeaderProps, CardProps, variants, BoardColumn, BoardTask, DraggableCardRenderArgs (+2 more)

### Community 23 - "20260718_005_project_workspace.sql"
Cohesion: 0.27
Nodes (9): public.add_project_owner_membership, add_project_owner_membership_trigger, private.can_manage_project(), private.is_project_member(), public.project_activity, public.project_comments, public.profiles, public.project_members (+1 more)

### Community 24 - "20260718_003_course_workspace.sql"
Cohesion: 0.27
Nodes (9): public, public.assignment_submissions, public.course_materials, public.course_posts, public.is_enrolled_in_section(), public.course_sections, public.enrollments, public.profiles (+1 more)

### Community 25 - "table.tsx"
Cohesion: 0.12
Nodes (8): TableCard, TableCardHeaderProps, TableCellProps, TableContext, TableHeaderProps, TableHeadProps, TableRootProps, TableRowProps

### Community 26 - "dropdown.tsx"
Cohesion: 0.08
Nodes (17): CheckboxBase(), CheckboxBaseProps, CheckboxProps, Dropdown, DropdownItemProps, DropdownMenuProps, DropdownPopoverProps, RadioButtonBase() (+9 more)

### Community 27 - "avatar.tsx"
Cohesion: 0.07
Nodes (24): Avatar(), AvatarProps, AvatarLabelGroupProps, styles, AvatarProfilePhotoProps, styles, tickSizeMap, AvatarStack() (+16 more)

### Community 28 - "CRITICAL RULES - MUST FOLLOW"
Cohesion: 0.15
Nodes (12): CHANGE / EDIT MODE, CRITICAL RULES - MUST FOLLOW, DATABASE SCHEMA CHANGES, graphify, OMP TOOLING (USE THESE, NOT MANUAL EQUIVALENTS), PLANNING MODE, PONYTAIL / MINIMALISM POLICY, RESPONSES (+4 more)

### Community 29 - "AnnouncementsTab.tsx"
Cohesion: 0.21
Nodes (11): Announcement, ANNOUNCEMENT_TYPES, AnnouncementAudience, AnnouncementsTab(), AnnouncementType, audienceLabels, isAnnouncementType(), mapAnnouncementRecord() (+3 more)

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
Cohesion: 0.07
Nodes (30): AuthLoading(), AuthLoadingProps, DEFAULT_MESSAGES, BottomNav(), BottomNavProps, PRIMARY_LINKS, PrimaryLink, DevSchedIcon() (+22 more)

### Community 34 - "CoursesOversightTab.tsx"
Cohesion: 0.17
Nodes (14): CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm, Enrollment, formatDate(), Profile (+6 more)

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

### Community 43 - "Dashboard.tsx"
Cohesion: 0.18
Nodes (14): getCurrentProfile(), Dashboard(), daysFromToday(), InstitutionEvent, isOpenTask(), taskAction(), DashboardGroupProject, getDashboardGroupProjects() (+6 more)

### Community 46 - "github"
Cohesion: 0.33
Nodes (5): GITHUB_PERSONAL_ACCESS_TOKEN, C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe, C:\Users\WHLZCY\.local\bin\github-mcp-server.exe, github, graphify

### Community 48 - "nav-list.tsx"
Cohesion: 0.31
Nodes (6): NavItemBase(), NavItemBaseProps, styles, NavListProps, NavItemDividerType, NavItemType

### Community 49 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 51 - "AdminDashboard.tsx"
Cohesion: 0.18
Nodes (8): RFC-4180, TabTransition(), AuditLogsTab(), CalendarTab(), OverviewTab(), OverviewTabProps, CALENDAR_EVENT_TYPES, LiveEvent

### Community 52 - "DevSched Readiness Tasks"
Cohesion: 0.20
Nodes (9): Active Rules, Current Status, Definition Of Done For A Workflow, DevSched Readiness Tasks, Fixed Blockers, Known Risks To Track, Manual Recheck Items, Next Workflow Passes (+1 more)

### Community 53 - "DevSched Readiness Roadmap"
Cohesion: 0.25
Nodes (7): Change Policy, DevSched Readiness Roadmap, Phase 1: Freeze And Baseline, Phase 2: Student Workflow Rehearsal, Phase 3: Instructor Workflow Rehearsal, Phase 4: Admin Workflow Rehearsal, Phase 5: Final Dress Rehearsal

### Community 55 - "CourseWorkspace.tsx"
Cohesion: 0.06
Nodes (43): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), compareEntries(), DraggableChip(), DroppableDay(), EVENT_TYPES (+35 more)

### Community 61 - "package.json"
Cohesion: 0.29
Nodes (6): allowScripts, esbuild@0.28.1, name, private, type, version

### Community 62 - "button.tsx"
Cohesion: 0.38
Nodes (6): Button(), ButtonProps, CommonProps, LinkProps, Props, styles

### Community 63 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 65 - "PriorityMatrix.tsx"
Cohesion: 0.21
Nodes (10): SegmentedControl(), SegmentedControlOption, SegmentedControlProps, classifyTask(), daysUntil(), PriorityMatrix(), QuadrantDef, quadrantDefs (+2 more)

### Community 66 - "is-react-component.ts"
Cohesion: 0.53
Nodes (5): isClassComponent(), isForwardRefComponent(), isFunctionComponent(), isReactComponent(), ReactComponent

### Community 135 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, preview

### Community 136 - "DashboardTab.tsx"
Cohesion: 0.19
Nodes (12): getProfiles(), BottleneckInfo, BottleneckTask, DashboardStat, DashboardTab(), GroupProject, GroupProjectsOverview(), ProjectMemberRow (+4 more)

### Community 137 - "input.tsx"
Cohesion: 0.11
Nodes (15): HintText(), HintTextProps, DateFieldContext, InputDateBaseProps, InputProps, Input(), InputBaseProps, InputProps (+7 more)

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

### Community 150 - "tabs.tsx"
Cohesion: 0.17
Nodes (7): TabListProps, TabPanelProps, TabProps, Tabs, TabsRootProps, TabsVariant, TabsVariantContext

### Community 153 - "Preferences.tsx"
Cohesion: 0.29
Nodes (9): App(), applyDarkMode(), defaults, Preferences(), initDarkMode(), isDarkModeEnabled(), loadSettings(), persistSettings() (+1 more)

### Community 154 - "Courses.tsx"
Cohesion: 0.20
Nodes (11): profileName(), colorCycle, Course, CourseColor, Courses(), CourseSectionRow, emptyWorkspaceForm, EnrollmentCourseRow (+3 more)

### Community 160 - "DevSched Design System"
Cohesion: 0.17
Nodes (11): Component sourcing, Deep Links Observed, DevSched Design System, Instructor Frontends, Layout, Motion & Ambient Background, Push Notifications, PWA & Offline Support (+3 more)

### Community 170 - "Admin Frontends"
Cohesion: 0.22
Nodes (9): Admin Announcements, Admin Audit Log, Admin Calendar, Admin Class Schedules, Admin Course Oversight, Admin Frontends, Admin Overview, Admin Project Oversight (+1 more)

### Community 171 - "Profile.tsx"
Cohesion: 0.32
Nodes (6): courseName(), Profile(), SECTION_OPTIONS, sectionSelectValue(), StudentSectionRow, YEAR_OPTIONS

### Community 172 - "select.tsx"
Cohesion: 0.29
Nodes (5): Select(), SelectItem(), SelectItemProps, SelectProps, sizes

### Community 173 - "Buttons"
Cohesion: 0.33
Nodes (6): Buttons, Empty States, Inputs, Tables, Tags, Badges, Pills, UX Language

### Community 174 - "accordion.tsx"
Cohesion: 0.33
Nodes (3): Accordion, AccordionItemProps, AccordionProps

### Community 175 - "ProjectsOversightTab.tsx"
Cohesion: 0.24
Nodes (10): CourseSection, formatCourseName(), formatDate(), Profile, Project, ProjectMember, ProjectRow, ProjectsOversightTab() (+2 more)

### Community 176 - "profilePii.ts"
Cohesion: 0.53
Nodes (4): DecryptedProfile, getAdminProfiles(), ProfileRow, UsersTab()

### Community 177 - "Navigation"
Cohesion: 0.29
Nodes (7): Bottom Nav (mobile), Icon Rail (desktop), Navigation, Off-Canvas Panel (mobile only), Profile Menu, Role-Specific Nav, Top Bar (desktop)

### Community 178 - "index.ts"
Cohesion: 0.20
Nodes (5): admin, NotificationRecord, NotificationSettingsRow, PushSubscriptionRow, WebhookPayload

### Community 179 - "StudentTableOverview.tsx"
Cohesion: 0.15
Nodes (13): Table, CalendarSkeleton(), CardSkeleton(), DashboardSkeleton(), KanbanSkeleton(), ListSkeleton(), Skeleton(), AuditLog (+5 more)

### Community 180 - "Shared Components"
Cohesion: 0.50
Nodes (4): Border Radius, Cards, Elevation, Shared Components

### Community 181 - "useOnlineStatus.ts"
Cohesion: 0.83
Nodes (3): getSnapshot(), subscribe(), useOnlineStatus()

### Community 182 - "Core Tokens"
Cohesion: 0.67
Nodes (3): Core Tokens, Dark Palette, Light Palette

### Community 184 - "usePushNotifications.ts"
Cohesion: 0.39
Nodes (7): getPermission(), isPushSupported(), NotificationSettingsRow, PushNotificationSettings, PushNotificationsState, urlBase64ToUint8Array(), usePushNotifications()

### Community 185 - "textarea.tsx"
Cohesion: 0.40
Nodes (3): Textarea(), TextareaBaseProps, TextareaProps

### Community 186 - "20260810_004_push_webhook.sql"
Cohesion: 0.33
Nodes (4): private.notify_push_webhook, notifications_push_webhook, private.push_webhook_secret(), vault.decrypted_secrets

### Community 187 - "services.ts"
Cohesion: 0.25
Nodes (6): announcementsService, NotificationInsert, projectMembersService, projectsService, tasksService, TaskUpdatePayload

### Community 188 - "InstallPrompt.tsx"
Cohesion: 0.60
Nodes (4): BeforeInstallPromptEvent, InstallPrompt(), isIos(), isStandalone()

### Community 190 - "private.check_due_date_reminders"
Cohesion: 0.83
Nodes (3): private.check_due_date_reminders(), private.task_reminder_log, public.tasks

### Community 195 - "admin/ScheduleTab.tsx"
Cohesion: 0.53
Nodes (5): formatDate(), formatDateTime(), ScheduleTab(), ScheduleTabProps, ImportResult

### Community 198 - "pill.tsx"
Cohesion: 0.33
Nodes (5): colors, Pill(), PillColor, PillProps, sizes

## Knowledge Gaps
- **575 isolated node(s):** `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN`, `name`, `private` (+570 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **67 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useAuth()` connect `useAuth` to `Tasks.tsx`, `Layout.tsx`, `App.tsx`, `ProtectedRoute.tsx`, `Projects.tsx`, `DashboardTab.tsx`, `StudentsTab.tsx`, `Dashboard.tsx`, `Profile.tsx`, `ProjectWorkspace.tsx`, `StudentTableOverview.tsx`, `CourseWorkspace.tsx`, `Courses.tsx`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Why does `supabase` connect `useAuth` to `Tasks.tsx`, `Layout.tsx`, `CoursesOversightTab.tsx`, `Projects.tsx`, `DashboardTab.tsx`, `StudentsTab.tsx`, `Dashboard.tsx`, `useNotifications.ts`, `Profile.tsx`, `ProjectWorkspace.tsx`, `ProjectsOversightTab.tsx`, `profilePii.ts`, `StudentTableOverview.tsx`, `AdminDashboard.tsx`, `CourseWorkspace.tsx`, `Courses.tsx`, `services.ts`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Why does `Circle()` connect `background-patterns/index.tsx` to `PriorityMatrix.tsx`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **What connects `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN` to the rest of the system?**
  _575 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Route Designs` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07635467980295567 - nodes in this community are weakly interconnected._
- **Should `illustrations/index.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07056451612903226 - nodes in this community are weakly interconnected._