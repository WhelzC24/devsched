# Unified course access and academic workflow design

Status: Core academic workflow approved in conversation on 2026-11-01; authentication, roster import and companion work consolidated on 2026-11-02 at the user's request. This document records the agreed direction and labels remaining proposals. No application changes or hosted activation are included in this planning step. The original filename is retained to preserve links.

## Course access and authentication

Keep the Forest + Cream introduction and flip-card presentation. Offer existing-account sign-in, student course joining and instructor registration. Instructor access continues to require manual admin approval; admin provisioning remains restricted.

Student course entry: class code -> course name/instructor confirmation -> authentication or registration -> approved-roster check -> enrollment -> exact course workspace. Remember the intended course through email/password, Google callbacks and account setup, without treating a URL parameter as authorization.

Authentication offers instructor-provided initial credentials or the student's verified BISU Google account. This explicitly supersedes nickname-only Class Seat access. Class codes identify courses; they do not authenticate people. A BISU email does not bypass the roster check. Existing accounts, course access, personal work, grades and submissions must be preserved.

User-selected activation behavior (2026-11-02): send an activation link to the student's BISU email, not a teacher-shared password. The instructor explicitly requests it for an approved roster entry; approval/import alone sends no email. New invite recipients choose a password before portal access. Existing accounts are never duplicated or reset: students sign in or use the existing owner-controlled recovery flow. Instructors cannot view existing passwords or directly change them. The protected Edge Function uses a fixed configured callback origin, server-authorized roster identity, cooldown and retry suppression; service credentials stay on the server.

Implementation ruling: match the server-confirmed institutional email to normalized roster email. Student ID is optional descriptive roster data, never an account-claim credential. Do not silently link accounts or migrate existing students on a name/ID match. New roster entry requires a BISU email; the activation link proves its ownership. Existing enrollments remain valid.

## Course roster maintenance and import

Instructors can maintain rosters for all courses currently assigned to them. Offer individual entry and Import roster from another course during creation and in People. The source picker includes only courses the instructor is authorized to handle. Preview all or selected students, show duplicates/errors and confirm before importing.

Import copies approved student identities and eligibility to join, not enrollments, passwords, submissions, grades, assignments, projects, group membership or history. Imported students authenticate before accessing the new course. Each roster is independent; later source changes do not silently alter the destination. Existing enrollments remain intact during rollout. Approved but not yet enrolled students do not inflate assignment completion denominators or receive enrolled-only data.

Imports must be retry-safe and enforce source/destination authority on the server, including reassignment/archive races. Archived destinations cannot accept joins or roster mutations. Preserve the existing lifecycle deletion/cleanup contract for new course-owned roster data.

## Grouping, activity and follow-up

Automatic grouping supplements manual course-project grouping. The user selected currently ungrouped students on 2026-11-03. Eligibility includes active enrolled students outside active, unarchived group projects in the same course. Existing group memberships are preserved.

Select eligible students, choose group count or target size, preview balanced allocation, adjust members/leaders, then confirm. A target size is an upper bound. Group sizes initially differ by at most one, with no empty groups. Each preview uses a fresh seed and is deterministic for that seed. The first allocated member is the proposed leader and the instructor can change it before confirmation. Limits are 1,000 students and 100 groups per batch. A server eligibility snapshot rejects stale previews. Atomic, operation-keyed creation prevents partial batches and duplicate retries. Instructors are excluded from student membership and leadership.

Show authorized instructors a student's last successful sign-in timestamp, with an honest unknown state. This is account authentication activity, not proof of course attendance, assignment viewing or continuous presence. Avoid introducing duplicate global auth observers or audit writes.

Verify existing phone push and investigate missing-submission alerts before adding a scheduler. Reminder timing/recipients require definition and deduplication. Email delivery retains existing user opt-in; follow-up changes must not enable email for opted-out users. The font-size comment, deletion permissions, task visibility and specific UI complaints require clarification/reproduction rather than speculative fixes.

The user selected instructor assignment follow-up within 15 minutes after the deadline on 2026-11-03. Send one summary per assignment/deadline/current instructor when enrolled students have missing or returned work. Submitted and graded work, including zero grades, are excluded. Archived courses, cancelled assignments and project subtasks are excluded. The summary describes the deadline check and links to the latest assignment status. Repeated/concurrent runs claim one notification through a private deduplication log. A newly assigned instructor can receive their own summary. Reuse existing in-app/push delivery and independently opted-in email through the Assignment Follow-up category.

Hosted activation remains separate. The cron job is registered to run every 15 minutes, but follow-up generation starts disabled by private configuration. Enable generation with a current activation cutoff during authorized rollout. Deadlines before that cutoff do not generate historical catch-up alerts. Deadline changes can generate a new summary after the new eligible deadline, with the same duplicate protection.

## Purpose and agreed behavior

Replace manually moved academic cards in My Tasks with cards derived from actual course assignments and course projects. Apply the same principle to students and instructors. Keep personal tasks in a separate manual workspace.

| Source event | Student card | Instructor card |
| --- | --- | --- |
| Course assignment/project becomes available | To Do | Waiting |
| Student or eligible project leader submits | Submitted | Needs Action |
| Assignment is graded, including a numeric zero | Completed for that student | Progress updates; Completed only when every required student is graded |
| Instructor records project acceptance | Completed for project members | Completed for that project |
| Work is returned for revision | To Do with Needs Revision | Waiting for revision unless other submissions need review |
| Student un-submits a project | To Do | Waiting |
| Missing work passes its deadline | Overdue flag on unfinished work | Needs Follow-up flag; never automatically completed |

- Academic cards have no drag handles or manual status selector. Opening a card does not advance it.
- An instructor sees one card per assignment or project in currently handled, active courses. Assignment cards show submitted, awaiting review, graded, returned and missing counts inside the card.
- A student sees their own assignment outcome and one project summary per eligible course project. Shared group submission/review changes update every current member's project card.
- Remove the separate review panel/queue and academic Under Review column. Retain submission, feedback, grades and review history in the relevant detail surface reached from each card.
- Personal tasks remain private, manually managed and separate for each role. Existing personal-project work stays accessible; do not relabel it as coursework.
- Keep project subtasks and their student assignment/movement controls in the project workspace. A completed subtask does not complete the whole project.
- Only the current eligible student group leader or individual owner submits/unsubmits. Instructors cannot become student group leaders or task assignees.

## Source model and engineering decisions

Academic cards are projections, not additional rows in `tasks`. Stable keys are `assignment:<taskId>` and `project:<projectId>`, within an account-scoped snapshot. No background process copies student tasks to instructor accounts.

Assignment statuses already exist as submitted/returned/graded. Use those statuses, not grade truthiness or generic task status. An active course's enrolled students determine required assignment work. New enrollments add outstanding work; withdrawn students leave the current aggregate without deleting historical grades. An assignment with no eligible students is Waiting with "No enrolled students", not Completed. Missing work remains outstanding: this change does not invent exemptions, automatic zero grades or a close-assignment policy.

Project submission currently records in_progress/submitted and a submission revision. Add a separate revision-bound instructor review outcome (accepted or returned), rather than treating submission as acceptance. Proposed controls: "Accept project" and "Return for revision", with feedback and immutable history. Acceptance does not introduce a project grade. Returning atomically reopens the project for authorized student work. A later unsubmit/resubmit invalidates the prior review for current-state purposes while retaining history. Review operations check the expected submission revision and are idempotent.

Instructor aggregate precedence: unreviewed submissions -> Needs Action; otherwise all required work finalized -> Completed; otherwise Waiting. Overdue missing/returned work carries Needs Follow-up even when the primary state is Needs Action. A returned project is Waiting with feedback/revision context. A returned student's assignment is To Do with Needs Revision. Submitted work awaiting review is not labelled as a student failure because its deadline passed.

Reuse existing source workspace routes and focus navigation; do not create a second grading implementation. Existing course grading/gradesheet links open the same assessment detail. Remove redundant panels only after all supported actions remain reachable. Preserve stale-draft warnings and revision checks in SubmissionReviewEditor.

## Reliability, privacy and presentation

- Server authority, active course assignment, current enrollment/membership and admission govern reads and writes. Account switches clear prior account state. Admin oversight remains unchanged.
- Use bounded/pageable source reads and complete aggregates; do not rely on a truncated first page of students/submissions. Realtime events invalidate projections and refresh from the server, including course, roster, submission and project-review changes. Ignore late results from an earlier account/request.
- Cached snapshots show saved-data/offline labels. Unknown or failed reads show an unavailable state and Retry, never false empty/completed cards. Counts and card status come from the same snapshot.
- Grading, project review and submission transitions remain online. Retain existing supported personal/project-task/comment offline behavior. Do not queue announcements or new grading/review operations.
- Desktop and mobile expose the same states/actions, with keyboard-accessible links, visible course context, focus recovery and no page-wide overflow. Preserve the Forest + Cream design and reduced-motion preferences.
- Notify through the existing notification path only when a real source transition warrants it. Projection refreshes must not emit duplicate notifications.

## Acceptance

Prove assignment publication -> submission -> zero-grade completion -> return/resubmission; partial class grading with missing work; shared project submit -> return -> resubmit -> accept -> unsubmit; concurrency/retry; roster and instructor changes; unauthorized access; account isolation; cache/reconnect; and personal-task regression. Verify both role portals visually on desktop and mobile, plus Lighthouse MCP and native Android/PWA checks. Hosted migration and frontend publication require separate authorization.

## Additional oral-defense system shortlist

User requested inclusion on 2026-11-01. These findings came from code inspection, not fresh runtime verification. They form the baseline for the unified plan; inclusion does not mark them implemented. Later authentication decisions above supersede the earlier nickname-only proposal.

| Panel topic | Current status |
| --- | --- |
| Student last-login visibility | No instructor-facing display found |
| Phone notifications | Already implemented; instructor alerts for missing submissions need further work/verification |
| Automatic grouping | Manual grouping exists; automatic class splitting was not found |
| UI usability and colours | Forest + Cream redesign already delivered; remaining complaints need targeted checks |
| Roster-restricted course joining | Current joining uses a class code; no pre-approved roster check found |
| Initial passwords and teacher resets | Initial-credential entry requested; secure provisioning, activation and teacher reset authority still need definition |

The clearest gaps are roster-checked enrollment, automatic grouping and instructor-visible last login. Deletion permissions, task visibility and the unclear font-size comment remain verification items, not confirmed bugs.

The source comparison is `SYSTEM_CURRENT_STATUS.md`; its machine-local location is recorded in the ignored `LOCAL_REFERENCES.md`. The recording of the panelist's Tinkercad demonstration remains excluded from requirements.
