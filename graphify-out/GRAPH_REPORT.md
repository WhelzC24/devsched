# Graph Report - .  (2026-07-17)

## Corpus Check
- 134 files · ~82,858 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 609 nodes · 717 edges · 102 communities (37 shown, 65 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 7 edges (avg confidence: 0.67)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Auth & Brand
- Build Tooling
- Docs & Metadata
- Core Routes
- Design System
- Academic Calendar
- TS Config
- Node/TS Config
- Project Hooks
- i18n
- Shared Utils
- Admin Dashboard
- Auth Flow
- Audit & Notifications
- UI Tags
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67
- Community 68
- Community 69
- Community 70
- Community 71
- Community 72
- Community 73
- Community 74
- Community 75
- Community 76
- Community 77
- Community 78
- Community 79
- Community 81
- Community 83
- Community 88
- Community 89
- Community 90
- Community 92
- Community 93
- Community 94
- Community 95
- Community 96
- Community 97
- Community 98
- Community 99
- Community 100
- Community 101

## God Nodes (most connected - your core abstractions)
1. `supabase` - 28 edges
2. `useAuth()` - 26 edges
3. `title_i18n` - 19 edges
4. `description_i18n` - 19 edges
5. `compilerOptions` - 19 edges
6. `compilerOptions` - 16 edges
7. `od` - 13 edges
8. `tags` - 12 edges
9. `useNotifications()` - 9 edges
10. `useTasks()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `OverviewTab()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/admin/OverviewTab.tsx → src/pages/Calendar.tsx
- `Resources()` --references--> `react`  [EXTRACTED]
  src/pages/Resources.tsx → package.json
- `DashboardTab()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/instructor/DashboardTab.tsx → src/hooks/useAuth.ts
- `ProjectsTab()` --calls--> `useAuth()`  [EXTRACTED]
  src/pages/instructor/ProjectsTab.tsx → src/hooks/useAuth.ts
- `AdminDashboard()` --indirect_call--> `Calendar()`  [INFERRED]
  src/pages/AdminDashboard.tsx → src/pages/Calendar.tsx

## Import Cycles
- None detected.

## Communities (102 total, 65 thin omitted)

### Community 0 - "Auth & Brand"
Cohesion: 0.07
Nodes (29): AuthLoadingProps, DEFAULT_MESSAGES, DevSchedIcon(), DevSchedIconProps, ACADEMIC_LINKS, ADMIN_LINKS, getInitials(), INSTRUCTOR_LINKS (+21 more)

### Community 1 - "Build Tooling"
Cohesion: 0.05
Nodes (39): esbuild, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals, jsdom, devDependencies (+31 more)

### Community 2 - "Docs & Metadata"
Cohesion: 0.06
Nodes (32): author, name, url, compat, agentSkills, description, description_i18n, ar (+24 more)

### Community 3 - "Core Routes"
Cohesion: 0.07
Nodes (22): AdminDashboard, Auth, Calendar, Courses, Dashboard, Help, InstructorDashboard, Notifications (+14 more)

### Community 4 - "Design System"
Cohesion: 0.07
Nodes (30): assets, designSystem, skills, primary, od, capabilities, context, inputs (+22 more)

### Community 5 - "Academic Calendar"
Cohesion: 0.10
Nodes (25): AcademicCalendar(), AcademicCalendarProps, CalendarEvent, compactEventTitle(), EVENT_TYPES, formatKey(), LEGEND_LABELS, MOCKUP_COLORS (+17 more)

### Community 6 - "TS Config"
Cohesion: 0.08
Nodes (24): DOM, src, vite/client, compilerOptions, allowImportingTsExtensions, baseUrl, erasableSyntaxOnly, jsx (+16 more)

### Community 7 - "Node/TS Config"
Cohesion: 0.10
Nodes (20): node, vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection (+12 more)

### Community 8 - "Project Hooks"
Cohesion: 0.13
Nodes (10): ProjectMember, ProjectMembersState, Project, ProjectsState, ProjectStatus, projectMembersService, projectsService, tasksService (+2 more)

### Community 9 - "i18n"
Cohesion: 0.11
Nodes (19): title_i18n, ar, de, en, es, fr, id, it (+11 more)

### Community 10 - "Shared Utils"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+8 more)

### Community 11 - "Admin Dashboard"
Cohesion: 0.15
Nodes (9): AdminDashboard(), Calendar(), CalendarTab(), DeadlineEntry, ScheduleEntry, ScheduleTab(), WEEKDAY_NAMES, WEEKDAY_ORDER (+1 more)

### Community 12 - "Auth Flow"
Cohesion: 0.22
Nodes (10): IndexRedirect(), logAuditEvent(), ProfileRole, SessionState, useAuth(), Profile(), Progress(), TaskCounts (+2 more)

### Community 13 - "Audit & Notifications"
Cohesion: 0.24
Nodes (9): AuditEventType, AuditLog, Notification, NotificationType, Profile, ProfileRole, Task, TaskPriority (+1 more)

### Community 14 - "UI Tags"
Cohesion: 0.17
Nodes (12): tags, design, desktop, example, first-party, homepage, landing, marketing-page (+4 more)

### Community 15 - "Community 15"
Cohesion: 0.17
Nodes (11): allowScripts, esbuild@0.28.1, name, private, scripts, build, dev, lint (+3 more)

### Community 16 - "Community 16"
Cohesion: 0.18
Nodes (11): clsx, dependencies, clsx, @radix-ui/react-collapsible, @radix-ui/react-dialog, @radix-ui/react-popover, @tiptap/starter-kit, @radix-ui/react-collapsible (+3 more)

### Community 17 - "Community 17"
Cohesion: 0.20
Nodes (10): react, react, categories, categoryIcons, formatSize(), itemIcons, ResourceCategory, ResourceLink (+2 more)

### Community 18 - "Community 18"
Cohesion: 0.24
Nodes (3): BottleneckInfo, BottleneckTask, DashboardTab()

### Community 19 - "Community 19"
Cohesion: 0.27
Nodes (5): supabase, CalendarTab(), OverviewTab(), OverviewTabProps, UsersTab()

### Community 20 - "Community 20"
Cohesion: 0.25
Nodes (8): queryClient, applyDarkMode(), defaults, initDarkMode(), loadSettings(), persistSettings(), Preferences(), Setting

### Community 21 - "Community 21"
Cohesion: 0.22
Nodes (6): SheetContent, SheetContentProps, SheetDescription, SheetOverlay, SheetTitle, sheetVariants

### Community 22 - "Community 22"
Cohesion: 0.29
Nodes (6): Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle

### Community 23 - "Community 23"
Cohesion: 0.29
Nodes (4): DialogContent, DialogDescription, DialogOverlay, DialogTitle

### Community 24 - "Community 24"
Cohesion: 0.33
Nodes (3): announcementsService, Announcement, TYPE_CONFIG

### Community 25 - "Community 25"
Cohesion: 0.40
Nodes (3): CalendarEvent, Course, SAMPLE_COURSES

### Community 26 - "Community 26"
Cohesion: 0.40
Nodes (3): colorMap, Course, currentCourses

### Community 27 - "Community 27"
Cohesion: 0.50
Nodes (3): plugin, $schema, .opencode/plugins/graphify.js

### Community 28 - "Community 28"
Cohesion: 0.67
Nodes (3): Badge(), BadgeProps, badgeVariants

### Community 29 - "Community 29"
Cohesion: 0.50
Nodes (3): Button, ButtonProps, buttonVariants

## Knowledge Gaps
- **326 isolated node(s):** `$schema`, `specVersion`, `name`, `title`, `zh-CN` (+321 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **65 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `Community 16` to `Community 15`, `Community 17`, `Community 39`, `Community 40`, `Community 41`, `Community 42`, `Community 43`, `Community 44`, `Community 45`, `Community 46`, `Community 47`, `Community 48`, `Community 49`, `Community 50`, `Community 51`, `Community 52`, `Community 53`, `Community 54`, `Community 55`, `Community 56`, `Community 57`, `Community 58`, `Community 59`, `Community 60`, `Community 61`, `Community 62`, `Community 63`, `Community 64`, `Community 65`, `Community 66`, `Community 67`, `Community 68`, `Community 69`, `Community 70`, `Community 71`, `Community 72`, `Community 73`, `Community 74`, `Community 75`, `Community 76`?**
  _High betweenness centrality (0.195) - this node is a cross-community bridge._
- **Why does `react` connect `Community 17` to `Community 16`?**
  _High betweenness centrality (0.153) - this node is a cross-community bridge._
- **Why does `Resources()` connect `Community 17` to `Auth Flow`?**
  _High betweenness centrality (0.153) - this node is a cross-community bridge._
- **What connects `$schema`, `specVersion`, `name` to the rest of the system?**
  _326 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Auth & Brand` be split into smaller, more focused modules?**
  _Cohesion score 0.07051282051282051 - nodes in this community are weakly interconnected._
- **Should `Build Tooling` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._
- **Should `Docs & Metadata` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._