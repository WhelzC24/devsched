# Course navigation, collaboration and project submission

Status: consolidated on 2026-10-25 at the user's request to finalize the plan.
Option 1, exact-item creation navigation, course/group chat and project unsubmit
are requested. Implementation defaults below are proposed decisions, not claims
that code exists or that hosted activation is authorized. Existing coursework
changes remain intact.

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

Use existing React/router/styles and motion conventions. No new UI dependency is
needed. Category/creation navigation preserves authorization; chat and submission
need additive database migrations and server authorization, tested locally first.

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
| Chat | Class discussion for enrolled students and authorized course staff |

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
| Administrator general notice | Exact new entry in broadcast history |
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
- `src/pages/admin/AnnouncementsTab.tsx`, `src/lib/services.ts`: notice publication
  and broadcast-history reveal, preserving audience and single-record delivery.

## Course and project group chat

One shared room per course; one separate room per group project. Individual
projects retain comments and do not gain a redundant private chat in this phase.
Course Chat is the seventh course category. Project group workspaces expose
Overview, Board, Comments, Announcements, Activity, Members and Chat as focused
sections using the same navigation treatment. Individual projects use the same
sections except Chat, with existing member/role visibility unchanged. Existing
project task URLs must select Board; project comments remain in their own section
with their existing IDs, history, offline queue and conflict behavior.

Chat is for quick coordination; project comments remain durable work/feedback
discussion; announcements remain official instructor/admin updates. Do not
duplicate messages into comments or migrate/delete existing discussion.

Server access follows current membership, enrollment and active-account rules:
course students plus the responsible instructor and authorized admins can use
course chat. Only current group participants, responsible course instructor,
authorized legacy instructor overseer and authorized admins can use group chat.
An unrelated classmate cannot access another group's room. Instructors gain no
task-assignee or leader role through chat. Reassignment/removal/account changes
must revoke fresh reads, writes and realtime access and clear unauthorized local
room state; a client unsubscribe alone is not authorization.

Initial chat supports text, reply-to-message, own-message revision-checked edit
and deletion, and reporting. Authorized instructors/admins moderate only rooms
they can oversee. Deleted text becomes a tombstone; replies never expose deleted
or unauthorized bodies. Reports are private to the reporter and authorized
moderators; author deletion must not silently dismiss an existing report.
The proposed privacy default is metadata-only after deletion: reports retain the
reason, message ID, reporter, timestamps and resolution, but no snapshot of a
deleted body. A moderator may explicitly resolve it as Content removed; do not
automatically dismiss it or infer misconduct from unavailable text. Reporters
see their own report status, not other reporters or moderation-only records.
Use existing account display names, timestamps, edited indicators, retry feedback
and paginated history. No read-by-person receipts, typing indicators, presence,
attachments, reactions, direct messages or global chat in the first release.

Implementation defaults: maximum 4,000 Unicode code points per message and 1,000
per report reason; 30 new sends per minute per account across chat rooms,
checked atomically server-side. Successful retries do not use a new-send slot.
Sending uses a client UUID for retry idempotency.
Order messages with a server-owned per-room sequence allocated while the room is
locked in the insert transaction; cursors must not skip a late-committing send.
Load the latest 50 messages and page older messages without duplicates/gaps.

The composer remains accessible above the mobile keyboard and bottom navigation.
New incoming messages scroll only if the user is already at the live end;
otherwise show New messages / Jump to latest. A successful own send reveals that
message without moving another device/session. Mark read only when Chat is active,
the app is visible and the messages have actually been reached. Persist a
per-account room cursor; historical paging does not rewind it. Reconnect catches
up without duplicate rows or losing an unsent draft.

Chat sending, editing, deletion, moderation and read acknowledgments are online
only. Offline drafting is allowed in the current view, visibly unsent; no new
offline chat queue or private message bodies in service-worker/static caches.
Keep chat drafts and loaded bodies in account/room-scoped memory and clear them
on sign-out or access loss.

Notification default for this release: in-app unread indicators and per-room mute
only. Muted rooms retain their unread marker inside Chat but do not contribute
to the category badge. Do not create a push/email job for every chat message or
reuse announcement delivery settings. Separate optional chat push/digests require
a later delivery design; no nonfunctional notification toggles are added now.
Existing task/announcement notification and email opt-ins remain unchanged.

Keep ordinary message history until its course/project is explicitly deleted;
no automatic academic-year purge or promised end-to-end encryption. Soft-deleted
message bodies are cleared. Keep minimal moderation/transition metadata, without
copies of message text in application logs. A future institution retention rule
would need its own approval; do not silently invent a destructive purge schedule.

## Project submit and unsubmit

Use one explicit lifecycle: In progress -> Submitted -> In progress (Unsubmit).
Submitted is the student's declaration that the project work is finished. No
instructor acceptance/rejection stage or extra Completed button is introduced.
This resolves the earlier naming suggestions: existing task-derived Completed
becomes All tasks closed, a readiness/health fact, not an official submission.
Existing task Completed labels remain unchanged. Legacy projects begin In
progress; do not infer historical submissions from task counts.

Only the current designated student group leader or individual student owner may
submit/unsubmit an active, unarchived project. Ordinary members and instructors
cannot; admins retain existing roster/archive oversight, not a new submission
impersonation permission. Resolve legacy owner/manager roles explicitly: use the
current designated leader after transfers, not the original creator. Ambiguous
legacy leadership fails closed with an actionable roster-repair message.

Submit checks the current server state: at least one completed task and no open
tasks. Cancelled tasks are listed separately in confirmation and never counted
as completed; an empty or cancelled-only project cannot be submitted. Pending,
conflicted or failed local project-task changes must be resolved first. Do not
introduce a final project-file upload or final academic grade through this feature.

Confirmation shows completed/cancelled counts and the change to Submitted. Store
submitted_by, submitted_at and a revision; record immutable submit/unsubmit
history and project activity. Server transactions serialize submission with task
and leadership changes. Use an operation UUID and revision checks so a lost
response/retry cannot reverse a newer transition or duplicate activity.

While Submitted, project task creation/edit/delete/movement is blocked on both
client and server, including old clients, direct requests and delayed offline
sync. Such queued changes become rejected/needs-attention, never silently applied
or deleted. Unsubmit requires confirmation by the current authorized student;
it reopens task editing without deleting tasks, files, feedback or history. After
unsubmit, existing explicit retry/discard controls reconcile rejected local work.
Comments and chat remain available for authorized participants in either state.
Archived/inactive projects retain existing read-only work rules; submission must
not implicitly archive a project or bypass existing discussion policies.

Instructor monitoring and student/member views update in realtime. Submit and
unsubmit are online only. Reopening/withdrawal remains available without an
instructor approval condition, since approval is outside this release.

## Verification and boundaries

Implement in ordered phases: course navigation, post-create navigation, project
submission, shared chat authorization, then course/group chat UX. Add regressions
for legacy deep links, Back/Forward, roles, draft
retention, target hidden by a filter, off-month dates, identical titles, modal
focus restoration, reduced motion, offline local save/sync, refresh failure after
success, and a late response after route/account change.

Also prove room isolation/revocation, chat ordering/cursors/retry/moderation,
mobile keyboard and scroll behavior, submit/unsubmit role/race/idempotency rules,
and late offline writes against a submitted project. Preserve old comments,
announcements, private assignment files and grades. Full hosted prerequisites
must precede frontend activation, with a reviewed non-destructive rollback.

Verify desktop, narrow desktop and mobile for the affected roles with Playwright;
inspect screenshots, touch targets and fixed-navigation clearance. Use mobile-mcp
for the physical installed PWA and Lighthouse MCP for desktop/mobile, reporting
protected-session limitations. Use isolated Docker Supabase for writes/realtime;
do not notify/email production users. Run the normal local gate and required
Codex review, then commit and keep source synced in the main local folder.

The existing hosted coursework migrations and cleanup activation remain pending.
Design approval does not authorize hosted migrations, push, PR, merge or deployment.
