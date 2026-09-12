# Graph Report - devsched  (2026-09-12)

## Corpus Check
- 291 files · ~161,354 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1471 nodes · 2143 edges · 136 communities (115 shown, 21 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 15 edges (avg confidence: 0.58)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b9bce59c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- cli.md
- AppShell.tsx
- devDependencies
- App.tsx
- tooltip.tsx
- Projects.tsx
- DashboardTab.tsx
- compilerOptions
- Dashboard.tsx
- PriorityMatrix.tsx
- compilerOptions
- ProjectWorkspaceScreen.tsx
- Notifications.tsx
- CoursesOversightTab.tsx
- avatar.tsx
- useAuth
- input.tsx
- configuration.md
- Profile.tsx
- What You Must Do When Invoked
- dependencies
- Extensions
- StudentsTab.tsx
- AuditLogsTab.tsx
- Specification
- design-tokens.cjs
- ProjectBoard.tsx
- DevSched
- AcademicCalendar.tsx
- RouteErrorBoundary
- AnnouncementsTab.tsx
- Tasks.tsx
- @fontsource/ibm-plex-mono
- AdminDashboard.tsx
- theme.md
- profilePii.ts
- Phase 2: Workflow alignment
- CourseWorkspaceScreen.tsx
- InstallPrompt.tsx
- ProjectsOversightTab.tsx
- Courses.tsx
- Skeleton.tsx
- Project specification
- install.sh
- Help.tsx
- tsconfig.json
- Repository instructions
- Hugo
- checkbox.tsx
- mdbook/SKILL.md
- bootstrap
- install.ps1
- Phase 1: Foundation
- InstructorDashboard.tsx
- PR readiness
- quickshell-qmllint
- @popperjs/core
- Codex configuration layout
- supabase.ts
- graphify reference: extra exports and benchmark
- Project instructions
- toggle.tsx
- scripts
- Running `mdbook` in continuous integration
- Anatomy of a book
- bash-scripting
- is-react-component.ts
- Alternative backends
- }
- mdBook-specific features
- generate-references.sh
- Quickshell QML Linting
- YouTube Thumbnail
- Global Codex instructions
- Skills for Codex
- AI development workflow
- pull_request_template.md
- ai-project-manager
- forgejo-maintainer
- homelab-admin
- linux-sysadmin
- Installation
- Reading books
- podman-operator
- python-ai
- Build, Run, and Package Quickshell
- Quickshell documentation map
- Quickshell
- rust-cli
- Wayfinder
- graphify reference: query, path, explain
- vite.config.ts
- }
- mdBook
- Astra configuration and instruction audit
- test-install.sh
- Titus AI tasks
- Project tasks
- Preprocessors
- MathJax support
- Introduction
- summary.md
- SUMMARY.md
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- test-install.ps1
- validate.sh
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- CLAUDE.md
- extraction-spec.md
- .mcp.json
- Titus AI specification
- contrast-audit.cjs
- package.json
- generate-icons.py
- AuthScreen.tsx
- proof-sheet.cjs
- verify-pwa.py
- generate-splash.py
- react-router-dom
- @fontsource/ibm-plex-sans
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
6. `scripts` - 14 edges
7. `Skeleton()` - 14 edges
8. `ProjectWorkspace()` - 13 edges
9. `DevSched` - 13 edges
10. `AcademicCalendar()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `PriorityMatrix()` --indirect_call--> `taskContextLabel()`  [INFERRED]
  src/pages/PriorityMatrix.tsx → src/features/academic/taskContext.ts
- `InstructorDashboard()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/InstructorDashboard.tsx → src/hooks/useAuth.ts
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `BottomNavProps` --references--> `Role`  [EXTRACTED]
  src/components/BottomNav.tsx → src/components/navConfig.ts
- `DashboardAttention()` --calls--> `statusEdgeClass()`  [EXTRACTED]
  src/features/dashboard/DashboardAttention.tsx → src/components/statusEdge.ts

## Import Cycles
- None detected.

## Communities (136 total, 21 thin omitted)

### Community 0 - "cli.md"
Cohesion: 0.06
Nodes (34): `--chapter`, Command-line tool, `--dest-dir`, `--dest-dir`, `--dest-dir`, `--dest-dir`, Disable tests on a code block, `--force` (+26 more)

### Community 1 - "AppShell.tsx"
Cohesion: 0.06
Nodes (41): Dropdown, DropdownContext, DropdownContextValue, DropdownItem(), DropdownItemProps, DropdownMenuContext, DropdownMenuContextValue, DropdownMenuProps (+33 more)

### Community 2 - "devDependencies"
Cohesion: 0.05
Nodes (41): esbuild, eslint, @eslint/js, eslint-plugin-jsx-a11y, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, @google/design.md (+33 more)

### Community 3 - "App.tsx"
Cohesion: 0.07
Nodes (26): About, AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, ForgotPassword (+18 more)

### Community 4 - "tooltip.tsx"
Cohesion: 0.22
Nodes (6): placementClass, TooltipButtonProps, TooltipProps, TooltipTriggerContext, TooltipTriggerContextValue, TooltipTriggerProps

### Community 5 - "Projects.tsx"
Cohesion: 0.10
Nodes (24): Modal(), ModalProps, Select(), SelectItem(), SelectItemProps, SelectProps, TabTransition(), deriveProjectStatus() (+16 more)

### Community 6 - "DashboardTab.tsx"
Cohesion: 0.22
Nodes (11): getProfiles(), BottleneckInfo, BottleneckTask, DashboardStat, DashboardTab(), GroupProject, GroupProjectsOverview(), ProjectMemberRow (+3 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (28): DOM, src, vite/client, vite-plugin-pwa/client, vite-plugin-pwa/react, compilerOptions, allowImportingTsExtensions, baseUrl (+20 more)

### Community 8 - "Dashboard.tsx"
Cohesion: 0.10
Nodes (28): Skeleton(), AttentionItem, DashboardAttention(), DashboardAttentionProps, DashboardCalendar(), DashboardCalendarProps, DashboardGroupProjects(), DashboardGroupProjectsProps (+20 more)

### Community 9 - "PriorityMatrix.tsx"
Cohesion: 0.10
Nodes (20): SegmentedControl(), SegmentedControlOption, SegmentedControlProps, closeIsWhiteVariant, colorClasses, dotClasses, Pill(), PillColor (+12 more)

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 11 - "ProjectWorkspaceScreen.tsx"
Cohesion: 0.14
Nodes (22): boardColumns, clamp2, courseName(), isGroupLeader(), priorityPillColor, projectRoleLabel(), ProjectWorkspace(), singleCourse() (+14 more)

### Community 12 - "Notifications.tsx"
Cohesion: 0.08
Nodes (32): PageLayout(), PageLayoutProps, PageSidebar(), PageSidebarProps, ListSkeleton(), AppNotification, ChangeListener, changeListeners (+24 more)

### Community 13 - "CoursesOversightTab.tsx"
Cohesion: 0.17
Nodes (14): CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm, Enrollment, formatDate(), Profile (+6 more)

### Community 14 - "avatar.tsx"
Cohesion: 0.18
Nodes (9): Avatar(), AvatarProps, AvatarSizeSpec, AvatarStack(), AvatarStackMember, AvatarStackProps, sizes, statusColors (+1 more)

### Community 15 - "useAuth"
Cohesion: 0.18
Nodes (12): IndexRedirect(), Props, ProtectedRoute(), logAuditEvent(), ProfileRole, SessionState, useAuth(), HeatmapCell (+4 more)

### Community 16 - "input.tsx"
Cohesion: 0.22
Nodes (7): HintText(), HintTextProps, Input(), InputBaseProps, InputProps, Label(), LabelProps

### Community 17 - "configuration.md"
Cohesion: 0.07
Nodes (27): Build options, Configuration, Configuring Preprocessors, Configuring Renderers, Custom backend commands, Custom preprocessor configuration, Environment variables, General configuration (+19 more)

### Community 18 - "Profile.tsx"
Cohesion: 0.15
Nodes (18): ProfilePictureField(), ProfilePictureFieldProps, ACCEPT_ATTRIBUTE, ACCEPTED_AVATAR_TYPES, FILE_EXTENSIONS, importProviderAvatar(), MAX_AVATAR_BYTES, removeAvatar() (+10 more)

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "dependencies"
Cohesion: 0.13
Nodes (15): date-fns, @dnd-kit/core, @fontsource/archivo, framer-motion, dependencies, date-fns, @dnd-kit/core, @fontsource/archivo (+7 more)

### Community 21 - "Extensions"
Cohesion: 0.11
Nodes (18): A heading, A smaller heading, Admonitions, Definition lists, Extensions, Footnotes, Heading attributes, Headings (+10 more)

### Community 22 - "StudentsTab.tsx"
Cohesion: 0.06
Nodes (35): TableCellProps, TableContext, TableHeadProps, TableRootProps, TableRowProps, Button(), ButtonColor, ButtonProps (+27 more)

### Community 23 - "AuditLogsTab.tsx"
Cohesion: 0.32
Nodes (6): Pagination(), PaginationProps, Table, AuditLog, AuditLogsTab(), SortState

### Community 24 - "Specification"
Cohesion: 0.11
Nodes (15): Q-001: Question name, Wayfinder Answers, Blocked, Completed, Destination, Fog, Frontier, Wayfinder Map (+7 more)

### Community 25 - "design-tokens.cjs"
Cohesion: 0.14
Nodes (11): dark, design, light, mapped, NOT_IN_CSS, problems, { readFileSync }, { resolve, dirname } (+3 more)

### Community 26 - "ProjectBoard.tsx"
Cohesion: 0.18
Nodes (9): BoardColumn, BoardTask, DraggableCardRenderArgs, ProjectBoard(), Props, daysUntil(), statusEdgeClass(), DRAG_TOUCH_STYLE (+1 more)

### Community 27 - "DevSched"
Cohesion: 0.11
Nodes (17): Administrator, Core Roles, Deployment, Design System, Development Tooling, DevSched, Getting Started, Hostinger automatic deployment (GitHub Actions + FTP) (+9 more)

### Community 28 - "AcademicCalendar.tsx"
Cohesion: 0.18
Nodes (18): AcademicCalendar(), AcademicCalendarProps, calendarDateKey(), compactEventTitle(), taskDateKey(), DraggableChip(), DraggableChipProps, DroppableDay() (+10 more)

### Community 29 - "RouteErrorBoundary"
Cohesion: 0.25
Nodes (3): RouteErrorBoundary, RouteErrorBoundaryProps, RouteErrorBoundaryState

### Community 30 - "AnnouncementsTab.tsx"
Cohesion: 0.17
Nodes (13): announcementsService, NotificationInsert, Announcement, ANNOUNCEMENT_TYPES, AnnouncementAudience, AnnouncementsTab(), AnnouncementType, audienceLabels (+5 more)

### Community 31 - "Tasks.tsx"
Cohesion: 0.10
Nodes (21): Textarea(), TextareaBaseProps, TextareaProps, TaskContextInput, taskContextLabel(), DashboardTodayTasks(), DashboardTodayTasksProps, mapCreateOptions() (+13 more)

### Community 33 - "AdminDashboard.tsx"
Cohesion: 0.22
Nodes (9): CALENDAR_EVENT_TYPES, parseScheduleCsv(), CalendarTab(), formatDate(), formatDateTime(), ScheduleTab(), ScheduleTabProps, ImportResult (+1 more)

### Community 34 - "theme.md"
Cohesion: 0.13
Nodes (14): Custom theme, Customizing the editor, Data, Editor, fa, Handlebars helpers, Improve default theme, index.hbs (+6 more)

### Community 35 - "profilePii.ts"
Cohesion: 0.42
Nodes (7): DecryptedProfile, getAdminProfiles(), departmentLabel(), ProfileRow, SortState, sortValue(), UsersTab()

### Community 36 - "Phase 2: Workflow alignment"
Cohesion: 0.14
Nodes (13): Exit criteria, Exit criteria, Exit criteria, Included work, Included work, Outcome, Outcome, Outcome (+5 more)

### Community 37 - "CourseWorkspaceScreen.tsx"
Cohesion: 0.16
Nodes (22): formatAcademicDate(), formatAcademicDateTime(), CourseWorkspace(), isDueWithinDays(), isOverdue(), isTaskOpen(), priorityPillColor(), submissionPillColor() (+14 more)

### Community 38 - "InstallPrompt.tsx"
Cohesion: 0.60
Nodes (4): BeforeInstallPromptEvent, InstallPrompt(), isIos(), isStandalone()

### Community 39 - "ProjectsOversightTab.tsx"
Cohesion: 0.24
Nodes (10): CourseSection, formatCourseName(), formatDate(), Profile, Project, ProjectMember, ProjectRow, ProjectsOversightTab() (+2 more)

### Community 40 - "Courses.tsx"
Cohesion: 0.19
Nodes (11): initialsFromName(), profileName(), colorCycle, Course, CourseColor, Courses(), CourseSectionRow, emptyWorkspaceForm (+3 more)

### Community 41 - "Skeleton.tsx"
Cohesion: 0.33
Nodes (5): CalendarSkeleton(), CardSkeleton(), cardSurface, DashboardSkeleton(), KanbanSkeleton()

### Community 42 - "Project specification"
Cohesion: 0.17
Nodes (11): Acceptance criteria, Architecture and data flow, Non-goals, Performance and compatibility, Problem, Project specification, Required behavior, Security and privacy (+3 more)

### Community 43 - "install.sh"
Cohesion: 0.35
Nodes (9): append_preserved_config_sections(), append_trusted_project(), ensure_parent(), install_managed_config(), install_recommended_plugins(), link_managed_path(), render_managed_config(), run() (+1 more)

### Community 46 - "Repository instructions"
Cohesion: 0.18
Nodes (10): Before editing, Command execution, Documentation routing, Editing, graphify, Maintenance, Operating principles, Repository instructions (+2 more)

### Community 47 - "Hugo"
Cohesion: 0.18
Nodes (10): Assets And Data, Common Commands, Content Work, Deployment, First Pass, Hugo, Hugo Modules And Themes, Multilingual Sites (+2 more)

### Community 49 - "mdbook/SKILL.md"
Cohesion: 0.18
Nodes (8): For developers, mdBook for Developers (Preprocessors & Backends), The build process, Using `mdbook` as a library, KDP manuscript workflow, Outputs, Source structure, Validation

### Community 51 - "install.ps1"
Cohesion: 0.33
Nodes (7): Ensure-Directory(), Get-BackupPath(), Get-NormalizedPath(), Install-RecommendedPlugins(), Link-ManagedPath(), Test-LinkTargetsSource(), Write-DryRunCommand()

### Community 52 - "Phase 1: Foundation"
Cohesion: 0.20
Nodes (9): Dependencies and risks, Exit criteria, Included work, Outcome, Phase 1: Foundation, Phase 2: Core workflow, Phase 3: Release readiness, Project roadmap (+1 more)

### Community 53 - "InstructorDashboard.tsx"
Cohesion: 0.19
Nodes (10): CalendarTab(), DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab(), WEEKDAY_NAMES, WEEKDAY_ORDER (+2 more)

### Community 54 - "PR readiness"
Cohesion: 0.20
Nodes (8): Contributor-fork pull requests, Review threads, Synchronize safely, Final report, Hard gates, PR readiness, Pull request evidence, Workflow

### Community 55 - "quickshell-qmllint"
Cohesion: 0.29
Nodes (8): quickshell-qmllint script, abs_path(), append_root_if_exists(), discover_qml_roots(), find_root(), make_qmldir_for_module(), QML_IMPORT_PATH, usage()

### Community 57 - "Codex configuration layout"
Cohesion: 0.20
Nodes (9): Codex configuration layout, Direct `CODEX_HOME` use, GitHub project trust, Local model profiles, Plugins and MCP servers, Skill location migration, Verification, What Codex loads automatically (+1 more)

### Community 58 - "supabase.ts"
Cohesion: 0.24
Nodes (7): RealtimeEvent, RealtimeRefreshSubscription, UseRealtimeRefreshOptions, supabase, MetricCard, OverviewTab(), OverviewTabProps

### Community 59 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 60 - "Project instructions"
Cohesion: 0.25
Nodes (7): Architecture, Commands, Documentation routing, Project instructions, Purpose, Validation, Working boundaries

### Community 62 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, design:lint, design:tokens, dev, gate, icons, lint (+6 more)

### Community 63 - "Running `mdbook` in continuous integration"
Cohesion: 0.25
Nodes (7): 404 handling, Building from source, Deploying, Installing mdBook, Pre-compiled binaries, Running `mdbook` in continuous integration, Running tests

### Community 64 - "Anatomy of a book"
Cohesion: 0.25
Nodes (7): Anatomy of a book, `book.toml`, Creating a book, Initializing a book, Publishing a book, Source files, `SUMMARY.md`

### Community 65 - "bash-scripting"
Cohesion: 0.29
Nodes (6): bash-scripting, Diagnostics, Implementation rules, Shell selection, Validation, Workflow

### Community 66 - "is-react-component.ts"
Cohesion: 0.53
Nodes (5): isClassComponent(), isForwardRefComponent(), isFunctionComponent(), isReactComponent(), ReactComponent

### Community 67 - "Alternative backends"
Cohesion: 0.29
Nodes (7): Alternative backends, Configuration, Enabling the backend, Inspecting the book, Output and signalling failure, Setting up, Wrapping up

### Community 68 - "}"
Cohesion: 0.29
Nodes (7): }, `class="hidden"`, `class="left"` and `"right"`, Controlling page \<title\>, Font-Awesome icons, HTML classes provided by mdBook, Inserting runnable Rust files

### Community 69 - "mdBook-specific features"
Cohesion: 0.29
Nodes (7): Hiding code lines, Including a file but initially hiding all except specified lines, Including files, Including portions of a file, mdBook-specific features, Rust code block attributes, Rust playground

### Community 70 - "generate-references.sh"
Cohesion: 0.48
Nodes (4): copy_page(), merge_pages(), render_page(), generate-references.sh script

### Community 71 - "Quickshell QML Linting"
Cohesion: 0.29
Nodes (6): Local qs.* Module Maps, LSP Notes, Manual Pattern, Preferred Command, Quickshell QML Linting, Why Plain qmllint Fails

### Community 72 - "YouTube Thumbnail"
Cohesion: 0.29
Nodes (6): Core Rules, Delivery QA, Image Tool Guidance, Visual QA, Workflow, YouTube Thumbnail

### Community 73 - "Global Codex instructions"
Cohesion: 0.29
Nodes (6): Acceptance evidence, Command execution, Global Codex instructions, Scope selection, Task interpretation, Working style

### Community 74 - "Skills for Codex"
Cohesion: 0.29
Nodes (6): Authoring rules, Discovery locations, Purpose, Repository skills, Required layout, Skills for Codex

### Community 75 - "AI development workflow"
Cohesion: 0.29
Nodes (6): AI development workflow, Complete lifecycle, Documentation rule, Project file roles, Required pull request evidence, Security baseline

### Community 76 - "pull_request_template.md"
Cohesion: 0.29
Nodes (6): Approach, Automated validation, Limitations and follow-up, Manual testing, Problem, Review

### Community 77 - "ai-project-manager"
Cohesion: 0.33
Nodes (5): ai-project-manager, Diagnostics, Safety Rules, Validation, Workflow

### Community 78 - "forgejo-maintainer"
Cohesion: 0.33
Nodes (5): Diagnostics, forgejo-maintainer, Safety Rules, Validation, Workflow

### Community 79 - "homelab-admin"
Cohesion: 0.33
Nodes (5): Diagnostics, homelab-admin, Safety Rules, Validation, Workflow

### Community 80 - "linux-sysadmin"
Cohesion: 0.33
Nodes (5): Diagnostics, linux-sysadmin, Safety Rules, Validation, Workflow

### Community 81 - "Installation"
Cohesion: 0.33
Nodes (5): Build from source using Rust, Installation, Installing the latest master version, Modifying and contributing, Pre-compiled binaries

### Community 82 - "Reading books"
Cohesion: 0.33
Nodes (5): Code blocks, Navigation, Reading books, Search, Top menu bar

### Community 83 - "podman-operator"
Cohesion: 0.33
Nodes (5): Diagnostics, podman-operator, Safety Rules, Validation, Workflow

### Community 84 - "python-ai"
Cohesion: 0.33
Nodes (5): Diagnostics, python-ai, Safety Rules, Validation, Workflow

### Community 85 - "Build, Run, and Package Quickshell"
Cohesion: 0.33
Nodes (5): Build, Run, and Package Quickshell, Install Tooling, Run Configs, Runtime Validation, Source Builds

### Community 86 - "Quickshell documentation map"
Cohesion: 0.33
Nodes (5): Common types, Core guides, Quickshell documentation map, Service modules, Upstream state

### Community 87 - "Quickshell"
Cohesion: 0.33
Nodes (5): Core Workflow, Fast Commands, Guardrails, Quickshell, Resources

### Community 88 - "rust-cli"
Cohesion: 0.33
Nodes (5): Diagnostics, rust-cli, Safety Rules, Validation, Workflow

### Community 89 - "Wayfinder"
Cohesion: 0.33
Nodes (5): Files, Mapping Rules, Validation, Wayfinder, Workflow

### Community 90 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 92 - "}"
Cohesion: 0.50
Nodes (5): }, assert_eq!(x, 3);, fn add_one(num: i32) -> i32 {, fn main() {, num + 1

### Community 94 - "mdBook"
Cohesion: 0.40
Nodes (5): mdBook, Reference maintenance, Reference routing, Validation, Workflow

### Community 95 - "Astra configuration and instruction audit"
Cohesion: 0.40
Nodes (4): Astra configuration and instruction audit, Findings and changes, Global scope and security, Model defaults

### Community 96 - "test-install.sh"
Cohesion: 0.70
Nodes (3): fail(), test-install.sh script, assert_link()

### Community 97 - "Titus AI tasks"
Cohesion: 0.40
Nodes (4): Completed phase: Workflow alignment, Completion rule, Current phase: Enforced repository governance, Titus AI tasks

### Community 98 - "Project tasks"
Cohesion: 0.50
Nodes (3): Completed, Current phase, Project tasks

### Community 99 - "Preprocessors"
Cohesion: 0.50
Nodes (4): Hints for implementing a preprocessor, Hooking into MDBook, Implementing a preprocessor with a different language, Preprocessors

### Community 100 - "MathJax support"
Cohesion: 0.50
Nodes (3): Block equations, Inline equations, MathJax support

### Community 101 - "Introduction"
Cohesion: 0.50
Nodes (3): Contributing, Introduction, License

### Community 102 - "summary.md"
Cohesion: 0.50
Nodes (3): Reference guide, Summary, User guide

### Community 103 - "SUMMARY.md"
Cohesion: 0.50
Nodes (3): Example, Structure, SUMMARY.md

### Community 104 - "graphify reference: add a URL and watch a folder"
Cohesion: 0.50
Nodes (3): For /graphify add, For --watch, graphify reference: add a URL and watch a folder

### Community 105 - "graphify reference: commit hook and native CLAUDE.md integration"
Cohesion: 0.50
Nodes (3): For git commit hook, For native CLAUDE.md integration, graphify reference: commit hook and native CLAUDE.md integration

### Community 106 - "graphify reference: incremental update and cluster-only"
Cohesion: 0.50
Nodes (3): For --cluster-only, For --update (incremental re-extraction), graphify reference: incremental update and cluster-only

### Community 108 - "validate.sh"
Cohesion: 0.83
Nodes (3): fail(), validate.sh script, windows_symlink_supported()

### Community 135 - "Titus AI specification"
Cohesion: 0.18
Nodes (10): Acceptance criteria, Architecture, Compatibility, Non-goals, Problem, Required behavior, Security and privacy, Titus AI specification (+2 more)

### Community 138 - "contrast-audit.cjs"
Cohesion: 0.32
Nodes (7): { chromium }, cssFile, fs, lum(), parse(), path, ratio()

### Community 146 - "package.json"
Cohesion: 0.29
Nodes (6): allowScripts, esbuild@0.28.1, name, private, type, version

### Community 147 - "generate-icons.py"
Cohesion: 0.33
Nodes (3): mark(), Generates the DevSched PWA icon set from the same mark as…, The calendar-grid-with-nodes mark, on a 120x120 viewBox. `scale` shrinks the…

### Community 149 - "AuthScreen.tsx"
Cohesion: 0.07
Nodes (30): App(), AuthLoading(), AuthLoadingProps, DEFAULT_MESSAGES, DevSchedIcon(), DevSchedIconProps, GoogleLogo(), Auth() (+22 more)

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
- **716 isolated node(s):** `supabase`, `name`, `private`, `version`, `type` (+711 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `supabase.ts` to `AppShell.tsx`, `Projects.tsx`, `DashboardTab.tsx`, `Dashboard.tsx`, `ProjectWorkspaceScreen.tsx`, `Notifications.tsx`, `CoursesOversightTab.tsx`, `useAuth`, `Profile.tsx`, `AuthScreen.tsx`, `StudentsTab.tsx`, `AuditLogsTab.tsx`, `AcademicCalendar.tsx`, `AnnouncementsTab.tsx`, `Tasks.tsx`, `AdminDashboard.tsx`, `profilePii.ts`, `CourseWorkspaceScreen.tsx`, `ProjectsOversightTab.tsx`, `Courses.tsx`, `InstructorDashboard.tsx`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `useAuth` to `AppShell.tsx`, `App.tsx`, `CourseWorkspaceScreen.tsx`, `DashboardTab.tsx`, `Projects.tsx`, `Dashboard.tsx`, `Courses.tsx`, `PriorityMatrix.tsx`, `ProjectWorkspaceScreen.tsx`, `Notifications.tsx`, `Profile.tsx`, `InstructorDashboard.tsx`, `StudentsTab.tsx`, `AcademicCalendar.tsx`, `Tasks.tsx`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Why does `getProfiles()` connect `DashboardTab.tsx` to `profilePii.ts`, `CourseWorkspaceScreen.tsx`, `Projects.tsx`, `ProjectsOversightTab.tsx`, `Courses.tsx`, `Dashboard.tsx`, `ProjectWorkspaceScreen.tsx`, `InstructorDashboard.tsx`, `StudentsTab.tsx`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **What connects `supabase`, `name`, `private` to the rest of the system?**
  _716 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `cli.md` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._
- **Should `AppShell.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05576441102756892 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._