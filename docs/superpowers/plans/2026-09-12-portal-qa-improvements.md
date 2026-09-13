# Portal QA Improvements Implementation Plan

> For agentic workers: use superpowers:executing-plans to implement this plan task by task, inline. This document authorizes no implementation, commits, database deployment, or publication by itself.

**Goal:** Resolve the six portal defects reproduced in the September 10-12 QA session without changing existing course/project ownership rules.

**Architecture:** Keep database task status separate from a student's assignment presentation state. Centralize project health and priority ordering in pure functions. Reuse the shared modal and existing task mutations, and record project movements in the same database transaction as the task update.

**Tech stack:** React 19, TypeScript, Supabase/Postgres, Vite, Vitest, Testing Library, and Chrome DevTools MCP.

**Spec:** The user's six requested improvements are captured below in the behavior and acceptance criteria. Original evidence is in `C:/Users/WHLZCY/AppData/Local/Temp/devsched-qa-20260910/REPORT.md`; that temporary evidence path is supporting context, not an execution dependency.

## Scope and constraints

- The original request was planning-only. The user subsequently authorized local implementation; publication and database deployment remain separate.
- Preserve current staged and unstaged changes. Reinspect them before implementation.
- Do not write student completion back to the shared assignment row.
- Do not broaden task editing permissions or database grants to make a UI test pass.
- Preserve existing styles, drag permissions, modal dismissal behavior, and realtime conventions.
- Proposed new paths below are implementation deliverables; they do not exist merely because this plan names them.
- Keep each numbered task independently reviewable. Do not commit, push, deploy a migration, or trigger Hostinger deployment without explicit authorization.
- Prioritize behavioral regression tests, not tests that mirror constants or markup.
- No full redesign, notification cleanup policy, or unrelated accessibility work is included.

## Recommended order

1. Fix priority ordering (small, isolated regression).
2. Fix the shared modal (foundation for safe task editing).
3. Add personal task editing/deletion.
4. Normalize student assignment presentation across screens.
5. Centralize deadline-aware project health.
6. Add transactional project movement activity.
7. Run integrated acceptance checks and the repository gates.

Steps 4-6 can be reviewed independently, but final acceptance must exercise them together. No subagent delegation is assumed.

## Proposed product rules

These are concrete defaults for implementation, not existing behavior claims.

### Assignment presentation

| Current student's submission | Task-board state | Student action |
| --- | --- | --- |
| None | Preserve raw task state | Submit if assignment is open |
| submitted | under_review, visibly labeled Submitted | Await review; not listed as work requiring submission |
| returned | todo, visibly labeled Returned | Revise and resubmit |
| graded | completed, visibly labeled Graded | Read grade/feedback; remove from open-work attention |

Cancelled assignments remain cancelled regardless of submission state. Apply these rules only to course assignments (`section_id` present and `project_id` absent), only for the signed-in student. Other students' work and instructor/admin aggregates remain independent.

### Project health

Use Asia/Manila calendar dates for day-based deadlines. Date-only deadlines expire at the end of that day; timestamp deadlines retain their actual instant. Inject `now` into the calculation for deterministic tests.

Precedence:

1. Archived/inactive projects retain their lifecycle label and do not receive an active health badge.
2. A project with at least one task and no remaining open tasks is Completed; cancelled tasks do not count as completed work in progress percentages.
3. An unfinished project past its project deadline, or with any overdue open task, is Delayed.
4. Preserve an explicit stored `delayed` or `at_risk` flag as a manual override for unfinished work, pending future separation of manual flags from lifecycle state.
5. Unfinished work due today or in the next three calendar days is At Risk.
6. Future-dated work outside that window is On Track, including a newly created project at 0% progress.
7. With no project/task deadline and no manual risk flag, show No deadline rather than implying that scheduling has been assessed.

No invented planned-progress percentage or linear schedule assumption is needed. Completed and No deadline require neutral/success badge handling in callers. An all-cancelled board can be treated as having no remaining work, but its progress percentage must not claim that cancelled tasks were completed.

## Task 1: Explicit priority ordering

**Modify:** `src/pages/Tasks.tsx`.

**Create:** `src/lib/taskPriority.ts`, `src/lib/taskPriority.test.ts`.

**Interface:** `compareTaskPriority(a: { priority: string | null }, b: { priority: string | null }): number`.

- [ ] Add a failing test for mixed priorities and equal-priority stability:

```ts
expect(['low', 'critical', 'medium', 'high']
  .map(priority => ({ priority }))
  .sort(compareTaskPriority)
  .map(task => task.priority))
  .toEqual(['critical', 'high', 'medium', 'low'])
expect(compareTaskPriority({ priority: 'high' }, { priority: 'high' })).toBe(0)
```

- [ ] Run `npm test -- src/lib/taskPriority.test.ts` and confirm failure before implementation.
- [ ] Implement a rank map `critical: 0, high: 1, medium: 2, low: 3`, with unknown/null values last. Replace the inline high/medium/fallback comparator at Tasks.tsx's column sorting function. Preserve the existing order for ties.
- [ ] Rerun the test; verify all four priorities in the same board column with DevTools. Search and context filters must still work.

**Acceptance:** Critical precedes High in every task-board column, with no change to drag permissions.

## Task 2: Modal focus containment

**Modify:** `src/components/base/modal/modal.tsx`.

**Create:** `src/components/base/modal/modal.test.tsx`.

**Interface:** Preserve the exported `ModalProps` API and existing styling hooks.

- [ ] Add a jsdom component test that opens a modal between background controls, then checks that initial focus is in the dialog, Escape calls onClose, and closing restores the original trigger.
- [ ] Run `npm test -- src/components/base/modal/modal.test.tsx` with the file-level `// @vitest-environment jsdom` directive. Explicitly mock native dialog methods only where jsdom lacks them; these mocks cannot prove native focus containment.
- [ ] Replace the custom modal focus mechanics with a native `<dialog>` opened via `showModal()`, preserving a styled panel/backdrop and the current public API. Portal it to `document.body` so parent overflow/stacking contexts cannot interfere. Use the browser's modal inertness and focus containment.
- [ ] Handle the native cancel event through onClose; guard repeated showModal/close calls under React StrictMode. Keep exit animation timing explicit: background remains inert until the dialog actually closes. Restore focus only to a still-connected trigger. Preserve the protection against closing after text selection starts inside the panel and ends outside it.
- [ ] Add tests for repeated open/close, close during animation, removed trigger, and a dialog without focusable children. No new dialog library is necessary for this proposal.
- [ ] With DevTools, Tab and Shift+Tab through New Task repeatedly: focus must stay inside. Verify Escape, explicit Close, backdrop click, reduced motion, mobile layout, and text-selection drag. Inspect existing Modal callers for form controls that depend on current wrapper behavior.

**Acceptance:** Background controls cannot receive pointer or keyboard interaction while the modal is open; focus returns safely after close. Browser verification is required even if jsdom tests pass.

## Task 3: Personal task editor and deletion

**Modify:** `src/pages/Tasks.tsx`, `src/hooks/useTasks.ts`.

**Create:** `src/features/tasks/PersonalTaskEditor.tsx`, `src/features/tasks/personalTaskPermissions.ts`, `src/features/tasks/PersonalTaskEditor.test.tsx`.

**Interface:** `canManagePersonalTask(task: Pick<Task, 'created_by' | 'project_id' | 'section_id'>, userId: string | undefined): boolean` returns true only for the current creator's task with neither course section nor project.

- [ ] Add permission cases for own personal task, someone else's task, course assignment, and project task. The expected results are true, false, false, false.
- [ ] Add editor tests: existing fields prefill; whitespace-only title is rejected; save keeps the dialog open on failure; confirmed delete removes the card; cancelled deletion changes nothing.
- [ ] Run `npm test -- src/features/tasks/PersonalTaskEditor.test.tsx` and confirm the missing behavior fails.
- [ ] Add a labeled Edit task control separate from the drag target. Use the fixed Modal for title, description, priority, and due date. Use updateTask with only these permitted fields; keep status transitions in the existing board interaction.
- [ ] Expose deleteTask to Tasks.tsx. Require a named-task confirmation and disable repeated actions while requests are pending. Use `.delete().eq('id', id).select('id').single()` or an equivalent exact-row assertion so an RLS zero-row response is not reported as successful deletion.
- [ ] On save/delete error, retain the editor and user input, show a readable error, and preserve the last confirmed card state. Keep unrelated tasks intact when rolling back optimistic changes.
- [ ] Verify reload persistence, due-date round trips in Asia/Manila, keyboard access, drag versus Edit click behavior, and mobile touch targets.

**Acceptance:** Students can edit/delete only their personal tasks. Course/project ownership boundaries remain enforced by both UI and database policy.

## Task 4: Student-specific assignment state

**Modify:** `src/hooks/useTasks.ts`, `src/pages/Tasks.tsx`, `src/pages/Dashboard.tsx`, `src/features/dashboard/dashboardModel.ts`, `src/pages/PriorityMatrix.tsx`, `src/pages/Progress.tsx`.

**Read before changing:** `src/features/courses/courseWorkspaceTypes.ts`, `src/features/courses/CourseWorkspaceScreen.tsx`, `src/hooks/useAuth.ts`, and existing submission realtime subscriptions.

**Create:** `src/features/tasks/studentTaskState.ts`, `src/features/tasks/studentTaskState.test.ts`, `src/hooks/useTasks.test.tsx`.

**Interfaces:**

```ts
type SubmissionState = 'submitted' | 'returned' | 'graded'
type StudentTaskView = Task & {
  effectiveStatus: TaskStatus
  submissionStatus: SubmissionState | null
}
// Keep Task.status authoritative and unmodified.
function deriveStudentTaskState(
  task: Task,
  submissionStatus: SubmissionState | null,
): Pick<StudentTaskView, 'effectiveStatus' | 'submissionStatus'>
```

- [ ] Add table-driven tests covering every row in the assignment presentation table, cancelled precedence, and unchanged personal/project tasks.
- [ ] Add a two-student test: grading student A changes A's effective state but leaves student B's state open. Add submitted -> returned -> resubmitted -> graded transitions.
- [ ] Run `npm test -- src/features/tasks/studentTaskState.test.ts src/hooks/useTasks.test.tsx` and confirm failures.
- [ ] Extend useTasks to fetch only the authenticated student's submissions for visible course assignment IDs, in batches if needed. Do not issue one request per task. Only perform this enrichment for the student role.
- [ ] Expose effectiveStatus alongside raw status. On enrichment failure, surface an error/retry state instead of silently claiming completed work is still open. Reset state and cancel/ignore stale requests when the user changes or signs out.
- [ ] Subscribe to the student's submission changes and relevant task changes using existing realtime conventions, with cleanup on unmount and refetch on reconnect. Never ingest another student's submission into local state.
- [ ] Use effectiveStatus for board columns, student progress totals, priority-matrix inclusion, and dashboard completion summaries. Submitted work remains under review but is excluded from submission-required attention; Returned work is actionable. Keep course links and the visible Submitted/Returned/Graded label.
- [ ] Replace Progress.tsx's independent raw-status task aggregation with the shared enriched task view while preserving its event loading. Check other student task readers for raw-status assumptions before declaring consistency complete.
- [ ] Ensure local task mutation reconciliation retains/recomputes derived fields; the raw server row must not erase presentation metadata.
- [ ] DevTools test with instructor and student contexts: submit, return, resubmit, grade 95; verify all student views without reload, then with reload. Confirm the underlying shared task status and the second student's assignment remain unchanged.

**Acceptance:** A graded assignment is completed only for its graded student, disappears from actionable attention, and contributes consistently to that student's progress.

## Task 5: Deadline-aware project health

**Modify:** `src/features/projects/projectStatus.ts`, `src/features/projects/ProjectWorkspaceScreen.tsx`, `src/pages/Projects.tsx`, `src/pages/instructor/GroupProjectsOverview.tsx`.

**Create:** `src/features/projects/projectStatus.test.ts`.

**Interface:** Replace positional progress arguments with a named input containing `status`, `archivedAt`, `dueDate`, and task summaries `{ status, due_date }[]`; accept `now: Date` as the second argument. Return a typed label/color plus a short reason suitable for an accessible tooltip. Lifecycle handling must be explicit rather than inferred from progress.

- [ ] Add deterministic tests for: future project at 0%; overdue project at 75%; overdue open task with future project deadline; fully completed past-due project; cancelled tasks; empty future/past-due project; no deadline; manual risk flag; due today; three-day warning boundary; Manila midnight/date-only parsing.
- [ ] Run `npm test -- src/features/projects/projectStatus.test.ts` and confirm failures against the existing progress-only rules.
- [ ] Implement the precedence in Proposed product rules. Remove the duplicated thresholds from GroupProjectsOverview.tsx.
- [ ] Extend existing project task queries to include due_date where they currently select only status. Reuse existing fetched task summaries rather than adding per-card network requests. Adapt badge types for Completed and No deadline.
- [ ] Use the same helper in every health-label caller; inspect course/admin project cards and route any duplicated health calculation through it. Preserve separate archived/inactive presentation.
- [ ] Recalculate when tasks change, on page refocus, and across a Manila date boundary for long-lived pages. Clean up any timer/listener.
- [ ] Verify identical labels/reasons for the same project in student list, workspace, instructor overview, and any course/admin view that displays health.

**Acceptance:** New work is not Delayed merely because progress is low; overdue unfinished work cannot appear On Track solely because progress exceeds 50%.

## Task 6: Transactional movement activity

**Create:** `supabase/migrations/20260912_001_log_project_task_movements.sql`, `supabase/tests/project_task_movement.sql`.

**Read:** `supabase/migrations/20260718_005_project_workspace.sql`, `supabase/migrations/20260723_002_project_activity_leader_change_action.sql`, and existing task-status notification triggers.

**Modify if needed:** `src/features/projects/ProjectWorkspaceScreen.tsx` to verify an updated row was returned and refresh/render the new activity entry. Do not add a competing client-side movement insert.

**Database contract:** One `moved_task` activity per committed status transition on an existing project task, across all task-writing screens. Metadata contains task_id, old_status, new_status. Actor is auth.uid(), never a client-supplied actor. Existing metadata JSONB and action value already support this.

- [ ] Write transaction-based SQL assertions for successful transition, same-status update, denied update, personal task, rollback, and two sequential transitions. Use authenticated test identities with real project membership and roll back fixture data.
- [ ] Run the assertions against an isolated test database before the migration and confirm that the successful-transition assertion fails because no movement record exists.
- [ ] Add an AFTER UPDATE OF status trigger with a guard equivalent to:

```sql
new.project_id is not null
and new.project_id is not distinct from old.project_id
and new.status is distinct from old.status
```

- [ ] Insert action `moved_task`, the old/new state metadata, and a readable summary using the task title. Exclude simultaneous project reassignment from this movement-only trigger. Do not fabricate historical activity.
- [ ] Make insertion atomic with the task update. If an invoker trigger can satisfy existing activity RLS for every allowed task writer, retain it. If a narrowly scoped SECURITY DEFINER trigger is required, pin search_path, fully qualify objects, keep actor derived from auth.uid(), and do not widen task-update permissions. Verify this against assignee and creator cases, not just the owner.
- [ ] Preserve existing notification triggers; verify a movement creates neither duplicate activity nor duplicate task-completion notifications. A retry with the same status must create no additional activity.
- [ ] Run SQL assertions on the migrated isolated database. If no isolated database is available, report database verification blocked; do not substitute source inspection for execution or apply it to production automatically.
- [ ] DevTools: move a project task from both the project workspace and general task board. Confirm one entry for each committed transition, realtime visibility to another member, no entry on failure, and consistent state after reload.

**Acceptance:** Activity and task state commit or roll back together; movement logging cannot be bypassed by using another application screen.

## Final integration and readiness

- [ ] Reproduce the original six QA cases with temporary demo records and verify their corrected outcomes. Respect existing temporary-test authorization and remove created records afterward; record any cleanup limitation.
- [ ] Check desktop/mobile layouts, keyboard dragging, edit-button interactions, modal focus, and cross-role realtime behavior together.
- [ ] Run `npm test`, `npm run lint`, `npm run build`, and `npm run verify:pwa`.
- [ ] Run `npm run gate`. Previous QA found missing DESIGN.md and an unresolved Playwright dependency in the contrast audit. Recheck the current state; keep any remaining failures explicit. Do not weaken scripts or silently omit checks. Repairing unrelated validation assets is a separate scoped prerequisite if still necessary.
- [ ] After the complete gate passes for the implementation, run `codex review --uncommitted` per repository instructions. Verify actionable findings, fix within scope, and rerun affected checks. An unavailable review remains a readiness blocker.
- [ ] Run `graphify update .` after code changes and validate the regenerated graph.
- [ ] Summarize changed behavior, evidence, remaining blockers, and migration status. Database migration deployment and Hostinger deployment are separate explicitly authorized actions; do not push master as a side effect of finishing local work.

## Plan review

Coverage: request 1 -> Task 4; request 2 -> Task 5; request 3 -> Task 1; request 4 -> Task 3; request 5 -> Task 2; request 6 -> Task 6.

The main implementation risks are inconsistent use of effective task status, date-boundary disagreements, modal exit-animation focus timing, and activity RLS rejecting otherwise valid updates. Each has explicit regression and browser/database acceptance coverage above.

## Execution record - September 13, 2026

Local branch: `fix/portal-qa-improvements`. No commit, push, Hostinger deployment, or live database migration was performed.

| Requested fix | Local result and evidence |
| --- | --- |
| Graded assignments remain To Do | Implemented per-student effective status while preserving the raw task row. DevTools verified Submitted -> Under Review, Returned -> To Do, and Graded -> Completed through realtime updates. Dashboard attention and priority matrix omit graded work; Progress counts it as completed. |
| Project health ignores deadlines | Shared calculation implemented with Manila date boundaries, overdue open tasks, imminent deadlines, lifecycle labels, and explicit risk flags. DevTools verified future work at 0% as On Track and overdue work as Delayed across workspace, student project list, and instructor overview. |
| Critical sorts below High | Explicit stable comparator implemented. DevTools verified Critical, High, Medium, Low order in the task board. |
| Personal task edit/delete | Editor and confirmation implemented for own personal tasks. Browser tests verified persisted edits after reload, mobile layout, confirmed deletion, and backend absence afterward. |
| Modal focus escapes | Native modal dialog implemented. Browser checks verified Shift+Tab containment, blocked background focus, Escape dismissal, and trigger focus restoration. |
| Movement activity missing | Trigger migration prepared and tested in disposable PostgreSQL via PGlite. It records authenticated transitions atomically without widening task RLS. Live activation remains pending migration deployment. |

The migration filename was generated by Supabase CLI: `supabase/migrations/20260912140438_log_project_task_movements.sql`. Run `npm run test:db` for repeatable isolated SQL tests. The fixture loads the existing owner/assignee update policy and completion-notification trigger. It checks actor/metadata, no-op and retry behavior, denied updates, personal-task exclusion, transaction rollback, rejection when activity insertion fails, function execution restrictions, and notification counts. This is not a full Supabase-stack migration rehearsal.

Regression follow-through: a task created during initial loading no longer leaves the list stuck in loading. Codex review found duplicate calendar quick-created tasks after realtime refresh; the calendar now uses shared task creation, with a component regression test and DevTools confirmation that one inserted task produces one monthly count.

Further review identified missed websocket-reconnect updates and hidden calendar task-load errors. The realtime hook now refreshes on successful subscription and re-subscription, with cleanup guards. The calendar displays task-load failures with Retry. Regression tests cover both; DevTools verified the visible error and successful retry after a simulated request failure.

Latest local checks: 14 Vitest files / 60 tests passed; TypeScript, ESLint, production build, PWA artifact validation, and isolated SQL tests passed. The complete `npm run gate` still stops at `design:lint` because the pre-existing DESIGN.md is absent. The contrast audit also remains blocked by its pre-existing missing Playwright dependency. Neither check was weakened or removed.

Graphify was refreshed after the final code changes. All 2,449 edges reference valid endpoints among 1,759 nodes; graph.json, graph.html, and GRAPH_REPORT.md are nonempty.

Final `codex review --uncommitted` completed with no actionable regressions after the earlier findings were fixed. One intermediate retry hit a usage limit; the successful retry supersedes that blocker. The reviewer independently confirmed 60 tests, isolated database tests, and the build; browser evidence above was gathered separately through DevTools MCP.

### Validation follow-up - restored design document and MCP contrast audit

The user restored DESIGN.md; design lint passes with three unused-token warnings,
and all 18 mapped colors agree with the stylesheet. The user then authorized
replacing the contrast audit's Playwright driver with Chrome DevTools MCP.
The audit now uses pinned MCP dependencies, retains its original probes and
thresholds, checks for missing results, and returns a nonzero exit code for
contrast failures or browser/tool errors. It uses an isolated headless browser
and loopback fixture server, with cleanup on success and failure.

The complete `npm run gate` passed with 15 test files / 64 tests on September 13.
On this machine, the run set `CHROME_PATH` to the installed Helium executable;
Google Chrome is not installed. A run without that setting failed promptly
with a missing-browser error, as expected. Both light and dark contrast probes
passed with Helium, and no audit MCP process remained afterward. These results
supersede the earlier missing-DESIGN.md and missing-Playwright gate blockers.
The database migration remains local and undeployed.

The follow-up `codex review --uncommitted` completed with no actionable
regressions and independently confirmed 64 tests, database movement tests,
TypeScript checks, and contrast checks.

Temporary remediation course, enrollment, assignment, submission, project, project tasks, and personal/calendar tasks were removed. No new matching student notifications remained. The two notifications documented in the original QA report predate this implementation and were not changed.

Evidence screenshots remain outside the repository at `C:/Users/WHLZCY/AppData/Local/Temp/devsched-qa-20260910/`: `remediation-editor-mobile.png` and `remediation-graded-task.png`. Browser checks used local Chromium through DevTools MCP, not the deployed Hostinger website. Physical devices, other browser engines, and live movement-trigger behavior remain unverified.
