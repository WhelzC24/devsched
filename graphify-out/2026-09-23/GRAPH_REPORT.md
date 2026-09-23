# Graph Report - devsched  (2026-09-23)

## Corpus Check
- 353 files · ~193,036 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2028 nodes · 2863 edges · 278 communities (218 shown, 60 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.57)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e1f300c5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- cli.md
- AppShell.tsx
- devDependencies
- App.tsx
- tooltip.tsx
- Projects.tsx
- Skeleton.tsx
- compilerOptions
- Dashboard.tsx
- ProjectComments.tsx
- compilerOptions
- StudentsTab.tsx
- useNotifications.ts
- useTasks.ts
- avatar.tsx
- GroupProjectsOverview.tsx
- Project Task Authority and Task-Scope Separation Design
- configuration.md
- avatars.ts
- What You Must Do When Invoked
- dependencies
- Markdown
- Tasks.tsx
- DevSched specification
- Specification
- design-tokens.cjs
- PriorityMatrix.tsx
- DevSched
- Task
- profiles
- AnnouncementsTab.tsx
- DevSched Data-Gathering Readiness Checklist
- table.tsx
- AdminDashboard.tsx
- theme.md
- Notification QA, 2026-09-14
- Phase 2: Workflow alignment
- CourseWorkspaceScreen.tsx
- Portal QA Improvements Implementation Plan
- ProjectsOversightTab.tsx
- ProjectWorkspaceScreen.tsx
- taskDisplayStatus
- Project specification
- install.sh
- Help.tsx
- tsconfig.json
- Repository instructions
- Hugo
- checkbox.tsx
- mdbook/SKILL.md
- 20260726_001_encrypt_profile_pii_with_vault_key.sql
- install.ps1
- Phase 1: Foundation
- Titus AI specification
- PR readiness
- quickshell-qmllint
- sonner
- Codex configuration layout
- 20260718_005_project_workspace.sql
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
- button.tsx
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
- projectWorkspaceTypes.ts
- 20260718_003_course_workspace.sql
- Astra configuration and instruction audit
- test-install.sh
- Titus AI tasks
- Project tasks
- taskScope.ts
- useAuth
- Introduction
- summary.md
- File Structure
- graphify reference: add a URL and watch a folder
- graphify reference: commit hook and native CLAUDE.md integration
- graphify reference: incremental update and cluster-only
- test-install.ps1
- validate.sh
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- CLAUDE.md
- extraction-spec.md
- 20260920_002_enforce_project_task_authority.sql
- Extensions
- instructor/ScheduleTab.tsx
- public.prevent_profile_role_escalation
- input.tsx
- AmbientBackground.tsx
- 20260810_004_push_webhook.sql
- public.respond_to_leader_transfer_request
- RouteErrorBoundary
- public.project_leader_transfer_requests
- KDP manuscript workflow
- 20260607_001_tasks_projects_schema.sql
- 20260826_002_profiles_avatar_url_rpc.sql
- 20260718_006_private_project_owner_trigger.sql
- 20260724_009_restrict_project_task_assignees_to_students.sql
- 20260606_001_auth_trigger.sql
- 20260810_002_notification_settings.sql
- private.check_due_date_reminders
- public.member_of
- DESIGN.md
- 20260619_001_rls_select_broken_flows.sql
- private.is_enrolled_in_section
- contrast-audit.cjs
- public.join_course_by_code
- public.push_subscriptions
- public.get_push_vault_secret
- project_task_schema.sql
- package.json
- generate-icons.py
- public.projects
- AuthScreen.tsx
- proof-sheet.cjs
- verify-pwa.py
- NotificationPermissionPrompt.tsx
- project_members
- generate-splash.py
- projects
- Open Source Product References
- pill.tsx
- InstallPrompt.tsx
- projects
- AuditLogsTab.tsx
- admin/ScheduleTab.tsx
- lucide-react
- projects
- react-dom
- @tanstack/react-table
- accordion.tsx
- projects
- index.ts
- PersonalTaskEditor.tsx
- useOnlineStatus.ts
- Profile.tsx
- usePushNotifications.ts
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
- 20260912140438_log_project_task_movements.sql
- Core Roles
- test-project-movements.mjs
- DevSched Domain Glossary
- CoursesOversightTab.tsx
- Handlebars helpers
- react
- vite-plugin-pwa
- UpdateToast.tsx
- PageTransition.tsx
- public.project_activity
- public.project_activity
- OfflineIndicator.tsx
- @popperjs/core
- UsersTab.tsx
- AcademicCalendar.tsx
- @fontsource/ibm-plex-mono
- 20260923100424_notify_course_announcements.sql
- project_authority_schema.sql
- MathJax support
- 20260920_003_project_announcements.sql
- Invariants
- Required behavior
- SUMMARY.md
- public.notification_settings
- test-project-authority.mjs
- public.project_activity
- bootstrap

## God Nodes (most connected - your core abstractions)
1. `useAuth()` - 46 edges
2. `supabase` - 37 edges
3. `getProfiles()` - 24 edges
4. `compilerOptions` - 20 edges
5. `ProjectWorkspace()` - 18 edges
6. `useTasks()` - 18 edges
7. `compilerOptions` - 16 edges
8. `scripts` - 15 edges
9. `DevSched specification` - 15 edges
10. `Skeleton()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `IndexRedirect()` --calls--> `useAuth()`  [EXTRACTED]
  src/App.tsx → src/hooks/useAuth.ts
- `getProfiles()` --indirect_call--> `profile()`  [INFERRED]
  src/lib/profilePii.ts → src/features/projects/ProjectWorkspaceScreen.test.tsx
- `CoursesOversightTab()` --indirect_call--> `profile()`  [INFERRED]
  src/pages/admin/CoursesOversightTab.tsx → src/features/projects/ProjectWorkspaceScreen.test.tsx
- `Dashboard()` --indirect_call--> `needsStudentAction()`  [INFERRED]
  src/pages/Dashboard.tsx → src/features/tasks/studentTaskState.ts
- `PriorityMatrix()` --indirect_call--> `needsStudentAction()`  [INFERRED]
  src/pages/PriorityMatrix.tsx → src/features/tasks/studentTaskState.ts

## Import Cycles
- None detected.

## Communities (278 total, 60 thin omitted)

### Community 0 - "cli.md"
Cohesion: 0.06
Nodes (34): `--chapter`, Command-line tool, `--dest-dir`, `--dest-dir`, `--dest-dir`, `--dest-dir`, Disable tests on a code block, `--force` (+26 more)

### Community 1 - "AppShell.tsx"
Cohesion: 0.06
Nodes (41): Dropdown, DropdownContext, DropdownContextValue, DropdownItem(), DropdownItemProps, DropdownMenuContext, DropdownMenuContextValue, DropdownMenuProps (+33 more)

### Community 2 - "devDependencies"
Cohesion: 0.04
Nodes (47): chrome-devtools-mcp, @electric-sql/pglite, esbuild, eslint, @eslint/js, eslint-plugin-jsx-a11y, eslint-plugin-react-hooks, eslint-plugin-react-refresh (+39 more)

### Community 3 - "App.tsx"
Cohesion: 0.07
Nodes (23): About, AdminDashboard, Auth, Calendar, Courses, CourseWorkspace, Dashboard, ForgotPassword (+15 more)

### Community 4 - "tooltip.tsx"
Cohesion: 0.22
Nodes (6): placementClass, TooltipButtonProps, TooltipProps, TooltipTriggerContext, TooltipTriggerContextValue, TooltipTriggerProps

### Community 5 - "Projects.tsx"
Cohesion: 0.12
Nodes (19): SegmentedControl(), SegmentedControlOption, SegmentedControlProps, buildProjectSummary(), clamp2, CourseOption, CourseSectionRef, EnrollmentCourseOptionRow (+11 more)

### Community 6 - "Skeleton.tsx"
Cohesion: 0.12
Nodes (14): CardSkeleton(), cardSurface, DashboardSkeleton(), TaskContextInput, TaskLoadError(), colorCycle, Course, CourseColor (+6 more)

### Community 7 - "compilerOptions"
Cohesion: 0.07
Nodes (28): DOM, src, vite/client, vite-plugin-pwa/client, vite-plugin-pwa/react, compilerOptions, allowImportingTsExtensions, baseUrl (+20 more)

### Community 8 - "Dashboard.tsx"
Cohesion: 0.12
Nodes (21): Skeleton(), DashboardCalendar(), DashboardCalendarProps, DashboardGroupProjects(), DashboardGroupProjectsProps, DashboardGroupProject, DashboardMemberFace, DashboardMemberProfile (+13 more)

### Community 9 - "ProjectComments.tsx"
Cohesion: 0.24
Nodes (7): Textarea(), TextareaBaseProps, TextareaProps, formatAcademicDateTime(), initialsFromName(), ProjectComments(), ProjectComment

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (20): vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 11 - "StudentsTab.tsx"
Cohesion: 0.12
Nodes (20): fillColors, ProgressBar(), ProgressBarColor, ProgressBarProps, trackHeights, SortableHead(), SortableHeadProps, nextSortState() (+12 more)

### Community 12 - "useNotifications.ts"
Cohesion: 0.07
Nodes (35): PageLayout(), PageLayoutProps, PageSidebar(), PageSidebarProps, ListSkeleton(), TabTransition(), AppNotification, ChangeListener (+27 more)

### Community 13 - "useTasks.ts"
Cohesion: 0.22
Nodes (12): deriveStudentTaskState(), needsStudentAction(), StudentTaskView, SubmissionState, assignment, mapCreateOptions(), TaskCreateOptions, TasksState (+4 more)

### Community 14 - "avatar.tsx"
Cohesion: 0.18
Nodes (9): Avatar(), AvatarProps, AvatarSizeSpec, AvatarStack(), AvatarStackMember, AvatarStackProps, sizes, statusColors (+1 more)

### Community 15 - "GroupProjectsOverview.tsx"
Cohesion: 0.11
Nodes (19): deadline(), deriveProjectStatus(), ProjectHealthInput, ProjectStatus, base, now, open, useProjectHealthClock() (+11 more)

### Community 16 - "Project Task Authority and Task-Scope Separation Design"
Cohesion: 0.08
Nodes (24): Activity and notification behavior, Administrator, Announcements and comments, Authority model, Course assignments, Database authorization boundaries, Domain definitions, Error handling (+16 more)

### Community 17 - "configuration.md"
Cohesion: 0.07
Nodes (27): Build options, Configuration, Configuring Preprocessors, Configuring Renderers, Custom backend commands, Custom preprocessor configuration, Environment variables, General configuration (+19 more)

### Community 18 - "avatars.ts"
Cohesion: 0.29
Nodes (11): ProfilePictureField(), ProfilePictureFieldProps, ACCEPT_ATTRIBUTE, ACCEPTED_AVATAR_TYPES, FILE_EXTENSIONS, importProviderAvatar(), MAX_AVATAR_BYTES, removeAvatar() (+3 more)

### Community 19 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Honesty Rules, Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 20 - "dependencies"
Cohesion: 0.13
Nodes (15): date-fns, @dnd-kit/core, @fontsource/archivo, @fontsource/ibm-plex-sans, framer-motion, dependencies, date-fns, @dnd-kit/core (+7 more)

### Community 21 - "Markdown"
Cohesion: 0.20
Nodes (9): A heading, A smaller heading, Headings, Images, Links, Lists, Markdown, Text and paragraphs (+1 more)

### Community 22 - "Tasks.tsx"
Cohesion: 0.13
Nodes (12): Select(), SelectItem(), SelectItemProps, SelectProps, canDragTask(), TaskDragCandidate, compareTaskPriority(), ranks (+4 more)

### Community 23 - "DevSched specification"
Cohesion: 0.15
Nodes (13): Acceptance criteria, Architecture, Authority, Compatibility, DevSched specification, Known limitations, Modules, Non-goals (+5 more)

### Community 24 - "Specification"
Cohesion: 0.11
Nodes (15): Q-001: Question name, Wayfinder Answers, Blocked, Completed, Destination, Fog, Frontier, Wayfinder Map (+7 more)

### Community 25 - "design-tokens.cjs"
Cohesion: 0.14
Nodes (11): dark, design, light, mapped, NOT_IN_CSS, problems, { readFileSync }, { resolve, dirname } (+3 more)

### Community 26 - "PriorityMatrix.tsx"
Cohesion: 0.16
Nodes (12): CardProps, TaskAssigneeDetail(), TaskAssigneeDetailProps, taskWorkspaceHref(), classifyTask(), daysUntil(), MatrixTask, PriorityMatrix() (+4 more)

### Community 27 - "DevSched"
Cohesion: 0.15
Nodes (13): Deployment, Design System, Development Tooling, DevSched, Getting Started, Hostinger automatic deployment (GitHub Actions + FTP), Main Modules, Repository Notes (+5 more)

### Community 28 - "Task"
Cohesion: 0.21
Nodes (7): task, canManagePersonalTask(), Task, mock, scroll, Tasks(), mock

### Community 29 - "profiles"
Cohesion: 0.11
Nodes (19): course_sections, enrollments, institutional_events, profiles, profiles_updated_at, set_profiles_updated_at(), auth.users, institutional_events (+11 more)

### Community 30 - "AnnouncementsTab.tsx"
Cohesion: 0.17
Nodes (13): announcementsService, NotificationInsert, Announcement, ANNOUNCEMENT_TYPES, AnnouncementAudience, AnnouncementsTab(), AnnouncementType, audienceLabels (+5 more)

### Community 31 - "DevSched Data-Gathering Readiness Checklist"
Cohesion: 0.14
Nodes (14): Admin Workflow Script, Backend/Security Checks, Bug Severity Rules, Critical Pass Criteria, Demo Accounts, DevSched Data-Gathering Readiness Checklist, Freeze Rule, Goal (+6 more)

### Community 32 - "table.tsx"
Cohesion: 0.18
Nodes (5): TableCellProps, TableContext, TableHeadProps, TableRootProps, TableRowProps

### Community 33 - "AdminDashboard.tsx"
Cohesion: 0.22
Nodes (7): CALENDAR_EVENT_TYPES, parseScheduleCsv(), CalendarTab(), MetricCard, OverviewTab(), OverviewTabProps, LiveEvent

### Community 34 - "theme.md"
Cohesion: 0.22
Nodes (8): Custom theme, Customizing the editor, Editor, Improve default theme, mdBook Theme Customization, Supported languages, Syntax highlighting, Theme

### Community 35 - "Notification QA, 2026-09-14"
Cohesion: 0.33
Nodes (5): Changes and checks, Cleanup, Environment, Notification QA, 2026-09-14, Observations

### Community 36 - "Phase 2: Workflow alignment"
Cohesion: 0.14
Nodes (13): Exit criteria, Exit criteria, Exit criteria, Included work, Included work, Outcome, Outcome, Outcome (+5 more)

### Community 37 - "CourseWorkspaceScreen.tsx"
Cohesion: 0.11
Nodes (30): formatAcademicDate(), CourseProjectAdministration(), CourseProjectCreateInput, createCourseProjectWithRoster(), createIndividualCourseProjects(), persistCourseProjectRoster(), CourseWorkspace(), isDueWithinDays() (+22 more)

### Community 38 - "Portal QA Improvements Implementation Plan"
Cohesion: 0.12
Nodes (16): Assignment presentation, Execution record - September 13, 2026, Final integration and readiness, Plan review, Portal QA Improvements Implementation Plan, Project health, Proposed product rules, Recommended order (+8 more)

### Community 39 - "ProjectsOversightTab.tsx"
Cohesion: 0.24
Nodes (10): CourseSection, formatCourseName(), formatDate(), Profile, Project, ProjectMember, ProjectRow, ProjectsOversightTab() (+2 more)

### Community 40 - "ProjectWorkspaceScreen.tsx"
Cohesion: 0.16
Nodes (16): canEditProjectTask(), canMoveProjectTask(), ProjectActorRole, projectCapabilities, ProjectCapabilityInput, ProjectTaskAuthorityInput, boardColumns, clamp2 (+8 more)

### Community 41 - "taskDisplayStatus"
Cohesion: 0.25
Nodes (9): taskContextLabel, isOpenTask(), DashboardSummary(), DashboardSummaryProps, DashboardTodayTasks(), DashboardTodayTasksProps, taskDisplayStatus(), Progress() (+1 more)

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
Cohesion: 0.13
Nodes (13): For developers, Hints for implementing a preprocessor, Hooking into MDBook, Implementing a preprocessor with a different language, mdBook for Developers (Preprocessors & Backends), Preprocessors, The build process, Using `mdbook` as a library (+5 more)

### Community 50 - "20260726_001_encrypt_profile_pii_with_vault_key.sql"
Cohesion: 0.18
Nodes (7): private.encrypt_profiles_pii_on_write, private.profile_pii_key(), profiles_encrypt_pii_on_write, public.get_admin_profiles_decrypted(), public.get_profiles_decrypted(), public.profiles, vault.decrypted_secrets

### Community 51 - "install.ps1"
Cohesion: 0.33
Nodes (7): Ensure-Directory(), Get-BackupPath(), Get-NormalizedPath(), Install-RecommendedPlugins(), Link-ManagedPath(), Test-LinkTargetsSource(), Write-DryRunCommand()

### Community 52 - "Phase 1: Foundation"
Cohesion: 0.20
Nodes (9): Dependencies and risks, Exit criteria, Included work, Outcome, Phase 1: Foundation, Phase 2: Core workflow, Phase 3: Release readiness, Project roadmap (+1 more)

### Community 53 - "Titus AI specification"
Cohesion: 0.20
Nodes (10): Acceptance criteria, Architecture, Compatibility, Non-goals, Problem, Required behavior, Security and privacy, Titus AI specification (+2 more)

### Community 54 - "PR readiness"
Cohesion: 0.20
Nodes (8): Contributor-fork pull requests, Review threads, Synchronize safely, Final report, Hard gates, PR readiness, Pull request evidence, Workflow

### Community 55 - "quickshell-qmllint"
Cohesion: 0.29
Nodes (8): quickshell-qmllint script, abs_path(), append_root_if_exists(), discover_qml_roots(), find_root(), make_qmldir_for_module(), QML_IMPORT_PATH, usage()

### Community 57 - "Codex configuration layout"
Cohesion: 0.20
Nodes (9): Codex configuration layout, Direct `CODEX_HOME` use, GitHub project trust, Local model profiles, Plugins and MCP servers, Skill location migration, Verification, What Codex loads automatically (+1 more)

### Community 58 - "20260718_005_project_workspace.sql"
Cohesion: 0.27
Nodes (9): public.add_project_owner_membership, add_project_owner_membership_trigger, private.can_manage_project(), private.is_project_member(), public.project_activity, public.project_comments, public.profiles, public.project_members (+1 more)

### Community 59 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 60 - "Project instructions"
Cohesion: 0.25
Nodes (7): Architecture, Commands, Documentation routing, Project instructions, Purpose, Validation, Working boundaries

### Community 62 - "scripts"
Cohesion: 0.13
Nodes (15): scripts, build, design:lint, design:tokens, dev, gate, icons, lint (+7 more)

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
Cohesion: 0.11
Nodes (19): }, }, assert_eq!(x, 3);, `class="hidden"`, `class="left"` and `"right"`, Controlling page \<title\>, fn add_one(num: i32) -> i32 {, fn main() { (+11 more)

### Community 69 - "button.tsx"
Cohesion: 0.22
Nodes (10): Button(), ButtonColor, ButtonProps, ButtonSize, colorClasses, CommonProps, gapClasses, LinkProps (+2 more)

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

### Community 92 - "projectWorkspaceTypes.ts"
Cohesion: 0.15
Nodes (16): ProjectAnnouncements(), mock, ProjectTaskEditor(), ProjectTaskUpdate, CourseSection, EnrollmentStudentRow, InviteForm, LeaderTransferRequest (+8 more)

### Community 94 - "20260718_003_course_workspace.sql"
Cohesion: 0.27
Nodes (9): public.assignment_submissions, public.course_materials, public.course_posts, public.is_enrolled_in_section(), public, public.course_sections, public.enrollments, public.profiles (+1 more)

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

### Community 99 - "taskScope.ts"
Cohesion: 0.24
Nodes (8): isTaskInRoleWorkload(), taskScope, TaskScopeInput, assignment, personal, project, WorkloadActor, WorkloadTask

### Community 100 - "useAuth"
Cohesion: 0.15
Nodes (20): Props, ProtectedRoute(), taskScopeLabel(), logAuditEvent(), ProfileRole, SessionState, useAuth(), getProfiles() (+12 more)

### Community 101 - "Introduction"
Cohesion: 0.50
Nodes (3): Contributing, Introduction, License

### Community 102 - "summary.md"
Cohesion: 0.50
Nodes (3): Reference guide, Summary, User guide

### Community 103 - "File Structure"
Cohesion: 0.12
Nodes (16): Completion Evidence, Database and database tests, File Structure, Global Constraints, Instructor and student task surfaces, Notifications and documentation, Project and course workspaces, Review Focus (+8 more)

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

### Community 113 - "20260920_002_enforce_project_task_authority.sql"
Cohesion: 0.16
Nodes (12): add_project_owner_membership_trigger, private.can_administer_course_project(), private.can_announce_project(), private.can_manage_project_membership(), private.can_manage_project_work(), private.can_view_project(), private.is_active_student_project_member(), private.add_project_owner_membership (+4 more)

### Community 114 - "Extensions"
Cohesion: 0.22
Nodes (9): Admonitions, Definition lists, Extensions, Footnotes, Heading attributes, Smart punctuation, Strikethrough, Tables (+1 more)

### Community 116 - "instructor/ScheduleTab.tsx"
Cohesion: 0.32
Nodes (7): DeadlineEntry, formatDate(), InstitutionalEventRow, ScheduleEntry, ScheduleTab(), WEEKDAY_NAMES, WEEKDAY_ORDER

### Community 117 - "public.prevent_profile_role_escalation"
Cohesion: 0.25
Nodes (5): public.prevent_profile_role_escalation(), public.course_sections, public.profiles, public.project_members, public.projects

### Community 118 - "input.tsx"
Cohesion: 0.22
Nodes (7): HintText(), HintTextProps, Input(), InputBaseProps, InputProps, Label(), LabelProps

### Community 120 - "20260810_004_push_webhook.sql"
Cohesion: 0.33
Nodes (4): private.notify_push_webhook, notifications_push_webhook, private.push_webhook_secret(), vault.decrypted_secrets

### Community 121 - "public.respond_to_leader_transfer_request"
Cohesion: 0.33
Nodes (5): public.project_leader_transfer_requests, public.respond_to_leader_transfer_request(), public.profiles, public.project_members, public.projects

### Community 122 - "RouteErrorBoundary"
Cohesion: 0.25
Nodes (3): RouteErrorBoundary, RouteErrorBoundaryProps, RouteErrorBoundaryState

### Community 123 - "public.project_leader_transfer_requests"
Cohesion: 0.47
Nodes (5): public.project_leader_transfer_requests, public.respond_to_leader_transfer_request(), public.profiles, public.project_members, public.projects

### Community 124 - "KDP manuscript workflow"
Cohesion: 0.40
Nodes (4): KDP manuscript workflow, Outputs, Source structure, Validation

### Community 126 - "20260607_001_tasks_projects_schema.sql"
Cohesion: 0.60
Nodes (4): projects_updated_at, set_projects_updated_at(), set_tasks_updated_at(), tasks_updated_at

### Community 127 - "20260826_002_profiles_avatar_url_rpc.sql"
Cohesion: 0.50
Nodes (3): public.get_admin_profiles_decrypted(), public.get_profiles_decrypted(), public.profiles

### Community 133 - "private.check_due_date_reminders"
Cohesion: 0.83
Nodes (3): private.check_due_date_reminders(), private.task_reminder_log, public.tasks

### Community 135 - "DESIGN.md"
Cohesion: 0.20
Nodes (9): Colors, Components, Do's and Don'ts, Elevation & Depth, Layout, Overview, Shapes, Typography (+1 more)

### Community 138 - "contrast-audit.cjs"
Cohesion: 0.13
Nodes (21): auditData(), { collectContrast, parseEvaluation }, fs, lum(), main(), parse(), path, ratio() (+13 more)

### Community 142 - "project_task_schema.sql"
Cohesion: 0.32
Nodes (6): public.notifications, public.profiles, public.project_activity, public.projects, public.tasks, public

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

### Community 159 - "Open Source Product References"
Cohesion: 0.40
Nodes (4): Classroom Reference: ClassroomIO, DevSched Direction, Open Source Product References, Project Tracking Reference: Plane

### Community 160 - "pill.tsx"
Cohesion: 0.18
Nodes (9): closeIsWhiteVariant, colorClasses, dotClasses, Pill(), PillColor, PillProps, sizeClasses, Card() (+1 more)

### Community 162 - "InstallPrompt.tsx"
Cohesion: 0.60
Nodes (4): BeforeInstallPromptEvent, InstallPrompt(), isIos(), isStandalone()

### Community 164 - "AuditLogsTab.tsx"
Cohesion: 0.32
Nodes (6): Pagination(), PaginationProps, Table, AuditLog, AuditLogsTab(), SortState

### Community 166 - "admin/ScheduleTab.tsx"
Cohesion: 0.53
Nodes (5): formatDate(), formatDateTime(), ScheduleTab(), ScheduleTabProps, ImportResult

### Community 174 - "accordion.tsx"
Cohesion: 0.33
Nodes (3): Accordion, AccordionItemProps, AccordionProps

### Community 178 - "index.ts"
Cohesion: 0.20
Nodes (5): admin, NotificationRecord, NotificationSettingsRow, PushSubscriptionRow, WebhookPayload

### Community 179 - "PersonalTaskEditor.tsx"
Cohesion: 0.31
Nodes (6): Modal(), ModalProps, dateField(), PersonalTaskEditor(), TaskPriority, TaskUpdateInput

### Community 181 - "useOnlineStatus.ts"
Cohesion: 0.83
Nodes (3): getSnapshot(), subscribe(), useOnlineStatus()

### Community 182 - "Profile.tsx"
Cohesion: 0.28
Nodes (7): AVATAR_BG, courseName(), Profile(), SECTION_OPTIONS, sectionSelectValue(), StudentSectionRow, YEAR_OPTIONS

### Community 184 - "usePushNotifications.ts"
Cohesion: 0.39
Nodes (7): getPermission(), isPushSupported(), NotificationSettingsRow, PushNotificationSettings, PushNotificationsState, urlBase64ToUint8Array(), usePushNotifications()

### Community 234 - "Core Roles"
Cohesion: 0.50
Nodes (4): Administrator, Core Roles, Instructor, Student

### Community 237 - "CoursesOversightTab.tsx"
Cohesion: 0.17
Nodes (14): CourseSection, CoursesOversightTab(), CourseTask, displayName(), emptyForm, Enrollment, formatDate(), Profile (+6 more)

### Community 239 - "Handlebars helpers"
Cohesion: 0.33
Nodes (6): Data, fa, Handlebars helpers, index.hbs, resource, toc

### Community 255 - "UsersTab.tsx"
Cohesion: 0.43
Nodes (7): DecryptedProfile, getAdminProfiles(), departmentLabel(), ProfileRow, SortState, sortValue(), UsersTab()

### Community 256 - "AcademicCalendar.tsx"
Cohesion: 0.07
Nodes (33): BoardColumn, BoardTask, DraggableCardRenderArgs, ProjectBoard(), Props, tasks, daysUntil(), statusEdgeClass() (+25 more)

### Community 259 - "20260923100424_notify_course_announcements.sql"
Cohesion: 0.40
Nodes (4): public.notify_course_announcement, notify_course_announcement, public.notify_course_announcement(), public.enrollments

### Community 260 - "project_authority_schema.sql"
Cohesion: 0.26
Nodes (13): add_project_owner_membership_trigger, private.can_manage_project(), private.is_project_member(), public.course_sections, public.enrollments, public.notification_settings, public.notifications, public.profiles (+5 more)

### Community 261 - "MathJax support"
Cohesion: 0.50
Nodes (3): Block equations, Inline equations, MathJax support

### Community 262 - "20260920_003_project_announcements.sql"
Cohesion: 0.14
Nodes (12): public.enforce_project_announcement_update, public.publish_project_announcement_events, public.touch_project_announcement_updated_at, enforce_project_announcement_update, public.project_announcements, public.publish_project_announcement_events(), publish_project_announcement_events, public (+4 more)

### Community 263 - "Invariants"
Cohesion: 0.33
Nodes (6): Academic language, never database shape, Features are described as DevSched modules, never as integrations, Invariants, Prioritisation is deterministic, never predictive, PWA qualification must survive every change, Row Level Security is load-bearing

### Community 265 - "Required behavior"
Cohesion: 0.33
Nodes (6): Access, Administrative, Collaborative, Offline and installation, Personalized Task Management, Required behavior

### Community 266 - "SUMMARY.md"
Cohesion: 0.50
Nodes (3): Example, Structure, SUMMARY.md

## Knowledge Gaps
- **860 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+855 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **60 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `supabase` connect `useAuth` to `AcademicCalendar.tsx`, `AppShell.tsx`, `Projects.tsx`, `Skeleton.tsx`, `Dashboard.tsx`, `StudentsTab.tsx`, `useNotifications.ts`, `useTasks.ts`, `GroupProjectsOverview.tsx`, `avatars.ts`, `AuthScreen.tsx`, `AnnouncementsTab.tsx`, `AdminDashboard.tsx`, `AuditLogsTab.tsx`, `CourseWorkspaceScreen.tsx`, `ProjectsOversightTab.tsx`, `ProjectWorkspaceScreen.tsx`, `Profile.tsx`, `projectWorkspaceTypes.ts`, `CoursesOversightTab.tsx`, `instructor/ScheduleTab.tsx`, `UsersTab.tsx`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `useAuth` to `AcademicCalendar.tsx`, `AppShell.tsx`, `App.tsx`, `CourseWorkspaceScreen.tsx`, `Skeleton.tsx`, `Projects.tsx`, `ProjectWorkspaceScreen.tsx`, `Dashboard.tsx`, `taskDisplayStatus`, `StudentsTab.tsx`, `useNotifications.ts`, `useTasks.ts`, `Task`, `avatars.ts`, `Profile.tsx`, `Tasks.tsx`, `PriorityMatrix.tsx`, `projectWorkspaceTypes.ts`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _860 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `cli.md` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._
- **Should `AppShell.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05576441102756892 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.0425531914893617 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._