# DevSched Design System

Visual extraction performed from the running Vite app with Playwright MCP on `http://127.0.0.1:5173`.

Captured surfaces: `/auth`, student routes, native course/project workspaces, instructor dashboard tabs, admin dashboard tabs, admin oversight tabs, and a 390px mobile viewport.

## Visual Identity

DevSched uses a **Warm Editorial** interface: parchment paper backgrounds, ivory cards, terracotta actions, soft dashed empty states, and restrained academic dashboard layouts. The tone is institutional but not corporate: BISU campus scheduling, coursework, projects, and administrative tools are presented as quiet editorial panels instead of high-contrast SaaS chrome.

The signature look is the combination of warm paper (`#f5f4ed`), terracotta (`#c96442`), small uppercase utility labels, soft ivory panels, and sparse iconography from Lucide.

## Core Tokens

### Light Palette

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#f5f4ed` | App background, parchment field |
| Surface | `#faf9f5` | Cards, sidebar, modal panels |
| Surface warm | `#e8e6dc` | Tabs, hover fills, muted controls |
| Border cream | `#f0eee6` | Primary dividers and panel borders |
| Border warm | `#e8e6dc` | Stronger input/table borders |
| Deep 50 | `#141413` | Headings, strong labels |
| Deep 100 | `#2a2a27` | Emphasized body text |
| Deep 200 | `#3d3d3a` | Primary body text |
| Deep 300 | `#5e5d59` | Secondary text, nav links |
| Deep 400 | `#66645b` | Muted text, section labels |
| Accent | `#c96442` | Primary accent color; text/CTA variants use darker contrast-safe overrides |
| Accent light | `#d97757` | Hover, instructor/admin accent icons |
| Accent dark | `#b54f32` | Pressed and active text |
| Rose | `#7c1f1f` | Errors, critical alerts, destructive actions |
| Amber | `#6f4a00` | Warnings, deadlines, admin status |
| Emerald | `#075c27` | Success, admin demo, published/live states |
| Cyan | `#3898ec` | Reserved cool focus color |

### Dark Palette

Dark mode exists through `.dark` overrides. It keeps the same warm temperature rather than switching to blue-gray.

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#141312` | Dark page background |
| Surface | `#1c1b19` | Dark cards/sidebar |
| Surface warm | `#242320` | Dark controls and hover fills |
| Border cream | `#2e2d2a` | Dark primary borders |
| Border warm | `#3d3c38` | Dark stronger borders |
| Foreground | `#c5c3bb` | Dark body text |
| Accent | `#d97757` | Dark primary action |
| Accent text | `#f0a17e` | Dark accent links, status labels, and selected-label text |
| Rose | `#ffb0a8` | Dark error/critical labels |
| Amber | `#ffd36b` | Dark warning/deadline labels |
| Emerald | `#83e6a8` | Dark success/live labels |

## Typography

| Role | Typeface | Treatment |
| --- | --- | --- |
| Display | `Georgia, "Times New Roman", serif` | Auth headlines, logo wordmark, editorial emphasis |
| Body | `system-ui, -apple-system, sans-serif` | Shell, tables, forms, cards |
| Mono | `ui-monospace, "JetBrains Mono", Menlo, monospace` | Demo credentials and technical values |

Typography is compact and functional. Most app surfaces use `text-xs` and `text-sm`, with larger numbers in stat cards. Section labels are uppercase with generous tracking: `text-[11px] font-semibold uppercase tracking-[0.12em]`.

## Layout System

### App Shell

The authenticated app uses a fixed two-column dashboard shell.

| Region | Dimensions / Style |
| --- | --- |
| Sidebar | `w-64`, fixed left on desktop, off-canvas on mobile |
| Top bar | `px-4 py-3 md:px-8`, `bg-canvas/90`, backdrop blur |
| Main content | `px-4 py-5 md:px-8 md:py-6`, vertical scroll |
| Footer | Small ivory rounded panel, centered thesis/campus line |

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

- Background: `#faf9f5`
- Border: `1px solid #f0eee6`
- Radius: `12px`
- Shadow: `0 2px 8px rgba(0,0,0,0.04)`
- Hover: stronger border and `0 4px 16px rgba(0,0,0,0.06)`

`stat-card` is used for dashboard metrics.

- Padding: `16px 20px`
- Hover: white background, lift `translateY(-1px)`
- Number: `text-2xl font-bold text-deep-50`
- Label: small muted text with optional sublabel

### Buttons

Buttons are compact and rounded.

- Base: inline-flex, `gap-1.5`, radius `8px`, `font-semibold`, active `scale(0.97)`
- Primary: terracotta fill with ivory/white text
- Ghost: warm sand fill, warm border, muted text
- Link-like actions: `text-xs text-accent hover:text-accent-dark`

### Inputs

- Background: white in light mode, `#222120` in dark mode
- Border: `#d1cfc5`
- Radius: `8px`
- Padding: `10px 14px`
- Focus: terracotta border with soft 3px terracotta ring
- Labels: `text-[11px] uppercase tracking-wider text-deep-400`

### Tags, Badges, Pills

- Pill shape, uppercase labels, very small type (`9px` to `11px`)
- Role badges use accent/amber translucent backgrounds
- Priority badges use rose/amber/emerald translucent backgrounds
- Count badges are small rounded pills in muted surfaces

### Tables

- Separate border model, no heavy grid
- Header cells: uppercase `0.7rem`, muted warm gray, bottom border
- Body cells: `0.8125rem`, warm secondary text
- Row hover: terracotta tint `rgba(201,100,66,0.04)`

### Empty States

Empty states use dashed borders, ivory panels, and calm explanatory copy.

Examples:

- “No tasks due today”
- “No tasks here”
- “No upcoming events”
- “No team members yet”

### UX Language

Labels should describe the academic action, not the database shape.

- Use `Group Leader`, `Instructor`, `Student`, `Assignment`, `Submission`, `Roster`, and `Workspace` in user-facing UI.
- Avoid exposing implementation terms such as `manager`, `member_id`, foreign keys, or raw table names.
- Primary actions should state the result: `Publish Post`, `Create Assignment`, `Add Material`, `Submit Assignment`, `Review`, `Invite`, `Open Workspace`.
- Empty and loading states should point to the next useful action rather than only reporting absence.

## Navigation

### Sidebar

The sidebar is the most persistent brand anchor.

- Ivory background with right cream border
- DevSched logo mark, wordmark with terracotta “Sched”
- Grouped sections with horizontal hairline fading right
- Active route: `bg-accent/10`, `text-accent-dark`, animated 3px left indicator
- Inactive routes: warm muted text with soft sand hover
- User card: warm recessed panel with circular terracotta avatar and sign-out button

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

## Route Designs

### `/auth`

The auth page is a split editorial landing surface on large screens and a centered form on smaller screens.

- Background: warm grid made from terracotta 3% lines at 48px spacing plus a faint radial glow
- Desktop hero: hidden below `lg`, uses large Georgia headline “Plan smarter. Deliver on time.”
- Form width: max `400px`
- Form entry animation: 0.4s fade/translate up
- Mode control: segmented three-way switch in warm sand panel
- Demo cards: dashed role cards using amber/student, violet/instructor, emerald/admin
- Social login divider: centered label over hairline rule
- CTA: full-width terracotta button with arrow motion on hover

Observed with Playwright on desktop and mobile viewports.

### Student `/dashboard`

Dashboard is a dense academic overview.

- Greeting header with date and `New Task` button
- Four stat cards in `grid-cols-2 lg:grid-cols-4`
- Middle row: Today’s Tasks and compact month calendar
- Bottom row: schedule timeline, real group project progress, recent alerts
- Group Project Progress lists the student's actual project memberships, task completion percent, member count, and links to the Project Workspace
- Calendar uses terracotta filled circle for today and dot markers for events
- Empty panels use dashed cream borders and supportive copy

Observed with Playwright.

### Student `/tasks`

Task Board is a four-column kanban surface.

- Header combines search input, horizontal course chips, and primary Add Task button
- Board columns: To Do, In Progress, Under Review, Completed
- Column style: ivory card, 12px radius, min height 400px
- Column header: uppercase label, Lucide icon, count pill
- Task cards: compact `glass-card`, title, optional description, priority pill, due date, course avatar
- Modal: centered rounded `2xl` ivory panel over black 30% backdrop blur

Observed with Playwright.

### Student `/calendar`

Calendar is a month-first institutional/personal planning view.

- Header card repeats “Academic Calendar” and explanatory subtitle
- View toggle: Day / Week / Month
- Month grid with weekday headers and muted trailing/leading days
- Right/secondary panels: event legend, monthly stats, upcoming list
- Event categories rely on semantic colors: class, exams, deadlines, thesis milestones, institutional events

Observed with Playwright.

### Student `/projects`

Projects is a collaborative thesis/project workspace.

- Top header: page title, subtitle, and `New Project` action
- Project tabs switch between real Supabase projects
- Overview card summarizes due date, progress, total tasks, pending work, and member count
- Panels: Project Milestones, Team Members, Current Sprint Tasks, Team Activity Log
- Stale placeholder actions now route to the Project Workspace: `Open Board`, `Manage Team`, and `Full Log`

Observed with Playwright.

### `/projects/:projectId`

Project Workspace is the native Monday-inspired collaboration surface.

- Header starts with `Back to projects`, `Native Project Workspace`, title, owner, due date, and status pill
- Stat strip shows progress percentage, task count, and member count
- Main board uses four editorial kanban columns: Backlog, Doing, Review, Done
- Task cards show title, priority pill, description, due date, assignee, and status select for allowed users
- Instructor/Group Leader actions: `Add Task`, `Invite`, and Group Leader or Member role selection
- Student actions: move assigned/group tasks and `Post Comment`
- Right-side/secondary panels show Project Comments, Team Workload, and Activity Feed
- Empty columns use terse `No cards` copy inside warm dashed/soft panels

Observed with Playwright for Student Demo, Instructor Demo, and mobile width.

### Student `/courses`

Courses is a simple academic card catalog.

- Summary header: course count, total credits, semester
- Course cards show code, enrolled count, section title, instructor, and `Open Workspace`
- Layout uses repeating ivory panels with compact metadata rows

Observed with Playwright.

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

Observed with Playwright for Student Demo and Instructor Demo.

### Student `/progress`

Progress is currently a sparse empty-state screen.

- Header: “Track your task completion and course progress”
- Empty state: “No tasks yet” with action-oriented explanation
- Uses the same shell/card spacing as dashboard routes

Observed with Playwright.

### Student `/priority-matrix`

Priority Matrix is an Eisenhower board.

- Intro formula panel explains scoring weights: deadline 40%, grade weight 35%, effort 25%
- Course filter chips sit above the quadrants
- Four quadrant panels: Do First, Schedule, Delegate, Eliminate
- Axes labels communicate urgency/importance instead of decorative numbering
- Supporting legend and scoring formula panels use compact explanatory cards

Observed with Playwright.

### Student `/resources`

Resources combines upload, link, and reference library patterns.

- Upload card references Supabase Storage and task linking
- Uploaded files section uses table/list language but currently shows loading state
- Link-to-task area has Add Link CTA
- Resource library grouped into Documentation, Tools, Academic, Learning categories

Observed with Playwright.

### Student `/notifications`

Notifications is a tabbed inbox.

- Header shows unread count
- Filter tabs: All, Deadlines, Collaborative, System, Institutional, Read
- Empty/loading state is compact and centered inside the content flow

Observed with Playwright.

### Student `/profile`

Profile is a settings form plus account summary.

- Prominent amber incomplete-profile warning when required fields are missing
- Profile card includes initials avatar, role pill, personal information form
- Summary card shows role, department, membership, status
- Password and account settings sections follow the same card language
- Danger zone uses destructive copy and red action treatment

Observed with Playwright.

### Student `/preferences`

Preferences is a compact settings list.

- Rows combine title, explanatory text, and toggle switch
- Toggles follow warm track/thumb system
- Copy is plain and direct: email notifications, weekly digest, dark mode, compact lists

Observed with Playwright.

### Student `/help`

Help is an FAQ and shortcut reference.

- Accordion-style FAQ list uses chevron affordances
- Keyboard shortcuts are rendered as compact command rows
- Uses calm documentation tone rather than marketing copy

Observed with Playwright.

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

Reuses the Academic Calendar frontend inside the admin shell. The page context changes to “Admin Panel” and “BISU Calape Campus”.

- Day view event cards expose visible delete buttons for admins.
- Month view keeps compact event chips and calendar-first scanning.

### Admin Class Schedules

Bulk upload workflow.

- Primary surface: large dashed dropzone
- Copy: “Drop your schedule file here” and supported structured CSV/JSON deployment explanation
- Format chips: CSV, JSON, XLSX
- Actions: Choose File to Upload, Download Template
- Secondary cards: Upload History and Schedule Templates

### Admin Announcements

Broadcast workflow.

- Header: “Push notifications, alerts, and holiday announcements to users”
- Actions: New Announcement, Emergency Alert, Holiday Notice, Schedule Change, General Notice
- Broadcast History panel shows loading state
- Uses semantic action naming and warm card groupings

### Admin Course Oversight

Administrative visibility into course workspace health.

- Four stat cards: Courses, Enrollments, Assignments, Submissions
- Course cards show title/code, instructor, student count, assignments, posts, materials, open assignments, graded/submission ratio, and next due date
- Each card includes `Open Workspace` to inspect the actual course stream, materials, assignments, submissions, and roster
- Empty state is a centered dashed card: `No courses found.`

Observed with Playwright.

### Admin Project Oversight

Administrative visibility into collaborative project health.

- Four stat cards: Projects, Members, Tasks, Done
- Project cards show owner, status, description, progress bar, completion percent, next due date, member/task/comment/activity counts
- Each card includes `Open Workspace` to inspect the real project board, workload, comments, and activity
- Progress bars use the same terracotta accent as dashboard completion indicators

Observed with Playwright.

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
- Dense boards and tables remain vertically stacked; horizontal chip groups scroll.
- Project Workspace keeps the sidebar drawer pattern and stacks the header, board columns, comments, workload, and activity into a vertical reading flow.

Observed mobile surfaces:

- Auth
- Admin Audit Log

## Motion

- Auth form: `authFadeIn` from opacity 0 and translateY(8px) to visible.
- Sidebar active indicator: Framer Motion spring with high stiffness and damping.
- Buttons: active press scale to `0.97`.
- Cards: hover border/shadow transition over 250ms.
- Progress bars: width transition over 400ms.
- Reduced motion disables card/toggle/progress/animation transitions.

## Accessibility

- Focus-visible ring: 2px terracotta outline, 2px offset.
- Mouse focus outlines are suppressed for buttons, links, inputs, selects, and textareas.
- Controls use clear labels and role-specific aria labels in the shell.
- Keyboard shortcuts: `Ctrl+1` dashboard, `Ctrl+2` tasks, `Ctrl+T` new task, `Ctrl+K` task search.
- Toasts appear bottom-right with dark warm background and ivory text.
- Text, chip, avatar, and table-header colors must pass contrast checks in both light and dark mode; avoid using pale background tokens such as `muted` as text colors.

## Implementation Sources

Primary design sources:

- `src/index.css`: Tailwind v4 theme tokens and component classes
- `src/components/Layout.tsx`: shared app shell, nav, top bar, footer
- `src/pages/Auth.tsx`: auth landing and onboarding design
- `src/pages/Dashboard.tsx`: student dashboard panels
- `src/pages/Tasks.tsx`: kanban board and task modal
- `src/pages/CourseWorkspace.tsx`: native course stream, materials, assignments, submissions, and roster
- `src/pages/ProjectWorkspace.tsx`: native project board, comments, workload, activity, and invites
- `src/pages/AdminDashboard.tsx`: admin tab router
- `src/pages/admin/CoursesOversightTab.tsx`: admin course oversight cards and stats
- `src/pages/admin/ProjectsOversightTab.tsx`: admin project oversight cards and stats
- `src/pages/InstructorDashboard.tsx`: instructor tab router
- `src/index.css`: custom component classes; old shadcn/ui wrappers have been removed from runtime source

## Playwright Coverage

The design extraction covered these live frontends:

- `/auth`
- `/dashboard`
- `/tasks`
- `/calendar`
- `/projects`
- `/projects/:projectId`
- `/courses`
- `/courses/:courseId`
- `/progress`
- `/priority-matrix`
- `/resources`
- `/notifications`
- `/profile`
- `/preferences`
- `/help`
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
