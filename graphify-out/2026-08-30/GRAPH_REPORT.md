# Graph Report - devsched  (2026-08-30)

## Corpus Check
- 211 files · ~136,848 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1232 nodes · 1688 edges · 180 communities (122 shown, 58 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.54)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `39b48606`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- CourseWorkspace.tsx
- Layout.tsx
- devDependencies
- App.tsx
- tooltip.tsx
- Projects.tsx
- profiles
- compilerOptions
- dashboardGroupProjects.ts
- 20260726_001_encrypt_profile_pii_with_vault_key.sql
- compilerOptions
- ProjectWorkspace.tsx
- useNotifications.ts
- AdminDashboard.tsx
- select.tsx
- avatar.tsx
- input.tsx
- useAuth
- Profile.tsx
- What You Must Do When Invoked
- dependencies
- academic-calendar.test.ts
- Auth.tsx
- 20260718_005_project_workspace.sql
- 20260718_003_course_workspace.sql
- design-tokens.cjs
- textarea.tsx
- DevSched
- BottomNav.tsx
- AnnouncementsTab.tsx
- public.prevent_profile_role_escalation
- public.respond_to_leader_transfer_request
- public.project_leader_transfer_requests
- dropdown.tsx
- PriorityMatrix.tsx
- StudentsTab.tsx
- Open Source Product References
- 20260607_001_tasks_projects_schema.sql
- mock-data-removal.test.ts
- 20260718_006_private_project_owner_trigger.sql
- 20260724_009_restrict_project_task_assignees_to_students.sql
- 20260606_001_auth_trigger.sql
- DevSched Data-Gathering Readiness Checklist
- DESIGN.md
- Help.tsx
- tsconfig.json
- github
- public.member_of
- checkbox.tsx
- graphify reference: extra exports and benchmark
- 20260619_001_rls_select_broken_flows.sql
- @popperjs/core
- Core Roles
- private.is_enrolled_in_section
- DevSched — Repository instructions
- public.join_course_by_code
- toggle.tsx
- scripts
- graphify reference: query, path, explain
- bootstrap
- Tasks.tsx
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
- DevSched specification
- Dashboard.tsx
- vercel.json
- contrast-audit.cjs
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- RouteErrorBoundary
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- package.json
- generate-icons.py
- InstallPrompt.tsx
- Preferences.tsx
- proof-sheet.cjs
- main.tsx
- verify-pwa.py
- PageTransition.tsx
- extraction-spec.md
- ProjectBoard.tsx
- generate-splash.py
- react-router-dom
- @fontsource/ibm-plex-mono
- @fontsource/ibm-plex-sans
- 20260826_002_profiles_avatar_url_rpc.sql
- DevSched Domain Glossary
- sonner
- lucide-react
- react-dom
- @tanstack/react-table
- accordion.tsx
- index.ts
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
3. `getProfiles()` - 21 edges
4. `compilerOptions` - 20 edges
5. `compilerOptions` - 16 edges
6. `DevSched specification` - 15 edges
7. `scripts` - 14 edges
8. `DevSched Data-Gathering Readiness Checklist` - 14 edges
9. `AcademicCalendar()` - 13 edges
10. `CourseWorkspace()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `PriorityMatrix()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/PriorityMatrix.tsx → src/pages/taskContext.ts
- `TaskCardBody()` --calls--> `taskContextLabel()`  [EXTRACTED]
  src/pages/Tasks.tsx → src/pages/taskContext.ts
- `Tasks()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/Tasks.tsx → src/pages/taskContext.ts
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `AcademicCalendar()` --calls--> `useAuth()`  [EXTRACTED]
  src/components/AcademicCalendar.tsx → src/hooks/useAuth.ts

## Import Cycles
- None detected.

## Communities (180 total, 58 thin omitted)

### Community 0 - "CourseWorkspace.tsx"
Cohesion: 0.06
Nodes (44): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), compareEntries(), DraggableChip(), DroppableDay(), EVENT_TYPES (+36 more)

### Community 1 - "Layout.tsx"
Cohesion: 0.14
Nodes (12): ACADEMIC_LINKS, ADMIN_LINKS, courseName(), CourseSection, getInitials(), INSTRUCTOR_LINKS, Layout(), MAIN_LINKS (+4 more)

### Community 2 - "devDependencies"
Cohesion: 0.05
Nodes (41): esbuild, eslint, @eslint/js, eslint-plugin-jsx-a11y, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, @google/design.md (+33 more)

### Community 3 - "App.tsx"
Cohesion: 0.07
Nodes (23): AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, ForgotPassword, Help (+15 more)

### Community 4 - "tooltip.tsx"
Cohesion: 0.22
Nodes (6): placementClass, TooltipButtonProps, TooltipProps, TooltipTriggerContext, TooltipTriggerContextValue, TooltipTriggerProps

### Community 5 - "Projects.tsx"
Cohesion: 0.13
Nodes (19): Modal(), ModalProps, TabTransition(), buildProjectSummary(), clamp2, CourseOption, CourseSectionRef, deriveProjectStatus() (+11 more)

### Community 6 - "profiles"
Cohesion: 0.11
Nodes (19): course_sections, enrollments, institutional_events, profiles, profiles_updated_at, set_profiles_updated_at(), auth.users, institutional_events (+11 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (28): DOM, src, vite/client, vite-plugin-pwa/client, vite-plugin-pwa/react, compilerOptions, allowImportingTsExtensions, baseUrl (+20 more)

### Community 8 - "dashboardGroupProjects.ts"
Cohesion: 0.20
Nodes (10): DashboardGroupProject, DashboardMemberFace, DashboardMemberProfile, getDashboardGroupProjects(), progressColor(), ProjectMemberSummaryRow, ProjectSummaryRow, ProjectTaskSummaryRow (+2 more)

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

### Community 13 - "AdminDashboard.tsx"
Cohesion: 0.05
Nodes (48): RFC-4180, Pagination(), PaginationProps, Table, DecryptedProfile, getAdminProfiles(), AuditLog, AuditLogsTab() (+40 more)

### Community 14 - "select.tsx"
Cohesion: 0.40
Nodes (4): Select(), SelectItem(), SelectItemProps, SelectProps

### Community 15 - "avatar.tsx"
Cohesion: 0.18
Nodes (9): Avatar(), AvatarProps, AvatarSizeSpec, AvatarStack(), AvatarStackMember, AvatarStackProps, sizes, statusColors (+1 more)

### Community 16 - "input.tsx"
Cohesion: 0.22
Nodes (7): HintText(), HintTextProps, Input(), InputBaseProps, InputProps, Label(), LabelProps

### Community 17 - "useAuth"
Cohesion: 0.06
Nodes (56): IndexRedirect(), Props, ProtectedRoute(), CalendarSkeleton(), CardSkeleton(), cardSurface, DashboardSkeleton(), KanbanSkeleton() (+48 more)

### Community 18 - "Profile.tsx"
Cohesion: 0.15
Nodes (18): ProfilePictureField(), ProfilePictureFieldProps, ACCEPT_ATTRIBUTE, ACCEPTED_AVATAR_TYPES, FILE_EXTENSIONS, importProviderAvatar(), MAX_AVATAR_BYTES, removeAvatar() (+10 more)

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "dependencies"
Cohesion: 0.13
Nodes (15): date-fns, @dnd-kit/core, @fontsource/archivo, framer-motion, dependencies, date-fns, @dnd-kit/core, @fontsource/archivo (+7 more)

### Community 22 - "Auth.tsx"
Cohesion: 0.18
Nodes (11): AuthLoading(), AuthLoadingProps, DEFAULT_MESSAGES, DevSchedIcon(), DevSchedIconProps, consumeOAuthRedirectError(), Auth(), authCardStyle (+3 more)

### Community 23 - "20260718_005_project_workspace.sql"
Cohesion: 0.27
Nodes (9): public.add_project_owner_membership, add_project_owner_membership_trigger, private.can_manage_project(), private.is_project_member(), public.project_activity, public.project_comments, public.profiles, public.project_members (+1 more)

### Community 24 - "20260718_003_course_workspace.sql"
Cohesion: 0.27
Nodes (9): public, public.assignment_submissions, public.course_materials, public.course_posts, public.is_enrolled_in_section(), public.course_sections, public.enrollments, public.profiles (+1 more)

### Community 25 - "design-tokens.cjs"
Cohesion: 0.14
Nodes (11): dark, design, light, mapped, NOT_IN_CSS, problems, { readFileSync }, { resolve, dirname } (+3 more)

### Community 26 - "textarea.tsx"
Cohesion: 0.40
Nodes (3): Textarea(), TextareaBaseProps, TextareaProps

### Community 27 - "DevSched"
Cohesion: 0.15
Nodes (13): Deployment, Design System, DevSched, Getting Started, Hostinger / cPanel (FTP), Main Modules, Repository Notes, Security And Data Model (+5 more)

### Community 28 - "BottomNav.tsx"
Cohesion: 0.31
Nodes (9): BottomNav(), BottomNavProps, PRIMARY_LINKS, PrimaryLink, SidebarLink_(), getCurrentTab(), resolveNavTo(), Role (+1 more)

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

### Community 34 - "PriorityMatrix.tsx"
Cohesion: 0.15
Nodes (13): SegmentedControl(), SegmentedControlOption, SegmentedControlProps, Card(), CardProps, variantStyles, classifyTask(), daysUntil() (+5 more)

### Community 35 - "StudentsTab.tsx"
Cohesion: 0.05
Nodes (42): TableCellProps, TableContext, TableHeadProps, TableRootProps, TableRowProps, closeIsWhiteVariant, colorClasses, dotClasses (+34 more)

### Community 36 - "Open Source Product References"
Cohesion: 0.40
Nodes (4): Classroom Reference: ClassroomIO, DevSched Direction, Open Source Product References, Project Tracking Reference: Plane

### Community 37 - "20260607_001_tasks_projects_schema.sql"
Cohesion: 0.60
Nodes (4): projects_updated_at, set_projects_updated_at(), set_tasks_updated_at(), tasks_updated_at

### Community 42 - "DevSched Data-Gathering Readiness Checklist"
Cohesion: 0.14
Nodes (14): Admin Workflow Script, Backend/Security Checks, Bug Severity Rules, Critical Pass Criteria, Demo Accounts, DevSched Data-Gathering Readiness Checklist, Freeze Rule, Goal (+6 more)

### Community 43 - "DESIGN.md"
Cohesion: 0.20
Nodes (9): Colors, Components, Do's and Don'ts, Elevation & Depth, Layout, Overview, Shapes, Typography (+1 more)

### Community 46 - "github"
Cohesion: 0.33
Nodes (5): GITHUB_PERSONAL_ACCESS_TOKEN, C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe, C:\Users\WHLZCY\.local\bin\github-mcp-server.exe, github, graphify

### Community 49 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 52 - "Core Roles"
Cohesion: 0.50
Nodes (4): Administrator, Core Roles, Instructor, Student

### Community 55 - "DevSched — Repository instructions"
Cohesion: 0.18
Nodes (11): Before editing, Command execution, Database, DevSched — Repository instructions, Documentation routing, Editing, Maintenance, Operating principles (+3 more)

### Community 62 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, design:lint, design:tokens, dev, gate, icons, lint (+6 more)

### Community 63 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 65 - "Tasks.tsx"
Cohesion: 0.15
Nodes (15): mapCreateOptions(), Task, TaskCreateOptions, TaskPriority, TasksState, TaskStatus, TaskUpdateInput, useTasks() (+7 more)

### Community 66 - "is-react-component.ts"
Cohesion: 0.53
Nodes (5): isClassComponent(), isForwardRefComponent(), isFunctionComponent(), isReactComponent(), ReactComponent

### Community 135 - "DevSched specification"
Cohesion: 0.08
Nodes (25): Academic language, never database shape, Acceptance criteria, Access, Administrative, Architecture, Authority, Collaborative, Compatibility (+17 more)

### Community 136 - "Dashboard.tsx"
Cohesion: 0.33
Nodes (8): getCurrentProfile(), Dashboard(), daysFromToday(), InstitutionEvent, isOpenTask(), taskAction(), TaskContextInput, taskContextLabel()

### Community 137 - "vercel.json"
Cohesion: 0.33
Nodes (5): buildCommand, headers, outputDirectory, rewrites, $schema

### Community 138 - "contrast-audit.cjs"
Cohesion: 0.32
Nodes (7): { chromium }, cssFile, fs, lum(), parse(), path, ratio()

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

### Community 146 - "package.json"
Cohesion: 0.29
Nodes (6): allowScripts, esbuild@0.28.1, name, private, type, version

### Community 147 - "generate-icons.py"
Cohesion: 0.33
Nodes (3): mark(), Generates the DevSched PWA icon set from the same mark as…, The calendar-grid-with-nodes mark, on a 120x120 viewBox. `scale` shrinks the…

### Community 148 - "InstallPrompt.tsx"
Cohesion: 0.60
Nodes (4): BeforeInstallPromptEvent, InstallPrompt(), isIos(), isStandalone()

### Community 149 - "Preferences.tsx"
Cohesion: 0.36
Nodes (8): applyDarkMode(), defaults, Preferences(), initDarkMode(), isDarkModeEnabled(), loadSettings(), persistSettings(), Setting

### Community 150 - "proof-sheet.cjs"
Cohesion: 0.33
Nodes (4): { chromium }, cssFile, fs, path

### Community 152 - "verify-pwa.py"
Cohesion: 0.33
Nodes (3): content_extent(), Validates the built manifest against the files it actually points at. The…, Fraction of the canvas the artwork spans, measured against the corner colour.

### Community 156 - "ProjectBoard.tsx"
Cohesion: 0.18
Nodes (9): BoardColumn, BoardTask, DraggableCardRenderArgs, ProjectBoard(), Props, daysUntil(), statusEdgeClass(), DRAG_TOUCH_STYLE (+1 more)

### Community 163 - "20260826_002_profiles_avatar_url_rpc.sql"
Cohesion: 0.50
Nodes (3): public.get_admin_profiles_decrypted(), public.get_profiles_decrypted(), public.profiles

### Community 174 - "accordion.tsx"
Cohesion: 0.33
Nodes (3): Accordion, AccordionItemProps, AccordionProps

### Community 178 - "index.ts"
Cohesion: 0.20
Nodes (5): admin, NotificationRecord, NotificationSettingsRow, PushSubscriptionRow, WebhookPayload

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
- **514 isolated node(s):** `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN`, `name`, `private` (+509 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **58 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `useAuth` to `CourseWorkspace.tsx`, `Layout.tsx`, `Tasks.tsx`, `StudentsTab.tsx`, `Projects.tsx`, `Dashboard.tsx`, `ProjectWorkspace.tsx`, `useNotifications.ts`, `AdminDashboard.tsx`, `Profile.tsx`, `Auth.tsx`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `useAuth` to `CourseWorkspace.tsx`, `Layout.tsx`, `Tasks.tsx`, `App.tsx`, `StudentsTab.tsx`, `Projects.tsx`, `Dashboard.tsx`, `ProjectWorkspace.tsx`, `Profile.tsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **What connects `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN` to the rest of the system?**
  _514 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `CourseWorkspace.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05647058823529412 - nodes in this community are weakly interconnected._
- **Should `Layout.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13970588235294118 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._