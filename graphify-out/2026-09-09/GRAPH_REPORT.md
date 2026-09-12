# Graph Report - devsched  (2026-09-09)

## Corpus Check
- 215 files · ~137,974 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1035 nodes · 1567 edges · 96 communities (65 shown, 31 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.54)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e640126e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- CourseWorkspace.tsx
- Layout.tsx
- devDependencies
- App.tsx
- tooltip.tsx
- Projects.tsx
- DashboardTab.tsx
- compilerOptions
- dashboardGroupProjects.ts
- PriorityMatrix.tsx
- compilerOptions
- ProjectWorkspace.tsx
- useNotifications.ts
- AdminDashboard.tsx
- Skeleton.tsx
- avatar.tsx
- input.tsx
- Courses.tsx
- avatars.ts
- What You Must Do When Invoked
- dependencies
- academic-calendar.test.ts
- StudentsTab.tsx
- supabase.ts
- Profile.tsx
- design-tokens.cjs
- segmented-control.tsx
- DevSched
- AcademicCalendar.tsx
- AnnouncementsTab.tsx
- ProtectedRoute.tsx
- canDragTask
- @fontsource/ibm-plex-mono
- dropdown.tsx
- Open Source Product References
- mock-data-removal.test.ts
- DevSched Data-Gathering Readiness Checklist
- DESIGN.md
- Help.tsx
- tsconfig.json
- github
- date-fns
- checkbox.tsx
- graphify reference: extra exports and benchmark
- Core Roles
- @popperjs/core
- AmbientBackground.tsx
- NotificationPermissionPrompt.tsx
- OfflineIndicator.tsx
- DevSched — Repository instructions
- UpdateToast.tsx
- toggle.tsx
- scripts
- graphify reference: query, path, explain
- Tasks.tsx
- is-react-component.ts
- course-workspace.test.ts
- project-workspace.test.ts
- vite.config.ts
- admin-oversight.test.ts
- DevSched specification
- useAuth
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
- verify-pwa.py
- PageTransition.tsx
- extraction-spec.md
- generate-splash.py
- react-router-dom
- @fontsource/ibm-plex-sans
- DevSched Domain Glossary
- sonner
- lucide-react
- react-dom
- @tanstack/react-table
- accordion.tsx
- index.ts
- useOnlineStatus.ts
- usePushNotifications.ts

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
10. `ProjectWorkspace()` - 13 edges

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

## Communities (96 total, 31 thin omitted)

### Community 0 - "CourseWorkspace.tsx"
Cohesion: 0.11
Nodes (23): AssignmentForm, AssignmentSubmission, CourseMaterial, CoursePost, CourseProject, CourseSection, CourseTask, CourseWorkspace() (+15 more)

### Community 1 - "Layout.tsx"
Cohesion: 0.07
Nodes (35): AuthLoading(), AuthLoadingProps, DEFAULT_MESSAGES, BottomNav(), BottomNavProps, PRIMARY_LINKS, PrimaryLink, DevSchedIcon() (+27 more)

### Community 2 - "devDependencies"
Cohesion: 0.05
Nodes (41): esbuild, eslint, @eslint/js, eslint-plugin-jsx-a11y, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, @google/design.md (+33 more)

### Community 3 - "App.tsx"
Cohesion: 0.08
Nodes (20): About, AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, ForgotPassword (+12 more)

### Community 4 - "tooltip.tsx"
Cohesion: 0.22
Nodes (6): placementClass, TooltipButtonProps, TooltipProps, TooltipTriggerContext, TooltipTriggerContextValue, TooltipTriggerProps

### Community 5 - "Projects.tsx"
Cohesion: 0.11
Nodes (22): Modal(), ModalProps, Select(), SelectItem(), SelectItemProps, SelectProps, buildProjectSummary(), clamp2 (+14 more)

### Community 6 - "DashboardTab.tsx"
Cohesion: 0.15
Nodes (16): Skeleton(), getProfiles(), BottleneckInfo, BottleneckTask, DashboardStat, DashboardTab(), GroupProject, GroupProjectsOverview() (+8 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (28): DOM, src, vite/client, vite-plugin-pwa/client, vite-plugin-pwa/react, compilerOptions, allowImportingTsExtensions, baseUrl (+20 more)

### Community 8 - "dashboardGroupProjects.ts"
Cohesion: 0.20
Nodes (10): DashboardGroupProject, DashboardMemberFace, DashboardMemberProfile, getDashboardGroupProjects(), progressColor(), ProjectMemberSummaryRow, ProjectSummaryRow, ProjectTaskSummaryRow (+2 more)

### Community 9 - "PriorityMatrix.tsx"
Cohesion: 0.12
Nodes (17): closeIsWhiteVariant, colorClasses, dotClasses, Pill(), PillColor, PillProps, sizeClasses, Card() (+9 more)

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 11 - "ProjectWorkspace.tsx"
Cohesion: 0.09
Nodes (28): RealtimeEvent, RealtimeRefreshSubscription, useRealtimeRefresh(), UseRealtimeRefreshOptions, boardColumns, clamp2, courseName(), CourseSection (+20 more)

### Community 12 - "useNotifications.ts"
Cohesion: 0.12
Nodes (23): AppNotification, ChangeListener, changeListeners, getCurrentUserId(), NotificationInsertPayload, NotificationReadRow, NotificationType, notifyOthers() (+15 more)

### Community 13 - "AdminDashboard.tsx"
Cohesion: 0.05
Nodes (49): RFC-4180, Pagination(), PaginationProps, TabTransition(), DecryptedProfile, getAdminProfiles(), AuditLog, AuditLogsTab() (+41 more)

### Community 14 - "Skeleton.tsx"
Cohesion: 0.21
Nodes (9): CalendarSkeleton(), CardSkeleton(), cardSurface, KanbanSkeleton(), ListSkeleton(), categorize(), formatSize(), Resources() (+1 more)

### Community 15 - "avatar.tsx"
Cohesion: 0.18
Nodes (9): Avatar(), AvatarProps, AvatarSizeSpec, AvatarStack(), AvatarStackMember, AvatarStackProps, sizes, statusColors (+1 more)

### Community 16 - "input.tsx"
Cohesion: 0.22
Nodes (7): HintText(), HintTextProps, Input(), InputBaseProps, InputProps, Label(), LabelProps

### Community 17 - "Courses.tsx"
Cohesion: 0.20
Nodes (11): profileName(), colorCycle, Course, CourseColor, Courses(), CourseSectionRow, emptyWorkspaceForm, EnrollmentCourseRow (+3 more)

### Community 18 - "avatars.ts"
Cohesion: 0.29
Nodes (11): ProfilePictureField(), ProfilePictureFieldProps, ACCEPT_ATTRIBUTE, ACCEPTED_AVATAR_TYPES, FILE_EXTENSIONS, importProviderAvatar(), MAX_AVATAR_BYTES, removeAvatar() (+3 more)

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "dependencies"
Cohesion: 0.13
Nodes (15): bootstrap, @dnd-kit/core, @fontsource/archivo, framer-motion, dependencies, bootstrap, @dnd-kit/core, @fontsource/archivo (+7 more)

### Community 22 - "StudentsTab.tsx"
Cohesion: 0.06
Nodes (36): Table, TableCellProps, TableContext, TableHeadProps, TableRootProps, TableRowProps, Button(), ButtonColor (+28 more)

### Community 23 - "supabase.ts"
Cohesion: 0.26
Nodes (8): supabase, DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab(), WEEKDAY_NAMES, WEEKDAY_ORDER

### Community 24 - "Profile.tsx"
Cohesion: 0.28
Nodes (7): AVATAR_BG, courseName(), Profile(), SECTION_OPTIONS, sectionSelectValue(), StudentSectionRow, YEAR_OPTIONS

### Community 25 - "design-tokens.cjs"
Cohesion: 0.14
Nodes (11): dark, design, light, mapped, NOT_IN_CSS, problems, { readFileSync }, { resolve, dirname } (+3 more)

### Community 26 - "segmented-control.tsx"
Cohesion: 0.50
Nodes (3): SegmentedControl(), SegmentedControlOption, SegmentedControlProps

### Community 27 - "DevSched"
Cohesion: 0.15
Nodes (13): Deployment, Design System, DevSched, Getting Started, Hostinger / cPanel (FTP), Main Modules, Repository Notes, Security And Data Model (+5 more)

### Community 28 - "AcademicCalendar.tsx"
Cohesion: 0.08
Nodes (26): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), compareEntries(), DraggableChip(), DroppableDay(), EVENT_TYPES (+18 more)

### Community 29 - "AnnouncementsTab.tsx"
Cohesion: 0.17
Nodes (13): announcementsService, NotificationInsert, Announcement, ANNOUNCEMENT_TYPES, AnnouncementAudience, AnnouncementsTab(), AnnouncementType, audienceLabels (+5 more)

### Community 33 - "dropdown.tsx"
Cohesion: 0.11
Nodes (16): Dropdown, DropdownContext, DropdownContextValue, DropdownItem(), DropdownItemProps, DropdownMenuContext, DropdownMenuContextValue, DropdownMenuProps (+8 more)

### Community 36 - "Open Source Product References"
Cohesion: 0.40
Nodes (4): Classroom Reference: ClassroomIO, DevSched Direction, Open Source Product References, Project Tracking Reference: Plane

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

### Community 50 - "Core Roles"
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
Cohesion: 0.12
Nodes (16): Textarea(), TextareaBaseProps, TextareaProps, mapCreateOptions(), Task, TaskCreateOptions, TaskPriority, TasksState (+8 more)

### Community 66 - "is-react-component.ts"
Cohesion: 0.53
Nodes (5): isClassComponent(), isForwardRefComponent(), isFunctionComponent(), isReactComponent(), ReactComponent

### Community 135 - "DevSched specification"
Cohesion: 0.08
Nodes (25): Academic language, never database shape, Acceptance criteria, Access, Administrative, Architecture, Authority, Collaborative, Compatibility (+17 more)

### Community 136 - "useAuth"
Cohesion: 0.17
Nodes (17): IndexRedirect(), DashboardSkeleton(), logAuditEvent(), ProfileRole, SessionState, useAuth(), getCurrentProfile(), Dashboard() (+9 more)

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
Cohesion: 0.24
Nodes (10): App(), captureOAuthRedirectError(), applyDarkMode(), defaults, Preferences(), initDarkMode(), isDarkModeEnabled(), loadSettings() (+2 more)

### Community 150 - "proof-sheet.cjs"
Cohesion: 0.33
Nodes (4): { chromium }, cssFile, fs, path

### Community 152 - "verify-pwa.py"
Cohesion: 0.33
Nodes (3): content_extent(), Validates the built manifest against the files it actually points at. The…, Fraction of the canvas the artwork spans, measured against the corner colour.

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

## Knowledge Gaps
- **519 isolated node(s):** `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN`, `name`, `private` (+514 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **31 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `supabase.ts` to `CourseWorkspace.tsx`, `Layout.tsx`, `Tasks.tsx`, `Projects.tsx`, `DashboardTab.tsx`, `useAuth`, `ProjectWorkspace.tsx`, `useNotifications.ts`, `AdminDashboard.tsx`, `Skeleton.tsx`, `Courses.tsx`, `avatars.ts`, `StudentsTab.tsx`, `Profile.tsx`, `AcademicCalendar.tsx`, `AnnouncementsTab.tsx`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `useAuth` to `CourseWorkspace.tsx`, `Layout.tsx`, `Tasks.tsx`, `App.tsx`, `Projects.tsx`, `DashboardTab.tsx`, `ProjectWorkspace.tsx`, `Skeleton.tsx`, `Courses.tsx`, `avatars.ts`, `StudentsTab.tsx`, `supabase.ts`, `Profile.tsx`, `AcademicCalendar.tsx`, `ProtectedRoute.tsx`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **What connects `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN` to the rest of the system?**
  _519 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `CourseWorkspace.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11231884057971014 - nodes in this community are weakly interconnected._
- **Should `Layout.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06648936170212766 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._