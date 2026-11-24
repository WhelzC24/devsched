# DevSched specification

## Purpose

DevSched is the native academic workload and collaborative project PWA for BISU Calape Campus. It brings personal tasks, coursework, institutional schedules, project work, and notifications into role-appropriate workspaces.

## Roles and authority

- Students manage personal work, join permitted course sections, view course updates and materials, submit assignments, and collaborate in student project workspaces.
- Instructors manage their handled courses, publish coursework, review submissions and grades, and monitor course projects. Their personal tasks remain separate from student coursework.
- Administrators manage official courses, instructor assignments, enrollments, users, institutional events, schedules, announcements, and oversight.
- Students and instructors may register themselves. Student access requires completed student setup; instructor access requires manual administrator approval. Administrator provisioning remains restricted.
- New instructor applicants remain outside all portals until approved. Existing active students keep student access while requesting instructor approval. Confirmed institutional email proves email ownership, not an instructor role.
- Instructor approval preserves the Auth identity and personal work, checks student enrollment/membership/assignment conflicts, and creates one private decision notice and audit record. Requests and decisions require connectivity; unknown admission fails closed.
- Student project tasks can be assigned only to student members. Student group leaders can assign members and themselves; instructors cannot be student group leaders or task assignees.
- Instructors can announce to a handled course or a project workspace. Project discussion comments remain in the project workspace.
- Server authorization and Row Level Security enforce these boundaries in addition to UI guards.

## Functional requirements

### Workload and progress

- Personal tasks support create, edit, delete, priority, due date, and workflow status.
- Course assignments support publication, student submission, instructor review, grading, and feedback.
- Published assignment instructions support authorized revision-checked editing. Student submissions support private document/image attachments, progress, cancellation and retry; grading and resubmission preserve review history.
- Course gradesheets expose assignment scores only, preserve numeric zero and unknown legacy maxima, and provide private student results plus authorized staff search/CSV export. Maximum points remain locked after grading at a known scale, including returned work.
- Project workspaces expose a responsive task list with direct status actions, student assignees, workload, comments, announcements, activity, and permitted leadership/member controls. The overview shows completed task count, the next outstanding deadline, overdue tasks, and unassigned work.
- Course and project categories have addressable sections and preserve mounted drafts. Successful creation reveals the exact saved item; ambiguous retries retain identity without overwriting newer remote work.
- Only the current eligible student group leader or individual owner may submit/unsubmit a course project. Submission requires at least one task and all tasks closed; server revisions and immutable history protect retries. Submitted projects lock task writes while discussion remains available. Task-derived health is separate from submission state.
- Private online chat exists per course and group project, with replies, own edits/removal, history paging, visible read acknowledgments and per-account mute. Individual projects have no chat. Current membership/admission is checked server-side for every operation. Reports are private to the reporter and authorized moderators, with reporter-visible status and explicit resolutions.
- Coursework and Teaching Work offer workflow and priority views over the same assignments and projects. Both views preserve filters and link to the owning assignment or project. Personal tasks and their priority view remain private and separate.
- Priority ordering and project health reflect task priority, unfinished work, and deadlines.
- Header totals and badges use the same role-scoped workload as the unfiltered Task Board, including cached records and pending local changes.
- Total Students counts distinct enrolled people. Enrollment seats are a separate measure.
- Instructor Active Tasks counts unfinished assignments and project tasks in handled course sections, excluding personal, completed, cancelled, and archived project work.
- Institutional events this month uses the current calendar month's date range and campus event source consistently.
- Unread notifications are identified as unread; they must not imply a delivery backlog.
- Completed tasks do not become the next outstanding project deadline.

### Calendar and courses

- Calendar supports month, week, and day navigation, actionable details/overflow, deadlines, and visible date selection.
- Date and view survive reload and browser history through URL state.
- Instructor class entries belong to a handled course section and are visible to its enrolled students and authorized staff.
- Campus institutional events and CSV imports remain administrator-managed. Legacy campus class records retain their existing visibility until deliberately reclassified.
- Mouse, touch, and keyboard users can select dates and reach event actions.

### Realtime and recovery

- Active course/project workspaces and notifications refresh when authorized relevant records change.
- Dashboard metrics refresh on relevant changes and reconnect.
- Returned database errors must not look like successful empty results or a healthy delivery system.
- Refresh failures retain the last successful data where available and provide retry/unavailable feedback.
- Account changes cannot display another account's cached workload or mutations.

### PWA and offline operation

- A manifest, service worker, icons, and cached static application shell support installation and reopening after an initial online visit.
- Cached authorized data remains available offline. Fresh authentication and server data require connectivity.
- Personal tasks, project tasks, and project comments may save locally and synchronize on reconnect within their permissions.
- Pending, conflicted, rejected, retry, and discard states distinguish local persistence from confirmed server persistence.
- Announcements and institutional/course event publication remain online-only.
- Project submission transitions and chat require connectivity. Unsent chat drafts remain in the mounted account/scope only; chat bodies are not persisted in the offline cache or mutation queue. Read-only chat preserves an existing draft; revoked access clears private chat state.
- Browser storage is device-specific; clearing it can remove unsynchronized changes.

## Experience requirements

- Adopt the approved Forest + Cream visual identity with a shadcn/ui foundation; preserve light/dark themes, reduced motion, and safe-area spacing. Follow docs/superpowers/specs/2026-10-28-forest-cream-redesign.md during the staged migration.
- Keep the global navigation drawer and non-drawer page sidebars.
- On mobile, compact task actions and expandable inline filters put work ahead of tools. Permission invitations must not obscure routine task interaction.
- Welcome/tour behavior is account/device-aware, and the tour can be restarted from Help.
- Forms, date selection, dialogs, navigation, and skip links support keyboard access with visible focus.
- Verify narrow desktop widths as well as mobile; long content, empty states, and overlays remain usable.

## Validation and boundaries

React, TypeScript, Vite, Supabase, and IndexedDB are the current implementation stack. The application implements its course/project workflows natively; external learning-management synchronization and predictive workload models are outside the current scope. Google Classroom teacher verification and automatic instructor approval are outside the current scope; Google sign-in authenticates identity without granting an instructor role.

README.md describes setup and deployment. ROADMAP.md orders product outcomes. TASKS.md records current execution status. The previous visual contract has been retired pending the new UI library and redesign. Existing feature designs and implementation plans under docs/superpowers provide focused requirements.

Passing local tests does not prove that a particular frontend or migration is deployed. Record local and production evidence separately. This specification describes required behavior; individual acceptance claims belong in QA evidence.

Machine-local thesis references belong in the ignored LOCAL_REFERENCES.md.

### Forest + Cream implementation status (2026-10-29)

The approved role-wide shadcn/Radix redesign is implemented locally, including
theme/icon exports, responsive shell, domain pages and recovery controls.
See docs/qa/2026-10-28-forest-cream-redesign.md for final evidence and limits.
Publication and production acceptance remain separate from local verification.
