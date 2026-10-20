# PWA evaluation follow-up

Date: 2026-10-20. Branch: fix/pwa-evaluation-improvements, starting at f342cc9.

## Environment and scope

Application checks used the local production build at http://127.0.0.1:4178 with Playwright MCP. It connects to the existing Supabase project. Work was limited to four existing visual demo accounts and temporary, demo-only academic records. Fixture creation and cleanup used Supabase MCP; workflow actions used signed-in browser sessions.

The original evaluation of production is separate from these implementation checks. This branch has not been published or deployed.

## Verified workflows

| Check | Result and evidence |
| --- | --- |
| Distinct instructor students | Two demo students in two added sections increase people by two, not four. The local instructor dashboard displayed four unique people across four sections, including the two existing students. |
| Active course work | The instructor dashboard initially displayed zero unfinished coursework while the separate personal board retained its personal task. Assignment and project work were created in handled sections. |
| Calendar month total | The local instructor dashboard reports one institutional event for October. Component regressions cover month start/end and December/January. |
| Assignment publication | A new demo assignment appeared in an already-open student course workspace without refresh. |
| Submission | The student's answer appeared in the already-open instructor workspace without refresh. |
| Grading and feedback | A grade of 95 was persisted. An updated feedback message appeared in the student workspace without refresh. |
| Course post | A demo-only course notice appeared in the open student workspace without refresh. |
| Project permissions | The demo leader can create and assign a project task to the second student. The instructor workspace exposes oversight/comments but no Add Task control. |
| Project comments | A newly posted comment appeared in the open instructor and second-student workspaces without refresh. |
| Assigned task movement | The assigned second student dragged the project task to Doing. A database read confirmed in_progress. |
| Offline cached task header | After a full offline reload, the local Task Board header displayed the same three cached tasks as the board, replacing the original zero/three mismatch. |
| Offline personal task | A new personal task survived offline reload and synchronized once. A database read confirmed exactly one copy. |
| Offline project edit/comment | A project task description and a comment survived an offline reload. On reconnect the second student saw the comment; a database read confirmed one comment copy. |
| Conflict control | A queued offline edit competed with a change from a second online session. The sync panel reported a changed server record and withheld the local update. Discard restored the server title and removed the local optimistic description. |
| Assignment notification duplicates | The fixture-specific task_assigned grouping found no duplicate recipient/message pairs. This is not proof for every notification type. |
| Mobile page tools | At 390x844, Search, Add Task, visible count, and Filters replace the tall task-tools cards. Filters expand inline, keep the selected context, and collapse. Admin Details starts collapsed. |
| Widths | Student/instructor task pages and the admin Users page were checked at 390, 768, 1024, and 1440 px. No page-wide horizontal overflow was found. |
| Keyboard calendar | ArrowRight moved focus from October 20 to October 21. Enter opened the selected Day agenda and updated URL state. Existing component tests cover roving focus/history and details. |
| Skip links | Public auth and authenticated pages expose a link targeting a focusable main region. Component tests verify the authenticated target. |
| Mobile creation and Help | Student and instructor compact Add Task controls opened the create dialog. Help's Start product tour reopened the tour, and Skip tour closed it. |
| Cached admin health | In the reviewed build, taking the admin context offline retained counts with a saved suffix and an offline notice. Reconnect restored the refreshed status. |

The first scripted comment attempt immediately following another offline mutation encountered an empty draft/disabled Post button. An isolated retry verified posting, offline reload, and synchronization successfully. No product fix was made without a reproducible cause. One feedback wait initially used the wrong exact text selector; correcting it to include the displayed Feedback prefix verified realtime delivery.

## Visual corrections found during verification

- The initial shell integration counted all instructor-readable task rows while the Task Board filters personal work. A new failing regression reproduced this, then the shell was changed to apply the same role-workload predicate. The subtitle now says tasks in your workload.
- The new mobile Filters/Details controls needed theme-aware secondary styling. Visible counts, install-prompt explanatory text, and notification invitation text now use the existing readable text tokens in dark mode.
- Dark and light viewport screenshots were inspected. Final-build screenshot verification is recorded below after the final gate.

## Cleanup

The temporary fixture used two course IDs ending in 0001 and 0002 and project ID e2026102-0000-4000-8000-000000000003. They were named QA PWA 20261020 A/B/Project. The assignment, project task, course post, comments, and personal task used the same QA PWA 20261020 prefix.

Supabase MCP removed these exact fixture records, their dependent rows, and matching demo-recipient notifications. A final query returned zero fixture courses, projects, tasks, and comments. Normal login audit records were retained. No existing academic records were deleted.

## Calendar plan reconciliation

The local source contains course-class loading, calendar URL state, selected-day agenda/details, overflow actions, and roving keyboard date focus. Existing calendar tests exercise these behaviors. Supabase MCP migration history includes course_calendar_events (20261017235549) and institutional_events_admin_writes (20261018000551). This corrects the impression that every unchecked item in the older calendar plan is necessarily unimplemented.

The earlier production UI differed from the local calendar. That difference alone does not identify the deployed commit; production frontend deployment remains unverified for this branch. Detailed legacy plan checkboxes should be closed only with their specific browser/database evidence.

## Limits and pending gates

- Admin audience-wide broadcast delivery was not exercised because the shared production project contains real accounts and no verified demo-only audience allowlist or isolated test backend was available. The database broadcast regression suite remains part of the local gate.
- Hardware installation, iOS Safari, push delivery to a physical device, and screen-reader hardware sessions were not established by viewport/browser automation.
- Native browser zoom and physical push delivery were not established in this pass. An exploratory CSS zoom check is not equivalent to native browser zoom and is not counted as that acceptance evidence. Composite plan checkboxes remain open where only part of their evidence was collected.
- Current evidence does not establish final production deployment or complete security/ISO certification.

## Final validation

`npm run gate` passed after all three review fixes: 66 test files, 393 unit tests, six database regression suites, TypeScript, ESLint, production build, design checks, PWA verification, and contrast audit. ESLint has no warnings. DESIGN.md has three non-failing orphan-token warnings for primary-light, border, and border-strong; that file was unchanged.

The first fresh Codex review identified two actionable defects. A regression confirmed that an empty notification wrapper kept the status stack nonempty. The wrapper was removed; responsive visibility now belongs to the prompt and mobile clearance excludes that hidden prompt. A second regression confirmed that saved offline admin metrics looked live. Saved values now remain available with an offline notice, saved suffix, and neutral health indicators; reconnect refresh restores live status. Both regressions passed after their fixes.

The second review identified independent dismissal state in the simultaneously mounted desktop/mobile notification invitations. A failing regression reproduced the remaining prompt after dismissing its sibling. Same-page dismissal events and cross-tab storage events now update both instances; the regression passes. Additional prompt tests cover explicit opt-in, dismissal after remount, and granted/denied permission states. Playwright verified mobile dismissal followed by desktop resize: zero remaining invitations and zero stack children. The final gate passed. The third fresh Codex review reported no actionable newly introduced defects and passed its 49 targeted tests. The implementation session supplied the full gate and browser evidence above; the reviewer did not independently rerun those two checks.

Final dark-mode captures include devsched-final-leader-mobile.png, devsched-final-instructor-mobile.png, and devsched-final-admin-mobile.png in local temporary evidence. Additional 360x800 reduced-motion checks found no page-wide overflow across the three roles. These are browser viewport checks, not physical-device certification. No screenshots contain credentials.

## Local implementation commits

- dd70f0c: dashboard metrics, cached admin status, and project deadline corrections.
- 2ea6937: mobile task tools, offline workload counts, notification invitation/dismissal, keyboard calendar actions, and skip links.

These commits are on fix/pwa-evaluation-improvements in the sibling devsched-pwa-evaluation worktree. No push, pull request, merge, deployment, or production migration was performed. The existing main-checkout edits remain separate.
