# DevSched Design System

Target design specification for the running Vite app. Supersedes the v2 "Warm Editorial" (Ember Studio) system.

Captured surfaces: `/auth`, student routes, native course/project workspaces, instructor dashboard tabs, admin dashboard tabs, admin oversight tabs, and a 390px mobile viewport.

## Visual Identity

DevSched uses a **CampusKit** interface, adapted from the [CampusKit](https://designmd.ai/chef/campuskit) design system: a collegiate, structured, official system purpose-built for university portals and academic management platforms. The maroon-and-gold palette echoes BISU's own seal (crest, torch, banner) and conveys institutional tradition and authority, while the structured layout keeps dense academic data — grades, schedules, rosters, deadlines — scannable and accessible.

The signature look is the combination of a cool slate-white canvas (`#f8fafc`), maroon (`#7f1d1d`), a serif display face (Vollkorn) for headings, small uppercase utility labels, crisp bordered panels, and sparse iconography from Lucide and `@untitledui/icons`.

### Component sourcing

Per project policy, new UI is sourced from prebuilt libraries before hand-coding:

1. **MUI (Material UI + MUI X)** — data-heavy views: `DataGrid` (tables, rosters, audit logs), `DatePicker`/`DateRangePicker` (due dates, schedules). Themed via `src/lib/muiTheme.ts`.
2. **Untitled UI** (`src/components/{base,application,foundations,shared-assets}`, installed via `npx untitledui@latest add <component>`) — shell/nav/forms: sidebar navigation, tables, badges, avatars, empty states, buttons, inputs. Free-tier components only unless a PRO license is added.
3. **Hand-coded** — only where neither library has a fit: academic calendar drag-to-reschedule (`@dnd-kit/core`), kanban board (`@hello-pangea/dnd`), priority matrix quadrants, and the CampusKit-specific card/button/badge utility classes below (`glass-card`, `stat-card`, `.btn-*`, `.tag-pill`) that predate this policy and are the connective tissue between MUI/Untitled UI and Tailwind.

Untitled UI's `--color-brand-*` scale in `src/styles/theme.css` is remapped to the CampusKit maroon (see Core Tokens) so its free components match this palette without per-component overrides.

## Core Tokens

### Light Palette

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#f8fafc` | App background (CampusKit Surface Base) |
| Surface | `#ffffff` | Cards, sidebar, modal panels |
| Surface warm | `#f1f5f9` | Tabs, hover fills, muted controls |
| Border cream | `#e2e8f0` | Primary dividers and panel borders |
| Border warm | `#cbd5e1` | Stronger input/table borders |
| Deep 50 | `#0f172a` | Headings, strong labels |
| Deep 100 | `#1e293b` | Emphasized body text |
| Deep 200 | `#334155` | Primary body text |
| Deep 300 | `#475569` | Secondary text, nav links |
| Deep 400 | `#94a3b8` | Muted text, section labels |
| Accent (Maroon) | `#7f1d1d` | Primary actions, nav highlights, focus rings |
| Accent light | `#b45252` | Soft icon tint, hover, instructor/admin accent icons |
| Accent dark | `#5b1212` | Hover, pressed, and active text |
| Gold | `#ca8a04` | Institutional accent — awards, honors, secondary emphasis |
| Gold dark | `#a16207` | Gold text on light surfaces |
| Navy | `#1e3a5f` | Informational, links, nav (institutional secondary) |
| Rose | `#dc2626` | Errors, critical alerts, destructive actions, failed/withdrawn |
| Rose dark | `#b91c1c` | Error text on light surfaces |
| Amber | `#d97706` | Warnings, deadline approaching |
| Amber dark | `#a16207` | Warning/deadline text on light surfaces |
| Emerald | `#16a34a` | Success, pass, enrollment confirmed, published/live states |
| Emerald dark | `#0f8838` | Success text on light surfaces |
| Cyan (Info) | `#2563eb` | Announcements, updates, informational links |

### Dark Palette

Dark mode exists through `.dark` overrides — "Institutional Night". A cool slate-navy dark scheme rather than a warm one.

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#0f172a` | Dark page background |
| Surface | `#1e293b` | Dark cards/sidebar |
| Surface warm | `#263449` | Dark controls and hover fills |
| Border cream | `#263449` | Dark primary borders |
| Border warm | `#334155` | Dark stronger borders |
| Foreground | `#cbd5e1` | Dark body text |
| Accent | `#c14848` | Dark primary action (lightened maroon for contrast) |
| Accent text | `#d97a7a` | Dark accent links, status labels, and selected-label text |
| Gold | `#eab308` | Dark institutional accent |
| Navy | `#5b8bc4` | Dark informational accent |
| Rose | `#ffb0a8` | Dark error/critical labels |
| Amber | `#ffd36b` | Dark warning/deadline labels |
| Emerald | `#83e6a8` | Dark success/live labels |

## Typography

| Role | Typeface | Treatment |
| --- | --- | --- |
| Display | `"Vollkorn", Georgia, "Times New Roman", serif` | Auth headlines, page titles, editorial emphasis — collegiate serif |
| Body | `"DM Sans", system-ui, -apple-system, sans-serif` | Shell, tables, forms, cards |
| Mono | `"Source Code Pro", ui-monospace, "JetBrains Mono", Menlo, monospace` | Course codes, IDs, demo credentials, technical values |

Typefaces load from Google Fonts (Vollkorn 600/700, DM Sans 400/500/600, Source Code Pro 400/600). Use at most two weights per screen (regular + semibold) and Vollkorn at bold weight for display text. Fonts are runtime-cached by the service worker so cached PWA access keeps the typeface.

Typography is compact and functional. Most app surfaces use `text-xs` and `text-sm`, with larger numbers in stat cards. Section labels are uppercase with generous tracking: `text-[11px] font-semibold uppercase tracking-[0.12em]`.

## Layout

| Region | Dimensions / Style |
| --- | --- |
| Sidebar | `w-64`, fixed left on desktop, off-canvas on mobile |
| Top bar | `px-4 py-3 md:px-8`, `bg-canvas/90`, backdrop blur |
| Main content | `px-4 py-5 md:px-8 md:py-6`, vertical scroll |
| Footer | Small bordered panel, centered thesis/campus line |

Desktop composition:

```text
┌───────────────┬────────────────────────────────────────────┐
│ Sidebar       │ Top bar: page title + notification icon    │
│ role nav      ├────────────────────────────────────────────┤
│ user card     │ Route content: cards, boards, tables       │
└───────────────┴────────────────────────────────────────────┘
```

Mobile composition:

```text
┌──────────────────────────┐
│ Top bar + hamburger      │
├──────────────────────────┤
│ Single-column content    │
│ Sidebar overlays on open │
└──────────────────────────┘
```

## Shared Components

### Cards

`glass-card` is the dominant panel primitive.

- Background: `#ffffff`
- Border: `1px solid #e2e8f0`
- Radius: `6px`
- Shadow: `0 2px 4px rgba(0,0,0,0.06)` at rest (CampusKit `shadow-md`)
- Hover: border to `#cbd5e1` and `0 4px 12px rgba(0,0,0,0.08)` (CampusKit `shadow-lg`)

`stat-card` is used for dashboard metrics.

- Padding: `16px 20px`
- Hover: border darkens, lift `translateY(-1px)`, `0 4px 12px rgba(0,0,0,0.08)`
- Number: `text-2xl font-bold text-deep-50`
- Label: small muted text with optional sublabel

### Elevation

Elevation follows CampusKit's subtle, structured system.

- Cards rest with a flat `1px` border and `shadow-md`; hover promotes to `shadow-lg`
- Active/selected surfaces use a maroon `3px` left accent (nav, kanban selection, list rows) per CampusKit's list spec
- Primary buttons emit a maroon glow on hover: `0 4px 12px rgba(127,29,29,0.25)`
- Modals use `shadow-xl` (`8px` offset, `24px` blur, `10%` black) with a backdrop blur
- Top bar uses a backdrop blur with a `1px` bottom hairline on scroll
- Focus rings: `3px` maroon ring at `25%` opacity (CampusKit `shadow-focus`)

### Border Radius

Radii follow CampusKit's structured scale — never mix tiers:

- `4px`: inline code, small badges, tags (CampusKit `radius-sm`)
- `6px`: buttons, inputs, selects, dropdowns, cards, panels, kanban columns (CampusKit `radius-md`)
- `8px`: modals, feature panels (CampusKit `radius-lg`)
- `9999px`: avatars, chips, pills, progress bars, toggles, status badges (CampusKit `radius-pill`/`radius-circle`)

### Buttons

Buttons are compact and structured.

- Base: inline-flex, `gap-1.5`, radius `6px`, `font-semibold`, active `scale(0.97)`
- Primary: maroon fill `#7f1d1d` with white text; hover `#5b1212` with glow `0 4px 12px rgba(127,29,29,0.25)`; pressed `#450e0e`
- Secondary: white fill, `#7f1d1d` text, `1px #7f1d1d` border; hover `#fef2f2`
- Ghost: transparent fill, `#7f1d1d` text; hover `#fef2f2`
- Link-like actions: `text-xs text-accent hover:text-accent-dark`

### Inputs

- Background: `#ffffff` in light mode, `#1e293b` in dark mode
- Border: `#cbd5e1` default, `#94a3b8` hover, `#7f1d1d` focus
- Radius: `6px`
- Padding: `10px 14px`
- Focus: maroon border `#7f1d1d` with soft `3px` ring `rgba(127,29,29,0.12)`
- Error: `#dc2626` border with `#fef2f2` fill and `20%` red ring
- Labels: `text-[11px] uppercase tracking-wider text-deep-400`

### Tags, Badges, Pills

- Pill shape, uppercase labels, very small type (`9px` to `11px`)
- Role badges use accent/gold translucent backgrounds
- Priority badges use rose/amber/emerald translucent backgrounds
- Status chips follow CampusKit semantics: Enrolled (emerald), Pending (amber), Dropped (rose), Waitlisted (navy)
- Count badges are small rounded pills in muted surfaces

### Tables

- Separate border model, no heavy grid
- Header cells: uppercase `0.7rem`, muted slate gray, bottom border
- Body cells: `0.8125rem`, secondary text
- Row hover: maroon tint `rgba(127,29,29,0.04)`
- Sourced from MUI `DataGrid` (audit logs, users) or Untitled UI `Table` (simpler lists) per Component sourcing above

### Empty States

Empty states use dashed borders, bordered panels, and calm explanatory copy. Sourced from Untitled UI's `application/empty-state` component where a new empty state is added.

Examples:

- "No tasks due today"
- "No tasks here"
- "No upcoming events"
- "No team members yet"

### UX Language

Labels should describe the academic action, not the database shape.

- Use `Group Leader`, `Instructor`, `Student`, `Assignment`, `Submission`, `Roster`, and `Workspace` in user-facing UI.
- Avoid exposing implementation terms such as `manager`, `member_id`, foreign keys, or raw table names.
- Primary actions should state the result: `Publish Post`, `Create Assignment`, `Add Material`, `Submit Assignment`, `Review`, `Invite`, `Open Workspace`.
- Empty and loading states should point to the next useful action rather than only reporting absence.

## Navigation

### Sidebar

The sidebar is the most persistent brand anchor.

- White background with right cream border
- DevSched logo mark, wordmark with maroon "Sched"
- Grouped sections with horizontal hairline fading right
- Active route: `bg-accent/10`, `text-accent-dark`, animated 3px left indicator
- Inactive routes: slate muted text with soft surface hover
- User card: recessed panel with circular maroon avatar and sign-out button
- Layout shell (`sidebar-navigation-base`) sourced from Untitled UI, reskinned to CampusKit tokens

### Role-Specific Nav

Student sections:

- Main: Dashboard, My Tasks, Calendar, Projects
- Academic: My Courses, Progress, Priority Matrix, Resources
- Settings: Profile, Preferences, Help

Instructor sections:

- Instructor: Dashboard, Courses, My Students, Assignments, Group Projects, Calendar, Course Schedule
- Settings: Profile, Preferences, Help

Admin sections:

- Admin: Institutional Calendar, Class Schedules, Announcements, Course Oversight, Project Oversight, Overview, Users, Audit Log
- Settings: Profile, Preferences, Help

## Motion & Ambient Background

- **Ambient background** (`src/components/AmbientBackground.tsx`, `.ambient-bg`/`.ambient-blob*` in `index.css`): three softly blurred (90px), low-opacity (16%, 22% in dark mode) maroon/gold/navy gradient blobs, mounted once at the app root (`App.tsx`, outside `<Routes>`) so they persist across navigation instead of restarting. Each blob drifts on its own independent `translate`+`scale` keyframe loop (46s/54s/62s, ease-in-out infinite alternate) for ambient idle motion without a repeating "reset" pop. Fixed, `z-index: -1`, `pointer-events: none` — shows through translucent chrome (auth grid, `bg-canvas/90` header) and is fully occluded by opaque surfaces (cards, sidebar, dense data views). Frozen under `prefers-reduced-motion: reduce`.
- **Route transitions** (`src/components/Layout.tsx`, `src/components/PageTransition.tsx`): `framer-motion` `AnimatePresence mode="popLayout"` crossfade — outgoing and incoming pages overlap (opacity 0→1, scale 0.985→1→1.01) instead of the old sequential `mode="wait"` slide, so navigation reads as one continuous transition rather than a blank-then-refresh flash. 0.28s, `ease: [0.2, 0, 0, 1]`. Disabled under `prefers-reduced-motion: reduce`.
- **Tab transitions** (`src/components/TabTransition.tsx`): same crossfade treatment for in-page tab/view switches that don't go through the router — `?tab=` query-param dashboards (Admin, Instructor) and local-state tabs (Notifications filters, Projects' per-project overview card). Keyed on the tab identifier so `AnimatePresence` crossfades only the switched region, keeping route-level and tab-level motion visually identical.

## Route Designs

### `/auth`

The auth page is a split editorial landing surface on large screens and a centered form on smaller screens.

- Background: subtle maroon grid — 3% lines at 48px spacing plus a faint radial glow (right form panel), plus the site-wide ambient background (`.ambient-bg`, see Motion & Ambient Background below) showing through
- Desktop hero (`lg:` and up): large Vollkorn headline "Plan smarter. Deliver on time." over the plain auth-bg canvas — no photograph; the ambient blobs are the sole background motion; hidden below `lg`
- Form width: max `400px`
- Form entry animation: 0.4s fade/translate up
- Mode control: segmented three-way switch in a light slate panel
- Demo cards: dashed role cards using amber/student, navy/instructor, emerald/admin
- Social login divider: centered label over hairline rule
- CTA: full-width maroon button with arrow motion on hover

### Student `/dashboard`

Dashboard is a dense academic overview.

- Greeting header with date and `New Task` button
- Four stat cards in `grid-cols-2 lg:grid-cols-4`
- Middle row: Today's Tasks and compact month calendar
- Bottom row: schedule timeline, real group project progress, recent alerts
- Group Project Progress lists the student's actual project memberships, task completion, and links to the native Project Workspace
- Recent Alerts card surfaces institutional announcements and deadline warnings
- Panels: Project Milestones, Team Members, Current Sprint Tasks, Team Activity Log
- Stale placeholder actions now route to the Project Workspace: `Open Board`, `Manage Team`, and `Full Log`

### `/projects/:projectId`

Project Workspace is the native Monday-inspired collaboration surface.

- Header starts with `Back to projects`, `Native Project Workspace`, title, owner, due date, and status pill
- Stat strip shows progress percentage, task count, and member count
- Main board uses four kanban columns: Backlog, Doing, Review, Done
- Task cards show title, priority pill, description, due date, assignee, and status select for allowed users
- Instructor/Group Leader actions: `Add Task`, `Invite`, and Group Leader or Member role selection
- Student actions: move assigned/group tasks and `Post Comment`
- Right-side/secondary panels show Project Comments, Team Workload, and Activity Feed
- Empty columns use terse `No cards` copy inside dashed panels

### Student `/courses`

Courses is a simple academic card catalog.

- Summary header: course count, total credits, semester
- Course cards show code, enrolled count, section title, instructor, and `Open Workspace`
- Layout uses repeating bordered panels with compact metadata rows

### `/courses/:courseId`

Course Workspace is the native Classroom-inspired academic workspace.

- Header starts with `Back to courses`, course code, title, instructor, and compact counts for assignments/materials/students
- Course Stream uses post cards with author, timestamp, and uppercase post-type pill
- Instructor actions are embedded where they are needed: `Publish Post`, `Create Assignment`, and `Add Material`
- Assignments show due date, priority, submission counts, submitted/graded state, and review controls
- Student view shows submission status, grade/feedback when available, and `Submit Assignment`
- Materials use simple title/link/description cards instead of a separate resource library metaphor
- Roster panel shows enrolled students with names/emails
- Footer note labels it as a native Classroom module, not an external API integration

### Student `/progress`

Progress is currently a sparse empty-state screen.

- Header: "Track your task completion and course progress"
- Empty state: "No tasks yet" with action-oriented explanation
- Uses the same shell/card spacing as dashboard routes

### Student `/priority-matrix`

Priority Matrix is an Eisenhower board.

- Intro formula panel explains scoring weights: deadline 40%, grade weight 35%, effort 25%
- Course filter chips sit above the quadrants
- Four quadrant panels: Do First, Schedule, Delegate, Eliminate
- Axes labels communicate urgency/importance instead of decorative numbering
- Supporting legend and scoring formula panels use compact explanatory cards

### Student `/resources`

Resources combines upload, link, and reference library patterns.

- Upload card references Supabase Storage and task linking
- Uploaded files section uses table/list language but currently shows loading state
- Link-to-task area has Add Link CTA
- Resource library grouped into Documentation, Tools, Academic, Learning categories

### Student `/notifications`

Notifications is a tabbed inbox.

- Header shows unread count
- Filter tabs: All, Deadlines, Collaborative, System, Institutional, Read
- Empty/loading state is compact and centered inside the content flow

### Student `/profile`

Profile is a settings form plus account summary.

- Prominent amber incomplete-profile warning when required fields are missing
- Profile card includes initials avatar, role pill, personal information form
- Summary card shows role, department, membership, status
- Password and account settings sections follow the same card language
- Danger zone uses destructive copy and red action treatment

### Student `/preferences`

Preferences is a compact settings list.

- Rows combine title, explanatory text, and toggle switch
- Toggles follow the maroon track/thumb system
- Copy is plain and direct: email notifications, weekly digest, dark mode, compact lists

### Student `/help`

Help is an FAQ and shortcut reference.

- Accordion-style FAQ list uses chevron affordances
- Keyboard shortcuts are rendered as compact command rows
- Uses calm documentation tone rather than marketing copy

## Instructor Frontends

The instructor role keeps the same shell but swaps the sidebar identity and route set. The user card displays `Instructor User` and subtitle `DCIT 26 · Instructor`. The sidebar logo includes an `INSTRUCTOR` role badge.

Observed instructor tabs:

- Dashboard
- Courses
- My Students
- Assignments
- Group Projects
- Course Schedule
- Calendar route

Observed design notes:

- Dashboard shows workload heatmap, group project status, recent alerts, and student workload overview.
- Courses uses the same course card catalog and opens the native Course Workspace.
- Group Projects has filter tabs (`All Projects`, `On Track`, `At Risk`, `Delayed`), a New Project action, stat cards, and workspace entry points.
- Course Schedule uses a week label card, Add Schedule action, Weekly Class Schedule panel, Upcoming Deadlines panel, and Quick Actions list.
- Instructor calendar route reuses the main Academic Calendar frontend.

## Admin Frontends

The admin role uses the same shell with `ADMIN` badge and subtitle `BISU Calape · Admin`. Admin tabs are managed through `admin-dashboard?tab=...` and the sidebar active indicator follows the selected tab.

Observed admin tabs:

- Institutional Calendar
- Class Schedules
- Announcements
- Course Oversight
- Project Oversight
- Overview
- Users
- Audit Log

### Admin Calendar

Reuses the Academic Calendar frontend inside the admin shell. The page context changes to "Admin Panel" and "BISU Calape Campus".

- Day view event cards expose visible delete buttons for admins.
- Month view keeps compact event chips and calendar-first scanning.

### Admin Class Schedules

Bulk upload workflow.

- Primary surface: large dashed dropzone
- Copy: "Drop your schedule file here" and supported structured CSV/JSON deployment explanation
- Format chips: CSV, JSON, XLSX
- Actions: Choose File to Upload, Download Template
- Secondary cards: Upload History and Schedule Templates

### Admin Announcements

Broadcast workflow.

- Header: "Push notifications, alerts, and holiday announcements to users"
- Actions: New Announcement, Emergency Alert, Holiday Notice, Schedule Change, General Notice
- Broadcast History panel shows loading state
- Uses semantic action naming and bordered card groupings

### Admin Course Oversight

Administrative visibility into course workspace health.

- Four stat cards: Courses, Enrollments, Assignments, Submissions
- Course cards show title/code, instructor, student count, assignments, posts, materials, open assignments, graded/submission ratio, and next due date
- Each card includes `Open Workspace` to inspect the actual course stream, materials, assignments, submissions, and roster
- Empty state is a centered dashed card: `No courses found.`

### Admin Project Oversight

Administrative visibility into collaborative project health.

- Four stat cards: Projects, Members, Tasks, Done
- Project cards show owner, status, description, progress bar, completion percent, next due date, member/task/comment/activity counts
- Each card includes `Open Workspace` to inspect the real project board, workload, comments, and activity
- Progress bars use the same maroon accent as dashboard completion indicators

### Admin Overview

Institutional metrics dashboard.

- Four stat cards: Registered Users, Events Published, Tasks Created, Active Students
- Quick Actions card: Add Calendar Event, Send Announcement, Upload Schedule
- System Status card with labeled status rows: PWA Service Worker, Database, Notification Queue, SSL Certificate

### Admin Users

User directory table.

- Stat cards summarize Total Users, Students, Instructors, Admins
- Directory table uses tabular columns: Name, Email, Role, Course
- Role values are uppercase badges in table rows
- Export CSV action sits with table heading

### Admin Audit Log

Security/event monitoring surface.

- Filter chips: All Events, Login, Logout, Failed Login, Suspicious Login
- Stat cards: Total Events, Logins, Logouts, Alerts
- Main panel shows loading audit logs

## Responsive Behavior

Captured mobile width: 390px.

- Sidebar becomes an off-canvas drawer controlled by a hamburger button.
- Main content becomes single-column.
- Auth page hides the desktop hero and centers the 400px form within mobile padding.
- Dense boards and tables remain vertically stacked; kanban columns scroll horizontally where needed.
- Stat card grids collapse from `grid-cols-4` to `grid-cols-2`.

## Deep Links Observed

- `/instructor-dashboard?tab=dashboard`
- `/instructor-dashboard?tab=students`
- `/instructor-dashboard?tab=assignments`
- `/instructor-dashboard?tab=projects`
- `/instructor-dashboard?tab=schedule`
- `/admin-dashboard?tab=calendar`
- `/admin-dashboard?tab=schedule`
- `/admin-dashboard?tab=announcements`
- `/admin-dashboard?tab=courses`
- `/admin-dashboard?tab=projects`
- `/admin-dashboard?tab=overview`
- `/admin-dashboard?tab=users`
- `/admin-dashboard?tab=audit`
