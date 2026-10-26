# Course Navigation and Collaboration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement natively, task by task. Steps use checkbox syntax for tracking. Do not begin implementation from this planning-only request.

**Goal:** Replace scrolling course/project pages with focused categories, reveal newly created work, add private course/group discussion, and give students explicit project submit/unsubmit controls.

**Architecture:** Preserve existing workspace data/authorization and extract focused presentation sections. Add a small shared navigation/reveal layer, server-owned project submission transitions, and one authorized chat room per course/group project. Existing project comments and their offline commands remain separate.

**Tech Stack:** React, TypeScript, React Router, existing design tokens/motion, Supabase PostgreSQL/Auth/Realtime, IndexedDB, Vitest, local Docker Supabase, Playwright, mobile-mcp and Lighthouse MCP.

**Spec:** [Finalized collaboration design](../specs/2026-10-25-course-navigation-design.md).

## Global Constraints

- Persistent category navigation was selected; no separate large-card landing page or global drawer redesign.
- Course categories: Overview, Assignments, Grades, Materials, Projects, People, Chat. Project sections: Overview, Board, Comments, Announcements, Activity, Members, plus Chat for groups only.
- Preserve role visibility, private assignments/grades, project comments, personal work and existing leadership/assignee restrictions.
- No new UI dependencies or offline queues. Chat writes and submit/unsubmit require connectivity.
- Project lifecycle: In progress -> Submitted -> In progress. No instructor approval stage, final project upload, extra Completed action, or new grading scheme.
- Chat starts with text/replies/edit/delete/report/moderation and in-app unread/mute. Attachments, presence, typing, reactions, DMs and chat email/push delivery are out of this release.
- Proposed defaults: 4,000-code-point messages, 1,000-code-point report reasons, 30 new sends/minute/account; 50-message history pages; 1.5-second creation highlight. Successful send retries do not consume a new-send quota slot.
- Deleted chat bodies are cleared; surviving reports are metadata-only and can be resolved as Content removed. No message-body copies in logs or a hidden moderation archive.
- Desktop and mobile are one acceptance scope. Preserve theme, reduced motion, keyboard focus and fixed-navigation clearance.
- Work against isolated local Docker Supabase. No production recipients, hosted migrations, push, PR, merge or deployment are authorized by this plan.

## Review Focus

1. A modal closes, realtime refresh arrives, or category changes during an upload: retain the draft and focus the correct saved record (Tasks 1-2).
2. Creation succeeds but refresh fails, the response is lost, or the creator leaves the route/account: avoid duplicate creation and late navigation (Task 2).
3. Leadership/enrollment changes or delayed offline writes race with submission: only current authority wins and submitted work cannot mutate silently (Tasks 3-4).
4. A removed participant keeps an open tab/channel, edits a reply, or retries an old operation ID: no cross-room disclosure or writes after access loss (Task 5).
5. Concurrent sends, reconnect and multiple devices advance unread cursors while someone reads history: no skipped messages, duplicate echoes or involuntary scrolling (Tasks 5-6).

## Execution and existing prerequisites

Start from the verified local coursework branch/source, not an older master that
omits the private attachment/gradesheet changes. Inspect status and preserve
unrelated work. Create an isolated sibling worktree using the worktree skill;
never nest a test worktree under the application root. Keep local secrets and QA
fixtures ignored. Finish with source synced into the user's main local folder.

The five existing coursework migrations and hosted attachment cleanup schedule
are not yet activated in production. Keep this dependency explicit in the final
operations checklist; do not assume the new frontend is safe against old hosted
schema. New proposed files below are implementation targets, not existing APIs.

## Task 1: Persistent course and project sections

**Files:** new `src/components/WorkspaceNavigation.tsx` and `.css`; new
`src/features/courses/courseNavigation.ts` / `.test.ts` and
`CourseWorkspaceNavigation.test.tsx`; modify `CourseWorkspaceScreen.tsx`, its
screen/draft tests, `src/features/projects/ProjectWorkspaceScreen.tsx` and tests,
`src/features/tasks/taskNavigation.ts` and `.test.tsx`. Extract course/project
presentation panels beside their existing screens when needed; keep data loading
and form ownership stable rather than introducing another global store.

**Interfaces:** `WorkspaceNavigation` accepts `items: { id: string; label: string;
href: string; count?: number }[]` and `activeId: string`. It renders styled links
with an active indication. `courseSectionFromLocation(search: string, hash:
string): CourseSectionId` handles the seven allowed IDs and legacy assignment
links. The analogous project parser respects existing `?task=` links. Existing
`taskWorkspaceHref` remains the canonical task destination.

- [ ] Add failing tests: default Overview; assignment hash opens Assignments; project task opens Board; invalid section fallback; Back/Forward and reload restore selection; switching category clears stale targets; unrelated query state survives.
- [ ] Run the new navigation tests and existing workspace/draft suites; observe the missing behavior fail before implementing it.
- [ ] Build responsive non-drawer desktop navigation and a wrapping mobile grid. Keep only the active section visible/focusable. Retain controlled forms, staged uploads and revision bases across section switches, account-scoped as in the spec.
- [ ] Move the gradesheet into Grades; its review action opens the right assignment/review. Preserve counts/permissions and legacy calendar/notification/matrix links. Include project sections now; add Chat links only with the functioning chat phase.
- [ ] Add regressions that switch away/back during an assignment upload, review draft and offline project comment; verify no duplicate mounted forms or hidden focus targets. Test student versus responsible instructor/admin controls.
- [ ] Run focused tests, TypeScript and affected lint; inspect desktop/narrow/mobile screenshots and keyboard use. Commit this coherent navigation change.

## Task 2: Reveal the exact created content

**Files:** new `src/hooks/useCreationNavigation.ts` / `.test.tsx`; modify existing
`src/features/tasks/taskNavigation.ts`, `src/pages/Courses.tsx`,
`src/pages/admin/CoursesOversightTab.tsx`, `src/pages/Tasks.tsx`,
`src/hooks/useTasks.ts`, `src/pages/Projects.tsx`,
`src/features/courses/CourseWorkspaceScreen.tsx`,
`src/features/projects/ProjectWorkspaceScreen.tsx`,
`src/features/projects/ProjectAnnouncements.tsx`,
`src/features/academic-calendar/AcademicCalendar.tsx`, `calendarUrlState.ts`,
`src/pages/AdminDashboard.tsx`, `src/pages/admin/ScheduleTab.tsx`,
`src/pages/admin/AnnouncementsTab.tsx`, `src/lib/services.ts`, plus affected
existing tests. Add a creation-flow inventory to the final QA document.

**Interfaces:** `useCreationNavigation({ accountId, scopeKey })` produces
`begin(): CreationContext` and `reveal(context, target): void`.
`CreationContext` records the account, source location key and logical workspace;
`CreatedItemTarget` is `{ id: string; href: string; elementId: string; label: string }`.
The destination consumes a one-shot reveal intent only after its actual target
renders and the modal has closed; clear consumed history state. Reuse existing
linked-element focus and canonical scoped task URLs rather than a second router.

- [ ] Audit every production create caller, including calendar quick tasks, course batch individual projects, admin event CSV imports, general notices and project offline creates. Record its exact saved-ID source and destination; exclude auth/enrollment/approval/background inserts and internal upload-staging records.
- [ ] Add failing tests for identical titles, filtered/paginated/other-column records, an off-month event, closed-modal focus, create success plus refresh failure, late route/account responses and an offline create followed by server sync. Assert the exact ID is revealed once, never a title match or most-recent guess.
- [ ] Return/reuse stable IDs from commands/RPCs; supply client UUIDs for permitted direct inserts without adding an RLS-protected return representation. Do not retry an insert just because its subsequent list refresh failed.
- [ ] Open new courses/projects; reveal tasks/posts/materials/comments/announcements in context; move calendar date/view to the created event without resetting unrelated URL preferences. Calendar quick-task creation stays in the calendar context. Batch creates/imports show one result summary with links, not repeated redirects.
- [ ] Reveal an administrator general notice in broadcast history using its assigned ID while preserving one broadcast record, existing audience rules, notification delivery and email opt-ins. Do not republish a notice when history refresh fails; assert recipients are not duplicated.
- [ ] Apply scoped focus, safe scroll margins and the brief highlight, respecting reduced motion. Make minimally necessary filter/column/page adjustments. A route/account change suppresses the old automatic reveal; success feedback may offer an explicit link instead.
- [ ] Run affected unit tests plus local Docker create/visibility checks for all authorized roles. Inspect phone touch behavior and fixed header/footer clearance. Commit.

## Task 3: Transactional project submission authority

**Files:** new `supabase/migrations/20261025060000_project_submission.sql`,
`scripts/test-project-submission.mjs`,
`scripts/test-project-submission-local.mjs`; modify `package.json` test:db and
existing project authority/offline DB fixtures as needed.

**Interfaces:** add `projects.submission_state` (`in_progress` default or
`submitted`), `submission_revision` (monotonic bigint), `submitted_by` and
`submitted_at`; preserve existing health/status/archive fields. Add immutable
`project_submission_events` with unique project/operation ID and an action/request
fingerprint. RPC `set_project_submission(p_project_id uuid, p_action text,
p_expected_revision bigint, p_operation_id uuid)` returns the authorized current
submission state/revision and original transition outcome for an idempotent retry.
Supported actions are `submit` and `unsubmit` only.

- [ ] Write failing DB assertions for current group leader and individual owner versus ordinary member, old leader, unrelated student, instructor and direct authenticated column updates. Include legacy owner/manager ambiguity and current course access.
- [ ] Add additive state/history and guarded RPCs: verify account/authority, lock current project/leadership/task state, check expected revision and readiness, and record one transition/activity event. Reusing an operation ID with another action/payload fails; an old retry cannot undo a newer transition or leak unauthorized data.
- [ ] Require at least one completed task, no open tasks and explicit visibility of cancelled counts; empty/cancelled-only projects fail. No inferred historical submissions. Protect transition columns/history from direct authenticated writes; pin security-definer search paths and grants.
- [ ] Enforce submitted task immutability server-side across direct creates, edits, deletions, status changes and existing offline paths, without blocking permitted comments/chat. Serialize relevant writes with transitions; do not rely on UI capability flags or stale task counts. Preserve existing roster/archive authority and inactive rules.
- [ ] Verify existing authorized project deletion/cascade and fixture cleanup still work; a submitted-task guard must neither prevent an authorized parent deletion nor open a direct task-write bypass. Do not apply project-only guards to unrelated personal tasks or course assignments.
- [ ] Run PGlite tests, then real local PostgreSQL two-session races: task mutation versus submit, simultaneous transitions, submit versus transfer/removal, lost response and operation reuse. Accept a clear retryable contention error; never an invalid committed state or duplicated event. Add server-readiness coverage beyond 1,000 tasks.
- [ ] Add the DB suite to test:db, run relevant DB/authority suites and repository validation for package changes. Commit.

## Task 4: Submit/unsubmit controls, health and offline reconciliation

**Files:** new `src/features/projects/ProjectSubmissionControls.tsx` / `.test.tsx`
and `projectSubmissionService.ts`; modify `projectWorkspaceTypes.ts`,
`projectPermissions.ts` / `.test.ts`, `ProjectWorkspaceScreen.tsx` and its tests,
`projectStatus.ts` / `.test.ts`, `src/pages/Projects.tsx`,
`src/pages/instructor/GroupProjectsOverview.tsx`, project summaries in
`src/features/courses/CourseWorkspaceScreen.tsx`, and relevant offline command/sync
tests. Extend existing query selections/cache mappings explicitly.

**Interfaces:** `ProjectSubmissionState = 'in_progress' | 'submitted'`;
`transitionProjectSubmission(projectId, action, expectedRevision, operationId)`
wraps Task 3's RPC. Capability input includes submission state; existing task
write capabilities become false while submitted, with distinct student-only
`canSubmit`/`canUnsubmit`. Comments and instructor oversight retain their roles.

- [ ] Add failing component tests: proper button by role/current leader; confirmation counts; offline/unsynced-work blocking; failed request retains context; a stale result cannot overwrite newer state. Verify no instructor approval or Mark complete button appears.
- [ ] Implement accessible confirmations and authoritative state/time/actor display. Submitted takes precedence over deadline-health presentation; task-derived Completed becomes All tasks closed without changing individual task Completed labels.
- [ ] Connect realtime refresh to transitions/history and all displayed summaries. Verify instructor/member contexts update without reload. Avoid silent migration of legacy health into submission state.
- [ ] Reproduce a queued project-task mutation sent after another session submits. Keep it visible as rejected/needs-attention; after authorized unsubmit, existing explicit retry/discard controls work. Preserve task/comment mutation IDs and retry immutability.
- [ ] Run targeted unit/offline/DB checks and real local submit/unsubmit flows; inspect desktop and physical mobile controls, including the keyboard and confirmation focus. Commit.

## Task 5: Authorized chat rooms, history, read state and moderation

**Files:** new `supabase/migrations/20261025070000_workspace_chat.sql`,
`scripts/test-workspace-chat.mjs`, `scripts/test-workspace-chat-local.mjs`,
`src/features/chat/chatTypes.ts`, `chatService.ts` and `chatService.test.ts`;
modify package.json test:db. Follow existing admission/course/project authority
helpers after verifying their current behavior; do not duplicate weaker rules.

**Interfaces:** `chat_rooms` uniquely maps either a course or a group project;
`chat_messages` has UUID ID/client retry identity, room sequence, author, body,
same-room reply ID, revision/edit/delete timestamps; `chat_room_reads` stores
per-user cursor/mute; `chat_reports` stores reporter/message/reason/status and
minimal moderation history. Expose authorized get/create-room, paginated message
read, send/edit/delete, acknowledge-read, mute, report and resolve RPCs. Mutation
RPCs use operation UUIDs; edits/deletes use expected revisions. Service APIs mirror
these operations and never accept a trusted author/role supplied by the browser.

- [ ] Add failing DB tests for course students/staff, private group isolation, individual-project chat denial, inactive/pending accounts, instructor reassignment, enrollment/member removal and unauthorized report readers. Test guessed IDs and retries after access loss before idempotency lookup.
- [ ] Implement lazy authorized room creation and uniqueness under races. Recheck membership for every read/write. Revoke direct mutation bypasses; scope Realtime publication/RLS and read/report visibility. Ensure delete events cannot leak old message bodies; use soft-delete updates and tombstones.
- [ ] Validate message/report lengths, same-room replies and own-message revisions. Allocate sequence under a room lock in the insert transaction; enforce atomic account-wide 30-new-send/minute quota, with successful retries idempotent outside new-send charging.
- [ ] Implement 50-row keyset paging, monotonic per-account read cursors bounded by actual committed room history, and unread counts for other authors' nondeleted messages. Realtime edits/tombstones do not create new unread messages. Mute suppresses category badges, not the room's own unread marker.
- [ ] Implement private reports and authorized room moderation. Clear deleted bodies and retain metadata-only report records; moderators explicitly resolve as Content removed when appropriate. Never show reporter identity to the message author through public chat data.
- [ ] Deduplicate repeated reports by the same reporter/message as well as operation ID; retries do not create multiple moderation cases. Include Unicode code-point boundaries, empty text and deleted/cross-room reply targets in the validation tests.
- [ ] Verify actual local Supabase HTTP/websocket access, reconnect gaps, revocation on live channels, concurrent committed ordering, rate limits, duplicate sends, stale edits, cursor races and report deletion behavior. PGlite alone is not realtime evidence. Add the DB suite, run relevant checks and commit.

## Task 6: Course/group chat experience

**Files:** new `src/features/chat/ChatWorkspace.tsx` / `.test.tsx`,
`ChatMessage.tsx`, `ChatComposer.tsx`, `ChatModerationPanel.tsx`,
`useChatRoom.ts` / `.test.tsx` and focused styles; integrate into
`src/features/courses/CourseWorkspaceScreen.tsx` and
`src/features/projects/ProjectWorkspaceScreen.tsx`/navigation tests.

**Interfaces:** `ChatWorkspace` receives a scope `{ kind: 'course' | 'project';
id: string }` and visibility state. `useChatRoom` owns authorized room/messages,
cursor/pagination, pending sends, draft and errors per account/scope, exposes
Task 5's actions, and clears state on access loss. Unread badge state can be
observed while the room is not actively displayed; hidden panels must not mark read.

- [ ] Add failing tests for course versus group links, active visibility/read acknowledgments, history paging, server echo deduplication, reconnect, draft isolation, access-loss clearing and per-room mute. Test incoming messages while reading older history versus at the live end.
- [ ] Build readable messages/replies with accessible author/time/edited/tombstone states, own edit/delete controls, retry feedback, report controls and role-authorized moderation. Retain existing project Comments and Announcements without copying their history into chat.
- [ ] Add New messages / Jump to latest, own-send reveal and monotonic read acknowledgments only when visible/reached. Preserve scroll position when prepending history. Define Enter to send and Shift+Enter for newline; on mobile composition/IME input must not submit prematurely, and a visible Send button remains available.
- [ ] Fit composer above the keyboard, safe areas and bottom navigation without covering messages/actions. Handle long words/URLs, large fonts and reduced motion; no hover-only actions. Keep offline text visibly unsent and do not add a persistent chat queue or cache private bodies into the service worker.
- [ ] Add only in-app unread/mute controls for chat. Prove sends create no task/announcement notification, push or email jobs. Existing notification preference behavior remains unchanged.
- [ ] Run focused tests, local multirole realtime sessions and physical installed-PWA checks for send/reply/edit/delete/report/moderate/mute/reconnect. Inspect desktop/mobile light/dark screenshots. Commit.

## Task 7: Whole-workflow acceptance and local handoff

**Files:** update `SPEC.md`, `TASKS.md`, `ROADMAP.md` where appropriate; new
`docs/qa/2026-10-25-course-collaboration.md` and
`docs/qa/course-collaboration-operations.md`. Do not add machine-local thesis
references or credentials.

- [ ] Run end-to-end local accounts for student leader, member, individual owner, responsible instructor, unrelated instructor/student and admin. Trace create -> reveal -> category switch -> task completion -> submit -> unsubmit, plus course/group chat and existing project comments.
- [ ] Cover desktop 1440 px, narrow desktop 768/900/1100 px, mobile 360/390 px, physical OPPO installed PWA, keyboard/IME, safe areas, reduced motion and dark theme. Record exact workflows and unavailable checks rather than claiming universal bug freedom.
- [ ] Run Lighthouse MCP against the built target in desktop/mobile modes; report target, scores, findings and authenticated-session limitations. Reuse unchanged evidence only with its scope and date explicit.
- [ ] Run the complete local gate and required repository validation. Then run codex review --uncommitted; verify/fix actionable findings and rerun affected checks/review until clean. Complete the required independent whole-branch review, keeping author and independent evidence distinct.
- [ ] Remove fixture-owned backend rows/accounts, downloaded files and temporary phone app/mappings; restore device state without touching production app/network settings. Record cleanup verification and residual gaps.
- [ ] Commit coherent verified batches and sync the final source into the main local DevSched folder, preserving unrelated files. Report implementation, tests, review, commit IDs and hosted blockers. Stop before publication unless separately authorized.

## Hosted rollout and recovery - separate authorization

Document backup/version compatibility, existing coursework prerequisites, new
submission/chat migrations, RPC grants, private row visibility and Realtime
publication before activating the frontend. Confirm hosted membership revocation
and old-client enforcement in a separately authorized scope. No chat push/email
provider or message purge scheduler is needed for this in-app-only release.

Rollback entry points/frontend first, preserving submitted work, histories and
chat/report metadata. Do not destructively remove academic rows or use schema
rollback to erase user records. Keep legacy course/task links usable during the
deployment window. Merging master triggers hosting deployment and remains a
separate authorized workflow.

## Handoff status

Implemented locally under the user's approval, with native inline execution.
Tasks 1-7, final review fixes and fixture cleanup are recorded in TASKS.md and
docs/qa/2026-10-25-course-collaboration.md. Physical-device and all-language IME
coverage remain unavailable; installed Android emulator evidence is recorded.
The three new migrations were tested only in isolated local Supabase. Hosted
application, push, PR, merge and deployment remain separately authorized work.
