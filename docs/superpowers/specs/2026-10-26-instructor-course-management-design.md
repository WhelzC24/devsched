# Instructor course management

Status: local implementation and bounded acceptance completed following the user's
request to finish the remaining tasks. Hosted rollout is separate. User confirmed
authority over every currently assigned course, including admin-created courses,
and permanent removal of all course-owned work after typed confirmation. See
`docs/qa/2026-10-26-course-lifecycle.md` for verification and limitations.

## Intent and boundaries

Let instructors organize completed teaching periods and correct course details
inside the existing native Courses/workspace experience. Preserve enrolled work
while archived and make the consequences of permanent deletion explicit.

User-requested outcomes:

- Edit course name, year level and section/block.
- Archive courses into an Archived Courses section.
- Permanently delete an archived course and its course-owned work after typing
  its name and confirming the consequences.
- Click a displayed class code to copy it, with a success toast.
- Manage every course currently assigned to the instructor, regardless of
  created_by/source. Reassignment transfers instructor authority immediately.

Instructor assignment attachments remain separately queued. No enrollment-policy
redesign, new email/push campaign, bulk deletion, or offline management queue.
Implement/test locally first; hosted application and publication are separate.

## Approach

Recommended: extend the existing Courses list, Course Workspace and admin course
oversight with shared management controls and authorized transactional RPCs.
This reuses current membership/admission, project, offline and upload boundaries.
Separate archive-copy tables would duplicate courses and their relationships;
direct multi-request browser deletes cannot make the academic deletion atomic.
The builder may choose component/helper boundaries and migration filenames.

## Experience

- My Courses has Active Courses and Archived Courses tabs with counts and
  addressable URL state. Returning from a workspace preserves the selected tab.
  Active totals exclude archived courses; students can find their enrolled
  archives too, with no instructor management controls.
- Current instructors can edit/archive active assigned courses. Archived assigned
  courses expose Open, Edit, Restore and Permanently delete. Admin oversight uses
  the same lifecycle; retain administrator instructor-assignment controls.
- Edit uses the existing accessible modal and field patterns. Name is required;
  trim input, retain existing year/section conventions and legacy valid values.
  Editing changes only those three fields. Course code, class code, source,
  ownership and enrollments stay stable. Detect stale saves and retain drafts.
- Archive requires a short confirmation explaining read-only access. Success
  reveals the exact course in Archived Courses. Restore returns it to Active
  Courses and reveals it. Preserve underlying project submission/archive states;
  restoring a course does not reopen separately submitted or archived projects.
- The class-code badge becomes a real keyboard/touch button with a copy affordance
  and accessible name. Copy only an available code using the browser clipboard.
  Toast exactly: "Class code copied to clipboard." Show an actionable error if
  copying fails; never show success for a denied/unavailable clipboard. Copying
  an already visible code can work offline; server management remains online-only.
- Archived workspaces have a clear read-only banner. Keep course/project history,
  submissions, grades, downloads and permitted exports readable to existing
  authorized users. No new enrollments, coursework/project task changes,
  submissions/reviews, announcements, comments, chat sends, class events or roster
  changes. Keep reporting and moderator safety actions available without reopening
  academic work. Metadata editing, restoration and reassignment remain staff actions.

## Permanent deletion

- Offer it only in Archived Courses. Obtain a server-authorized inventory of
  affected enrollments, assignments, submissions/review history, projects/tasks,
  comments/announcements, course events, course/group chats/reports and file records.
  Counts must cover all rows, including populations beyond a default1000-row limit.
- Confirmation names the course, lists consequences/counts and says deletion is
  irreversible. Require the exact current course name and an explicit confirmation
  action. Disable submit while offline or pending. Cancel leaves everything intact.
- Delete all course-owned academic rows atomically. Explicitly remove course
  projects before the course: the current projects.section_id FK uses SET NULL,
  which would otherwise detach projects. Do not turn them into personal projects.
- Personal tasks/projects, institutional events, user accounts, external URLs and
  independently owned/shared Resources files remain outside this course's deletion.
  Removing a link does not authorize deleting its external/shared original.
- Inventory private object paths before academic cascades remove their ownership
  links. Use the existing assignment upload retention/Storage-first cleanup
  pattern for assignment files, and a durable retryable manifest for any other
  verified course-owned objects. Do not delete arbitrary Storage paths from a
  legacy string. Ambiguous private-file ownership blocks deletion until resolved.
- PostgreSQL deletion and Storage deletion cannot commit atomically. Academic
  deletion immediately removes access to new signed downloads; existing short
  signed links expire normally. Tell the user that private file cleanup is queued
  until confirmed complete. Respect live upload-token expiry before deleting
  objects so a late upload cannot recreate an orphan. Reuse the trusted hourly
  cleanup workflow; retain failed cleanup metadata for retry, without restoring
  deleted academic work or claiming that physical file deletion already finished.

## Server authority, consistency and recovery

- Current active instructor_id or active admin is authoritative. Never authorize
  management from source/created_by alone, UI state or a caller-supplied role.
  Students, pending/inactive accounts, unrelated/reassigned instructors and guessed
  IDs are denied. Admins retain oversight; route their existing delete control
  through archive-first deletion rather than leaving a direct-DML bypass.
- Add server-owned archive metadata and management revision. Protect these and
  immutable ownership/code fields from direct writes. Validate current actor,
  expected revision, typed name and archived state inside the transaction.
- Serialize management and child writes using a consistent parent-lock order.
  Every relevant write path must honor course read-only state, including older
  clients, security-definer RPCs, direct DML, course/project chat, project task
  offline synchronization and assignment upload/commit. Keep trusted parent/account
  cascade cleanup valid. Client-set configuration flags must not bypass guards.
- Preserve authorized read access; do not overload a helper shared by SELECT
  policies to deny all archived access. A denial caused by read-only state must
  retain unsent drafts, while actual access revocation clears private chat state.
- Stable operation IDs distinguish safe retries from changed payloads. A lost
  response must not repeat archive/restore/delete, overwrite a newer edit, delete
  a restored course or create duplicate cleanup jobs. A deletion retry confirms
  the same actor's prior result after current account/role checks.
- Confirmed archive/restore/delete must not be reverted by an older cache or
  failed post-save refresh. Notify other sessions through existing relevant
  Realtime boundaries. Deleted work disappears without full-page reload; pending
  offline writes become explicit needs-attention work, with no silent data loss.
- Record minimal server-side audit metadata for staff operations; do not copy
  message bodies, grades, secrets or class codes into operational logs. Keep
  notification behavior unchanged unless separately required for correctness.

## Validation and rollout

Use failing-then-passing regressions for roles, edits, archive/restore, stale
revisions, lost responses, exact typed confirmation, nonempty deletion, cleanup
failures, direct bypasses, late uploads, old-client writes and realtime revocation.
Explicitly cover admin-origin courses assigned to an instructor and reassignment.
Test large counts, submitted/archived child projects, account cascade cleanup,
course/group chat moderation, and preservation of personal/shared resources.

Use isolated local Supabase/Docker with fictional accounts and outbound email
disabled for actual HTTP/WebSocket/Storage checks. Verify all roles, desktop,
narrow/mobile, touch, keyboard focus, dark theme and reduced motion. Use Mobile MCP
with the connected device or existing emulator fallback, and Lighthouse MCP with
its authenticated-session limitations stated. Run the application gate, required
repository validation and Codex review. Remove owned fixtures/files/mappings.

Publication must include the migration, protected grants/publication and durable
cleanup-worker compatibility before the frontend activates. Back up affected
academic rows and ownership/cleanup metadata. Rolling back the frontend preserves
archives and queued cleanup; never erase academic data to roll back the schema.

## Engineering calls proposed for approval

Read-only archives with Restore; the same lifecycle in admin oversight; exact-name
confirmation and count preview; permanent removal of course-owned children with
truthful deferred Storage cleanup; preservation of external/shared originals;
revision/operation IDs and consistent locks; existing visual components and
online-only management. These fill in the requested behavior without changing
the two explicit user decisions recorded at the top.
