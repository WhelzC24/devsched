# Automatic academic work in My Tasks

Status: Core workflow approved in conversation on 2026-11-01. This document records that agreement; the implementation details below are proposed. No application changes or hosted activation are included in this planning step.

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

User requested inclusion on 2026-11-01. These findings came from code inspection, not fresh runtime verification. They are tracked alongside the automatic-work design; inclusion does not mark them implemented or settle the unresolved authentication policy.

| Panel topic | Current status |
| --- | --- |
| Student last-login visibility | No instructor-facing display found |
| Phone notifications | Already implemented; instructor alerts for missing submissions need further work/verification |
| Automatic grouping | Manual grouping exists; automatic class splitting was not found |
| UI usability and colours | Forest + Cream redesign already delivered; remaining complaints need targeted checks |
| Roster-restricted course joining | Current joining uses a class code; no pre-approved roster check found |
| Initial passwords and teacher resets | Requires clarification before changing the existing authentication flow |

The clearest gaps are roster-checked enrollment, automatic grouping and instructor-visible last login. Deletion permissions, task visibility and the unclear font-size comment remain verification items, not confirmed bugs.

The source comparison is `SYSTEM_CURRENT_STATUS.md`; its machine-local location is recorded in the ignored `LOCAL_REFERENCES.md`. The recording of the panelist's Tinkercad demonstration remains excluded from requirements.
