# Course categories and creation navigation

Status: option 1 selected by the user; the combined design below is proposed for
approval before implementation. Existing coursework changes remain intact.

## Intent

Replace the long course workspace with persistent categories and a focused
content area. After successful creation, take the creator to the exact new item
so they do not have to search for it. This applies to desktop and mobile for
student, instructor and administrator roles within existing permissions.

## Approaches and decisions

The user selected persistent category navigation over a large-card landing page.
Desktop uses a course-local, non-drawer sidebar alongside the selected workspace;
mobile uses a compact wrapping category-button grid above the selected content.
Do not add the alternative landing-page card grid or change the global drawer.

For post-create behavior, the proposed rule follows the destination: open a new
course/project workspace, reveal in-context records such as tasks or events, and
show one result summary for bulk imports. Redirecting every creation would take
users away from conversations/calendars, while highlighting a list card alone is
insufficient for a newly created workspace.

Use existing React/router/styles and motion conventions. No new UI dependencies
or backend permission changes are proposed.

## Course workspaces

Keep course identity and Back to courses available. Categories are:

| Category | Existing content |
| --- | --- |
| Overview | Course stream/announcements and priority summary |
| Assignments | Assignment creation, instructions, submissions and reviews |
| Grades | Assignment gradesheet, with each role's existing visibility |
| Materials | Course files and links |
| Projects | Course individual/group projects and authorized creation |
| People | Roster and student progress within existing visibility |

Overview is the default. Category controls have icons, readable labels, a clear
selected state, useful existing counts and restrained hover/press transitions.
Counts describe their actual authorized dataset; do not imply unread status.
Student grades remain personal. Staff-only creation/review/progress controls stay
authorized exactly as today. No additional global sidebar entries are needed.

Use links with an active indication and course query state, for example
`/courses/:courseId?section=assignments`. Preserve reload and browser Back/Forward.
Legacy `#assignment-<id>` links must select Assignments before focusing the target;
category switching clears obsolete item targets so they cannot override selection.
Invalid categories fall back safely. Links and Grades review actions select the
correct workspace and item. Do not strand calendar/notification/matrix links.

Only the active workspace is visible and keyboard-accessible. Preserve unfinished
forms, staged uploads and review revisions across category switches within the
same account/course; do not silently discard drafts by unmounting components.
Keep draft isolation and stale-write protection on account/course changes.

## After successful creation

| Record | Destination |
| --- | --- |
| Instructor/admin-created course | Exact new course workspace Overview |
| Personal or course project | Exact new project workspace |
| Personal task | Reveal/select exact task in task board |
| Project task | Reveal/select exact task in its project workspace |
| Course assignment | Assignments category and exact assignment |
| Calendar event/schedule | Its date in the calendar/list and exact event |
| Course post/material | Correct course category and new record |
| Project announcement/comment | New entry in its current project feed |
| Bulk schedule import | One summary and access to the imported range/items |

This covers content creation, not signup, approval, enrollment, leader requests,
notification delivery, edits or background realtime inserts from another user.
No new offline queues are added. Existing offline-capable commands reveal their
durably saved local record with the existing pending indicator; server sync must
not navigate again.

Use the exact saved/client-generated ID, not titles, ordering or timestamps.
Preserve insert-without-return-representation patterns where RLS requires them;
do not relax policies or attach SELECT just to discover the ID. Reuse existing
task URLs and linked-element focus where appropriate. Wait until a closed modal
and refreshed/optimistic content have rendered before focusing the result. Adjust
filters/date/status column as necessary to make that specific record visible;
avoid unnecessarily clearing unrelated view preferences.

Focus and scroll the item clear of fixed headers/bottom navigation, with a brief
non-flashing highlight (proposed duration 1.5 seconds). Respect reduced motion.
If there is no detail page, do not invent one. A validation/save failure keeps
the form and draft with its error. A successful write followed by failed refresh
must say the record was created and offer to retry viewing it, not encourage a
duplicate creation. If the user changes route/account while saving, do not pull
them back when the old request completes. Clear one-shot reveal intent after
use; ordinary refreshes and realtime events must not repeat it.

## Existing integration points

- `src/features/courses/CourseWorkspaceScreen.tsx`: course data/role checks,
  category content, course creates, realtime refresh and assignment hash focus.
- `src/features/tasks/taskNavigation.ts`: existing scoped task URLs and focus.
- `src/pages/Courses.tsx`, `src/pages/admin/CoursesOversightTab.tsx`: course creates.
- `src/pages/Tasks.tsx`, `src/hooks/useTasks.ts`: offline-aware personal creates.
- `src/pages/Projects.tsx`, `src/features/projects/ProjectWorkspaceScreen.tsx`,
  `src/features/projects/ProjectAnnouncements.tsx`: project/content creates.
- `src/features/academic-calendar/AcademicCalendar.tsx`,
  `src/pages/AdminDashboard.tsx`, `src/pages/admin/ScheduleTab.tsx`: event and
  schedule create/import completion. Audit nearby quick-create consumers before
  defining the implementation inventory; missing callers must not be guessed.

## Verification and boundaries

Implement in two testable tracks: course navigation first, post-create navigation
second. Add regressions for legacy deep links, Back/Forward, roles, draft
retention, target hidden by a filter, off-month dates, identical titles, modal
focus restoration, reduced motion, offline local save/sync, refresh failure after
success, and a late response after route/account change.

Verify desktop, narrow desktop and mobile for the affected roles with Playwright;
inspect screenshots, touch targets and fixed-navigation clearance. Use mobile-mcp
for the physical installed PWA and Lighthouse MCP for desktop/mobile, reporting
protected-session limitations. Use isolated Docker Supabase for writes/realtime;
do not notify/email production users. Run the normal local gate and required
Codex review, then commit and keep source synced in the main local folder.

The existing hosted coursework migrations and cleanup activation remain pending.
Design approval does not authorize hosted migrations, push, PR, merge or deployment.
