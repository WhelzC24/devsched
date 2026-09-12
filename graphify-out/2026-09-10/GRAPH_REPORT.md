# Graph Report - devsched  (2026-09-10)

## Corpus Check
- 240 files · ~137,954 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1077 nodes · 1743 edges · 94 communities (71 shown, 23 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 15 edges (avg confidence: 0.58)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ea2b59ab`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- InstructorDashboard.tsx
- Layout.tsx
- devDependencies
- App.tsx
- tooltip.tsx
- Projects.tsx
- getProfiles
- compilerOptions
- Dashboard.tsx
- PriorityMatrix.tsx
- compilerOptions
- ProjectWorkspace.tsx
- useNotifications.ts
- CoursesOversightTab.tsx
- avatar.tsx
- useAuth
- input.tsx
- AdminDashboard.tsx
- Profile.tsx
- What You Must Do When Invoked
- dependencies
- Resources.tsx
- StudentsTab.tsx
- AuditLogsTab.tsx
- table.tsx
- design-tokens.cjs
- button.tsx
- DevSched
- AcademicCalendar.tsx
- DashboardTab.tsx
- AnnouncementsTab.tsx
- Tasks.tsx
- @fontsource/ibm-plex-mono
- supabase.ts
- pill.tsx
- profilePii.ts
- Open Source Product References
- CourseWorkspace.tsx
- mock-data-removal.test.ts
- ProjectsOversightTab.tsx
- Core Roles
- Skeleton.tsx
- DevSched Data-Gathering Readiness Checklist
- DESIGN.md
- Help.tsx
- tsconfig.json
- github
- date-fns
- checkbox.tsx
- graphify reference: extra exports and benchmark
- instructor/ScheduleTab.tsx
- textarea.tsx
- DevSched — Repository instructions
- @popperjs/core
- toggle.tsx
- scripts
- graphify reference: query, path, explain
- is-react-component.ts
- course-workspace.test.ts
- project-workspace.test.ts
- vite.config.ts
- admin-oversight.test.ts
- DevSched specification
- vercel.json
- contrast-audit.cjs
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- package.json
- generate-icons.py
- Auth.tsx
- proof-sheet.cjs
- verify-pwa.py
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
1. `useAuth()` - 42 edges
2. `supabase` - 35 edges
3. `getProfiles()` - 21 edges
4. `compilerOptions` - 20 edges
5. `compilerOptions` - 16 edges
6. `DevSched specification` - 15 edges
7. `scripts` - 14 edges
8. `Skeleton()` - 14 edges
9. `DevSched Data-Gathering Readiness Checklist` - 14 edges
10. `AcademicCalendar()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `InstructorDashboard()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/InstructorDashboard.tsx → src/hooks/useAuth.ts
- `Progress()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/Progress.tsx → src/hooks/useAuth.ts
- `PriorityMatrix()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/PriorityMatrix.tsx → src/pages/taskContext.ts
- `Tasks()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/Tasks.tsx → src/pages/taskContext.ts
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts

## Import Cycles
- None detected.

## Communities (94 total, 23 thin omitted)

### Community 0 - "InstructorDashboard.tsx"
Cohesion: 0.19
Nodes (10): PageLayout(), PageLayoutProps, TabTransition(), CalendarTab(), InstructorDashboard(), formatTime(), getTypeGroup(), Notifications() (+2 more)

### Community 1 - "Layout.tsx"
Cohesion: 0.06
Nodes (39): Dropdown, DropdownContext, DropdownContextValue, DropdownItem(), DropdownItemProps, DropdownMenuContext, DropdownMenuContextValue, DropdownMenuProps (+31 more)

### Community 2 - "devDependencies"
Cohesion: 0.05
Nodes (41): esbuild, eslint, @eslint/js, eslint-plugin-jsx-a11y, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, @google/design.md (+33 more)

### Community 3 - "App.tsx"
Cohesion: 0.05
Nodes (33): About, AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, ForgotPassword (+25 more)

### Community 4 - "tooltip.tsx"
Cohesion: 0.22
Nodes (6): placementClass, TooltipButtonProps, TooltipProps, TooltipTriggerContext, TooltipTriggerContextValue, TooltipTriggerProps

### Community 5 - "Projects.tsx"
Cohesion: 0.13
Nodes (19): Modal(), ModalProps, deriveProjectStatus(), ProjectStatus, buildProjectSummary(), clamp2, CourseOption, CourseSectionRef (+11 more)

### Community 6 - "getProfiles"
Cohesion: 0.25
Nodes (8): getProfiles(), GroupProject, GroupProjectsOverview(), ProjectMemberRow, ProjectRow, TaskStatusRow, StudentsTab(), StudentTableOverview()

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (28): DOM, src, vite/client, vite-plugin-pwa/client, vite-plugin-pwa/react, compilerOptions, allowImportingTsExtensions, baseUrl (+20 more)

### Community 8 - "Dashboard.tsx"
Cohesion: 0.08
Nodes (38): Skeleton(), AttentionItem, DashboardAttention(), DashboardAttentionProps, DashboardCalendar(), DashboardCalendarProps, DashboardGroupProjects(), DashboardGroupProjectsProps (+30 more)

### Community 9 - "PriorityMatrix.tsx"
Cohesion: 0.27
Nodes (7): classifyTask(), daysUntil(), PriorityMatrix(), QuadrantDef, quadrantDefs, QuadrantKey, TaskCard()

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 11 - "ProjectWorkspace.tsx"
Cohesion: 0.16
Nodes (20): CourseSection, EnrollmentStudentRow, InviteForm, LeaderTransferRequest, Profile, Project, ProjectActivity, ProjectComment (+12 more)

### Community 12 - "useNotifications.ts"
Cohesion: 0.14
Nodes (18): AppNotification, ChangeListener, changeListeners, getCurrentUserId(), NotificationInsertPayload, NotificationReadRow, NotificationType, notifyOthers() (+10 more)

### Community 13 - "CoursesOversightTab.tsx"
Cohesion: 0.17
Nodes (14): CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm, Enrollment, formatDate(), Profile (+6 more)

### Community 14 - "avatar.tsx"
Cohesion: 0.18
Nodes (9): Avatar(), AvatarProps, AvatarSizeSpec, AvatarStack(), AvatarStackMember, AvatarStackProps, sizes, statusColors (+1 more)

### Community 15 - "useAuth"
Cohesion: 0.22
Nodes (10): IndexRedirect(), Props, ProtectedRoute(), logAuditEvent(), ProfileRole, SessionState, useAuth(), HeatmapCell (+2 more)

### Community 16 - "input.tsx"
Cohesion: 0.22
Nodes (7): HintText(), HintTextProps, Input(), InputBaseProps, InputProps, Label(), LabelProps

### Community 17 - "AdminDashboard.tsx"
Cohesion: 0.21
Nodes (9): RFC-4180, CalendarTab(), formatDate(), formatDateTime(), ScheduleTab(), ScheduleTabProps, CALENDAR_EVENT_TYPES, ImportResult (+1 more)

### Community 18 - "Profile.tsx"
Cohesion: 0.15
Nodes (18): ProfilePictureField(), ProfilePictureFieldProps, ACCEPT_ATTRIBUTE, ACCEPTED_AVATAR_TYPES, FILE_EXTENSIONS, importProviderAvatar(), MAX_AVATAR_BYTES, removeAvatar() (+10 more)

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "dependencies"
Cohesion: 0.13
Nodes (15): bootstrap, @dnd-kit/core, @fontsource/archivo, framer-motion, dependencies, bootstrap, @dnd-kit/core, @fontsource/archivo (+7 more)

### Community 21 - "Resources.tsx"
Cohesion: 0.31
Nodes (6): PageSidebar(), PageSidebarProps, categorize(), formatSize(), Resources(), UploadedFile

### Community 22 - "StudentsTab.tsx"
Cohesion: 0.12
Nodes (20): fillColors, ProgressBar(), ProgressBarColor, ProgressBarProps, trackHeights, SortableHead(), SortableHeadProps, nextSortState() (+12 more)

### Community 23 - "AuditLogsTab.tsx"
Cohesion: 0.32
Nodes (6): Pagination(), PaginationProps, Table, AuditLog, AuditLogsTab(), SortState

### Community 24 - "table.tsx"
Cohesion: 0.18
Nodes (5): TableCellProps, TableContext, TableHeadProps, TableRootProps, TableRowProps

### Community 25 - "design-tokens.cjs"
Cohesion: 0.14
Nodes (11): dark, design, light, mapped, NOT_IN_CSS, problems, { readFileSync }, { resolve, dirname } (+3 more)

### Community 26 - "button.tsx"
Cohesion: 0.22
Nodes (10): Button(), ButtonColor, ButtonProps, ButtonSize, colorClasses, CommonProps, gapClasses, LinkProps (+2 more)

### Community 27 - "DevSched"
Cohesion: 0.15
Nodes (13): Deployment, Design System, DevSched, Getting Started, Hostinger / cPanel (FTP), Main Modules, Repository Notes, Security And Data Model (+5 more)

### Community 28 - "AcademicCalendar.tsx"
Cohesion: 0.09
Nodes (29): AcademicCalendar(), AcademicCalendarProps, DraggableChip(), DroppableDay(), BoardColumn, BoardTask, DraggableCardRenderArgs, ProjectBoard() (+21 more)

### Community 29 - "DashboardTab.tsx"
Cohesion: 0.28
Nodes (7): BottleneckInfo, BottleneckTask, DashboardStat, DashboardTab(), TaskContextInput, taskContextLabel(), TaskCardBody()

### Community 30 - "AnnouncementsTab.tsx"
Cohesion: 0.19
Nodes (12): announcementsService, Announcement, ANNOUNCEMENT_TYPES, AnnouncementAudience, AnnouncementsTab(), AnnouncementType, audienceLabels, isAnnouncementType() (+4 more)

### Community 31 - "Tasks.tsx"
Cohesion: 0.13
Nodes (13): SegmentedControl(), SegmentedControlOption, SegmentedControlProps, Select(), SelectItem(), SelectItemProps, SelectProps, canDragTask() (+5 more)

### Community 33 - "supabase.ts"
Cohesion: 0.32
Nodes (5): NotificationInsert, supabase, MetricCard, OverviewTab(), OverviewTabProps

### Community 34 - "pill.tsx"
Cohesion: 0.16
Nodes (10): closeIsWhiteVariant, colorClasses, dotClasses, Pill(), PillColor, PillProps, sizeClasses, Card() (+2 more)

### Community 35 - "profilePii.ts"
Cohesion: 0.42
Nodes (7): DecryptedProfile, getAdminProfiles(), departmentLabel(), ProfileRow, SortState, sortValue(), UsersTab()

### Community 36 - "Open Source Product References"
Cohesion: 0.40
Nodes (4): Classroom Reference: ClassroomIO, DevSched Direction, Open Source Product References, Project Tracking Reference: Plane

### Community 37 - "CourseWorkspace.tsx"
Cohesion: 0.09
Nodes (34): CardSkeleton(), formatAcademicDate(), formatAcademicDateTime(), initialsFromName(), AssignmentForm, AssignmentSubmission, CourseMaterial, CoursePost (+26 more)

### Community 39 - "ProjectsOversightTab.tsx"
Cohesion: 0.24
Nodes (10): CourseSection, formatCourseName(), formatDate(), Profile, Project, ProjectMember, ProjectRow, ProjectsOversightTab() (+2 more)

### Community 40 - "Core Roles"
Cohesion: 0.50
Nodes (4): Administrator, Core Roles, Instructor, Student

### Community 41 - "Skeleton.tsx"
Cohesion: 0.25
Nodes (7): CalendarSkeleton(), cardSurface, DashboardSkeleton(), KanbanSkeleton(), ListSkeleton(), Progress(), TaskCounts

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

### Community 53 - "instructor/ScheduleTab.tsx"
Cohesion: 0.32
Nodes (7): DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab(), WEEKDAY_NAMES, WEEKDAY_ORDER

### Community 54 - "textarea.tsx"
Cohesion: 0.40
Nodes (3): Textarea(), TextareaBaseProps, TextareaProps

### Community 55 - "DevSched — Repository instructions"
Cohesion: 0.18
Nodes (11): Before editing, Command execution, Database, DevSched — Repository instructions, Documentation routing, Editing, Maintenance, Operating principles (+3 more)

### Community 62 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, design:lint, design:tokens, dev, gate, icons, lint (+6 more)

### Community 63 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 66 - "is-react-component.ts"
Cohesion: 0.53
Nodes (5): isClassComponent(), isForwardRefComponent(), isFunctionComponent(), isReactComponent(), ReactComponent

### Community 135 - "DevSched specification"
Cohesion: 0.08
Nodes (25): Academic language, never database shape, Acceptance criteria, Access, Administrative, Architecture, Authority, Collaborative, Compatibility (+17 more)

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

### Community 146 - "package.json"
Cohesion: 0.29
Nodes (6): allowScripts, esbuild@0.28.1, name, private, type, version

### Community 147 - "generate-icons.py"
Cohesion: 0.33
Nodes (3): mark(), Generates the DevSched PWA icon set from the same mark as…, The calendar-grid-with-nodes mark, on a 120x120 viewBox. `scale` shrinks the…

### Community 149 - "Auth.tsx"
Cohesion: 0.07
Nodes (30): App(), AuthLoading(), AuthLoadingProps, DEFAULT_MESSAGES, DevSchedIcon(), DevSchedIconProps, GoogleLogo(), authCardFlipVariants (+22 more)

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
- **487 isolated node(s):** `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN`, `name`, `private` (+482 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `supabase.ts` to `InstructorDashboard.tsx`, `Layout.tsx`, `Projects.tsx`, `getProfiles`, `Dashboard.tsx`, `ProjectWorkspace.tsx`, `useNotifications.ts`, `CoursesOversightTab.tsx`, `useAuth`, `AdminDashboard.tsx`, `Profile.tsx`, `Auth.tsx`, `StudentsTab.tsx`, `AuditLogsTab.tsx`, `Resources.tsx`, `AcademicCalendar.tsx`, `DashboardTab.tsx`, `profilePii.ts`, `CourseWorkspace.tsx`, `ProjectsOversightTab.tsx`, `Skeleton.tsx`, `instructor/ScheduleTab.tsx`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `useAuth` to `InstructorDashboard.tsx`, `Layout.tsx`, `App.tsx`, `CourseWorkspace.tsx`, `getProfiles`, `Projects.tsx`, `Dashboard.tsx`, `PriorityMatrix.tsx`, `Skeleton.tsx`, `ProjectWorkspace.tsx`, `Profile.tsx`, `Resources.tsx`, `StudentsTab.tsx`, `AcademicCalendar.tsx`, `DashboardTab.tsx`, `Tasks.tsx`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **What connects `C:\Users\WHLZCY\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe`, `C:\Users\WHLZCY\.local\bin\github-mcp-server.exe`, `GITHUB_PERSONAL_ACCESS_TOKEN` to the rest of the system?**
  _487 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Layout.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.058001397624039136 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.04964539007092199 - nodes in this community are weakly interconnected._
- **Should `Projects.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12554112554112554 - nodes in this community are weakly interconnected._