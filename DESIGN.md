# DevSched Design System

Target design specification for the running Vite app. Supersedes the v3 "CampusKit" (BISU institutional) system.

Captured surfaces: `/auth`, student routes, native course/project workspaces, instructor dashboard tabs, admin dashboard tabs, admin oversight tabs, and a 390px mobile viewport.

> **Migration status**: the foundation (tokens, typography, base components, app shell/navigation, PWA hardening) is rebuilt. Individual route sections below are being rewritten screen-by-screen as each one migrates off the old CampusKit component markup onto the new base primitives; a route not yet migrated still automatically inherits the new colors/type/radius via shared tokens, but its layout/component structure reflects its most recent rebuild pass.

## Visual Identity

DevSched uses a **Learnify**-inspired interface, adapted from Ronas IT's "Education Website Courses" concept (Dribbble): a warm, playful, high-energy system built for an approachable academic scheduling product rather than a formal institutional portal. An off-white canvas, a near-black icon rail, and a coral/purple/yellow brand trio replace the previous maroon-and-gold CampusKit identity; heavily rounded cards, pills, and avatar clusters replace CampusKit's crisp bordered panels.

The signature look is the combination of a warm off-white canvas (`#f7f7f5`), coral (`#ff5734`) as the primary action color, purple (`#be94f5`) and yellow (`#fccc42`) as secondary/tertiary decorative accents, a single rounded geometric sans (Kodchasan) for both display and body copy, and heavily rounded geometry throughout (20–28px card radii, fully pill-shaped chips/avatars/buttons).

### Component sourcing

Per project policy, new UI is sourced from prebuilt libraries before hand-coding:

1. **Untitled UI** (`src/components/{base,application,foundations,shared-assets}`, installed via `npx untitledui@latest add <component>`) — the sole component library. Sidebar/nav, forms (Input/Textarea/Select/date-picker), tables (driven by `@tanstack/react-table`'s headless row model), badges/pills, avatars, empty states, buttons, tabs, accordion. Free-tier components only unless a PRO license is added. **MUI (Material UI + MUI X) has been removed entirely** — its Material Design chrome could not be reskinned to the new heavily-rounded, playful geometry without fighting the library; `DataGrid` and `DatePicker` usages were migrated to TanStack Table and Untitled UI's own date-picker respectively.
2. **Hand-coded** — only where no library component fits: academic calendar drag-to-reschedule (`@dnd-kit/core`), kanban board, priority matrix quadrants, and the Learnify-specific card/button/badge utility classes below (`glass-card`, `stat-card`, `.btn-*`, `.tag-pill`) that are the connective tissue between Untitled UI and Tailwind.

Untitled UI's `--color-brand-*` scale in `src/styles/theme.css` is remapped to the coral brand color so its components match this palette without per-component overrides. `--color-primary`/`--color-secondary` (DevSched's own shadcn-compat tokens in `src/index.css`, unused by any hand-authored page) are tuned to neutral surface/text values rather than brand colors specifically because dozens of Untitled UI's copy-pasted files consume the bare `bg-primary`/`text-secondary` Tailwind utilities expecting a neutral white surface and a legible mid-gray text tone — not the brand accent color a shadcn convention would normally assign there. Do not repurpose these two tokens for brand-color use without re-auditing that collision.

## Core Tokens

### Light Palette

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#f7f7f5` | App background |
| Surface | `#ffffff` | Cards, sidebar off-canvas panel, modal panels |
| Surface warm | `#efeee9` | Tabs, hover fills, muted controls |
| Ink (invariant) | `#151313` | Icon rail / sidebar background in BOTH light and dark theme — always dark, never flips |
| Border cream | `#e9e4da` | Primary dividers and panel borders |
| Border warm | `#d8cfbd` | Stronger input/table borders |
| Deep 50 | `#151313` | Headings, strong labels |
| Deep 100 | `#221f1a` | Emphasized body text |
| Deep 200 | `#362f28` | Primary body text |
| Deep 300 | `#5c554b` | Secondary text, nav links |
| Deep 400 | `#766c5f` | Muted text, section labels |
| Accent (Coral) | `#ff5734` | Primary actions, nav highlights, focus rings |
| Accent light | `#ff8f73` | Soft icon tint, hover |
| Accent dark | `#c23417` | Readable text-on-light, pressed/active state |
| Purple | `#be94f5` | Secondary accent — decorative category color, icon tints |
| Purple dark | `#7c3fd9` | Purple text on light surfaces |
| Gold (tertiary yellow) | `#fccc42` | Tertiary accent — highlights, callouts, decorative category color |
| Gold dark | `#8a6608` | Gold text on light surfaces |
| Navy (decorative plum) | `#6b4fa0` | Third ambient-background tint only |
| Rose | `#e5484d` | Errors, critical alerts, destructive actions, failed/withdrawn |
| Rose dark | `#c22a3e` | Error text on light surfaces |
| Amber | `#e8920a` | Warnings, deadline approaching |
| Amber dark | `#96590a` | Warning/deadline text on light surfaces |
| Emerald | `#1f9d55` | Success, pass, enrollment confirmed, published/live states |
| Emerald dark | `#15803d` | Success text on light surfaces |
| Cyan (Info) | `#3b7cf6` | Announcements, updates, informational links |

### Dark Palette

Dark mode exists through `.dark` overrides — "Ink Night". The icon rail's `--color-ink` background stays fixed at `#151313` in both modes (it's already the darkest tone), while the rest of the app shifts from off-white to a dark, warm-neutral scheme.

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#151313` | Dark page background |
| Surface | `#221f1a` | Dark cards/off-canvas panel |
| Surface warm | `#2a2724` | Dark controls and hover fills |
| Border | `#2a2724` / `#3a352e` | Dark primary/stronger borders |
| Foreground | `#cbc2b3` | Dark body text |
| Accent | `#ff7a5c` | Dark primary action (lightened coral for contrast) |
| Purple | `#cdb0f8` | Dark purple accent |
| Gold | `#fdd873` | Dark tertiary accent |
| Rose | `#ff8992` | Dark error/critical labels |
| Amber | `#ffc94d` | Dark warning/deadline labels |
| Emerald | `#5ee08a` | Dark success/live labels |

## Typography

| Role | Typeface | Treatment |
| --- | --- | --- |
| Display | `"Kodchasan", ui-sans-serif, system-ui, -apple-system, sans-serif` | Auth headlines, page titles, editorial emphasis — rounded geometric sans, bold weight |
| Body | `"Kodchasan", ui-sans-serif, system-ui, -apple-system, sans-serif` | Shell, tables, forms, cards — same face as Display, regular/medium weight |
| Mono | `"Source Code Pro", ui-monospace, "JetBrains Mono", Menlo, monospace` | Course codes, IDs, demo credentials, technical values |

Kodchasan is self-hosted via `@fontsource/kodchasan` (weights 400/500/600/700 imported in `src/main.tsx`, immediately after `./index.css`) rather than loaded from the Google Fonts CDN — a live external font request breaks the app-shell-first / offline-first PWA guarantee, and Workbox precaches the woff2 files alongside the app shell so cached PWA access keeps the typeface offline. Use at most two weights per screen (regular + semibold), Kodchasan bold for display text.

Typography is compact and functional. Most app surfaces use `text-xs` and `text-sm`, with larger numbers in stat cards. Section labels are uppercase with generous tracking: `text-[11px] font-semibold uppercase tracking-[0.12em]`.

## Layout

| Region | Dimensions / Style |
| --- | --- |
| Icon rail | `76px`, fixed left on desktop, icon-only with hover/focus tooltips, invariant `bg-ink` (`#151313`) in both light and dark theme |
| Off-canvas panel | `280px`, serves BOTH the mobile drawer (`left-0` when open) and the desktop "browse all navigation" flyout (`left-[76px]` when open, positioned right after the rail); `bg-ink`, closed state fully clears the viewport via `-translate-x-full` |
| Bottom nav | Fixed bottom bar, `md:hidden`, 5 primary role-scoped destinations (icon+label+badge) plus a "More" button opening the off-canvas panel for the remaining destinations |
| Top bar | `px-4 py-3 md:px-8`, `bg-canvas/90`, backdrop blur, rounded pill controls (hamburger, notification bell, avatar+name+role badge cluster) |
| Main content | `px-4 py-5 md:px-8 md:py-6`, vertical scroll, `pb-24` on mobile to clear the fixed bottom nav |
| Footer | Small bordered panel, centered thesis/campus line |

Desktop composition:

```text
┌────┬────────────────┬────────────────────────────────────────────┐
│icon│ (off-canvas    │ Top bar: page title + bell + avatar          │
│rail│  flyout, only  ├────────────────────────────────────────────┤
│76px│  when opened)  │ Route content: cards, boards, tables         │
└────┴────────────────┴────────────────────────────────────────────┘
```

Mobile composition:

```text
┌──────────────────────────┐
│ Top bar + hamburger      │
├──────────────────────────┤
│ Single-column content    │
│ (drawer overlays on open)│
├──────────────────────────┤
│ Bottom nav (5 + More)    │
└──────────────────────────┘
```

## Shared Components

### Cards

`Card` (`src/components/base/card/card.tsx`) is the dominant panel primitive, replacing the old `glass-card` class as the primary pattern for new work (`glass-card` itself is kept, restyled to the new radius/color scale, for markup that hasn't migrated yet).

- Background: `bg-surface` (white / dark-surface), or a tinted variant (`bg-accent/8`, `bg-purple/8`, `bg-gold/8` with matching border) for category/course-color cards matching the reference's colored course cards
- Border: `border-border-cream`
- Radius: `rounded-lg` (20px)
- `interactive` prop adds hover lift/shadow and, when paired with `onClick`, becomes a real keyboard target (role=button, focus-visible ring, Enter/Space triggers)

`stat-card` is used for dashboard metrics — padding `16px 20px`, hover lift, `text-2xl font-bold` number in `text-deep-50`, small muted label with optional sublabel.

### Elevation

- Cards rest with a flat `1px` border and a soft shadow; hover promotes to a stronger shadow
- Active/selected surfaces use a coral or role-accent (gold for instructor, emerald for admin) rounded pill/indicator, not a left-border accent bar
- Primary buttons emit a coral glow on hover (`hover:shadow-[...var(--color-bg-brand-solid)]`)
- Modals use a strong shadow with backdrop blur
- Focus rings: coral ring at low opacity around interactive elements

### Border Radius

Heavily rounded, playful geometry — never mix tiers:

- `8px` (`radius-sm`): inline code, small badges, tags
- `12px` (`radius-md`): buttons, inputs, selects, dropdowns, small controls
- `20px` (`radius-lg`): cards, panels, kanban columns
- `28px` (`radius-xl`): modals, feature panels, hero cards
- `9999px` (`radius-pill`/`radius-full`): avatars, chips, pills, progress bars, toggles, status badges — used far more liberally than the old CampusKit scale; err toward more rounded

## Buttons

- Base: inline-flex, radius `12px` (`rounded-md`), `font-semibold`, active `scale(0.97)`
- Primary: coral fill (`bg-accent`) with `text-primary-foreground` (invariant `#151313` ink — verified ≥5.3:1 contrast against coral/gold/emerald in both themes, beats plain white which fails as low as 1.68:1); hover adds a coral glow shadow
- Secondary: white/dark-surface fill, coral text, coral border
- Ghost/tertiary: transparent fill, coral text; hover fills `bg-accent/8`
- Role accent pills (nav active-state, badges) follow `ROLE_ACCENT` in `src/components/navConfig.ts`: student=coral, instructor=gold, admin=emerald, all paired with the same invariant `text-primary-foreground` ink text

### Inputs

- Background: `bg-surface` in light mode, dark surface in dark mode (Untitled UI `Input`/`Textarea`/`Select` in `src/components/base/{input,textarea,select}`)
- Border: `border-border-warm` default, coral border + ring on focus (`border-accent`, `ring-accent/30`)
- Radius: `12px` (`rounded-md`)
- Error: rose border with rose-tinted fill

### Tags, Badges, Pills

- Pill shape (fully rounded), uppercase labels for status chips, sentence case for decorative tags
- `Pill` (`src/components/base/badges/pill.tsx`): decorative coral/purple/gold category variants plus semantic success/warning/error/info variants, optional leading dot indicator, optional dismissible chip
- Role badges use accent/gold/emerald translucent backgrounds matching `ROLE_ACCENT`
- Status chips follow: Enrolled (emerald), Pending (amber), Dropped (rose), Waitlisted (cyan)

### Tables

- Dense admin/instructor grids (audit log, user directory, roster overviews) use `@tanstack/react-table`'s headless row model (sorting, pagination) driving the restyled Untitled UI `src/components/application/table/table.tsx` markup — MUI X `DataGrid` has been fully removed
- Header cells: uppercase, muted, sortable via chevron indicator
- Body cells: secondary text, `bg-surface` rows
- Loading state: skeleton bars; empty state: dashed-border panel with calm, specific copy (e.g. "No students found")

### Empty States

Empty states use dashed borders, bordered panels, and calm explanatory copy.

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

### Icon Rail (desktop)

The icon rail is the most persistent brand anchor, replacing the old wide labeled sidebar.

- `76px` wide, invariant `bg-ink` (`#151313`) in both light and dark theme — it does not flip with the app's own light/dark toggle
- Icon-only buttons grouped by section (e.g. student: Main/Academic/Settings) with hairline dividers between groups
- Each icon has an `aria-label` plus a CSS group-hover/group-focus-visible tooltip (no extra dependency) — required given DevSched has far more nav destinations per role than the reference's ~7 generic icons
- Active route: solid rounded-lg pill in the role's accent color (coral/gold/emerald) behind the icon, invariant ink icon color for contrast
- Bottom of rail: "Browse all navigation" button (opens the off-canvas panel) and Sign Out
- Logo mark sits at the top of the rail

### Off-Canvas Panel

One `<aside>` (`src/components/Layout.tsx`) serves both roles:

- **Mobile drawer**: `left-0` when open, full labeled nav + user card + Sign Out
- **Desktop "browse all" flyout**: `left-[76px]` when open (positioned right after the rail), same content, triggered from the rail's browse-all button
- Closed state (both breakpoints): `-translate-x-full`, fully clearing the viewport — a `md:left-[76px]` + percentage-based closed transform previously left the panel's right edge overlapping the rail; fixed to translate relative to a `left-0` base with the desktop offset applied only in the *open* state

### Bottom Nav (mobile)

`src/components/BottomNav.tsx`, `md:hidden`, fixed to the bottom of the viewport. 5 primary role-scoped destinations (icon + label + badge where applicable) chosen as the most-used per role, plus a trailing "More" button opening the off-canvas panel for the remaining destinations.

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

- **Ambient background** (`src/components/AmbientBackground.tsx`, `.ambient-bg`/`.ambient-blob*` in `index.css`): three softly blurred gradient blobs (coral / gold / plum, recolored from the old maroon/gold/navy trio), mounted once at the app root (`App.tsx`, outside `<Routes>`) so they persist across navigation instead of restarting. Each blob drifts on its own independent `translate`+`scale` keyframe loop for ambient idle motion. Fixed, `z-index: -1`, `pointer-events: none`. Frozen under `prefers-reduced-motion: reduce`.
- **Route transitions** (`src/components/Layout.tsx`, `src/components/PageTransition.tsx`): `framer-motion` `AnimatePresence mode="popLayout"` crossfade, 0.28s, `ease: [0.2, 0, 0, 1]`. Disabled under `prefers-reduced-motion: reduce`.
- **Route-height animation** (`src/components/AnimateHeight.tsx`): ResizeObserver-driven height tween wrapping route content so navigation between differently-sized pages doesn't snap instantly; reduced-motion aware.
- **Tab transitions** (`src/components/TabTransition.tsx`): same crossfade treatment for in-page tab/view switches that don't go through the router.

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
