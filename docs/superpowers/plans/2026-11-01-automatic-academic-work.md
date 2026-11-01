# Automatic Academic Work Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking. Use Serena for semantic retrieval and editing; preserve unrelated local changes.

**Goal:** Make Student and Instructor My Tasks reflect coursework automatically, retain separate personal work, and consolidate assessment access without losing grading functionality.

**Architecture:** Build account-scoped read projections from existing course assignment, submission, project and membership sources. Add a revision-bound project review source for explicit acceptance/return. Keep mutations in the owning workspace services; the board never writes academic card status.

**Tech Stack:** Existing React/TypeScript, Supabase/Postgres/RLS/realtime, IndexedDB offline resources, Vitest, Playwright CLI managed Chromium, Mobile MCP and Lighthouse MCP. No new UI dependency.

**Spec:** [Approved workflow and proposed engineering design](../specs/2026-11-01-automatic-academic-work.md).

## Global constraints

- Academic cards have no drag handles or manual status selector.
- Instructors cannot become student group leaders or task assignees.
- Personal tasks remain private, manually managed and separate for each role.
- Do not queue announcements or new grading/review operations.
- Hosted migration and frontend publication require separate authorization.
- Planning only is complete; every implementation checkbox below starts unchecked.

## Review focus

1. Numeric zero is a final grade; missing submissions never disappear behind a completed aggregate (Task 1).
2. Membership/instructor changes and account switches must not expose stale private cards (Task 3).
3. A retried or concurrent project review must not accept a different submission revision (Task 2).
4. Removing a review panel must preserve feedback, return actions, history and stale-draft protection (Task 4).
5. Small screens, offline data and late realtime responses must not conceal actions or invent empty/completed states (Tasks 3 and 5).

## File boundaries

New `src/features/workload/` files own projection types, pure derivation, source loading and the academic board. Keep `src/hooks/useTasks.ts` as the existing task/personal mutation source. Existing coursework services/editors remain authoritative for grading. New project-review service/controls sit next to project-submission code. Do not rewrite the large course/project screens wholesale.

### Task 1: Define and test automatic card states

**Files:** Create `src/features/workload/academicWorkTypes.ts`, `academicWorkState.ts`, `academicWorkState.test.ts`. Consult `src/features/courses/courseWorkspaceTypes.ts`, `src/features/tasks/studentTaskState.ts`, `src/features/projects/projectWorkspaceTypes.ts`.

**Interfaces:** Export `AcademicWorkSnapshot` (actor, courses, assignments, enrollments, submissions, projects, student memberships and current revision-bound reviews), `AcademicWorkCard` (stable key, source kind/id, course, title, due date, role-specific state, flags, counts and owning destination), and `deriveAcademicWork(snapshot: AcademicWorkSnapshot, now: Date): AcademicWorkCard[]`. Model student and instructor states as distinct unions, not generic writable TaskStatus.

- [ ] Write failing `academicWorkState.test.ts` cases: graded zero -> Completed; submitted -> Submitted/Needs Action; returned -> To Do/Waiting; all received graded but one enrolled student missing -> not Completed; zero enrollments -> Waiting; overdue flag does not override review work; project acceptance must match current revision; shared member visibility excludes nonmembers; duplicate input rows do not duplicate cards.
- [ ] Run `npx vitest run src/features/workload/academicWorkState.test.ts` and confirm the intended missing implementation fails.
- [ ] Implement pure derivation with injected `now`, deterministic sorting, critical-before-high priority, and the spec's instructor state precedence. Keep personal and project-subtask rows outside this projection.
- [ ] Run the focused suite; require all cases pass and commit only Task 1 files.

### Task 2: Add explicit project review with server authority

**Files:** Create a uniquely timestamped migration `supabase/migrations/<execution-timestamp>_project_review.sql`, `src/features/projects/projectReviewService.ts`, its `.test.ts`, `ProjectReviewControls.tsx`, its `.test.tsx`, and `scripts/test-project-review.mjs`. Modify `projectWorkspaceTypes.ts`, `ProjectWorkspaceScreen.tsx`, and `package.json` test:db entry. Read `20261025060000_project_submission.sql` and `scripts/test-project-submission.mjs` before implementation.

**Interfaces:** `reviewCourseProject(input: { projectId: string; action: 'accept' | 'return'; expectedRevision: number; operationId: string; feedback: string }): Promise<ProjectReviewResult>`. RPC `review_course_project(p_project_id, p_action, p_expected_revision, p_operation_id, p_feedback)` records actor, outcome, reviewed submission revision and feedback in immutable history. Result contains current project submission/review state and operation outcome; follow existing replay-result conventions.

- [ ] Add failing local database cases for responsible instructor acceptance, student/unrelated instructor rejection, archived-course rejection, return/reopen, stale revision, retry after lost response, and concurrent review versus unsubmit. Check no client can write review columns/history directly. Acceptance must not close student subtasks or assign the instructor.
- [ ] Run `node scripts/test-project-review.mjs` against the verified isolated local Docker database; record the expected failing checks.
- [ ] Implement RLS, row locks, revision checks, idempotency, current-course authority, review invalidation on subsequent submit/unsubmit, and realtime visibility. Returning reopens authorized student edits atomically. Preserve submission history and existing lifecycle deletion behavior; integrate real transition notifications through existing deduplication, not projection refresh.
- [ ] Add service/control tests: duplicate click, offline disabled, stale response, feedback/history, accept/return and safe error recovery. Mount controls only for authorized staff in the project detail, with the current review outcome visible to students.
- [ ] Run focused Vitest suites, new database suite and existing project-submission/authority database scripts. Commit the migration, implementation and tests together after passing. Do not apply to hosted Supabase.

### Task 3: Load complete, account-scoped academic snapshots

**Files:** Create `src/features/workload/academicWorkService.ts`, `academicWorkService.test.ts`, `useAcademicWork.ts`, `useAcademicWork.test.tsx`. Reuse `src/hooks/useOfflineResource.ts`, `src/hooks/useRealtimeRefresh.ts` and existing offline-store account boundaries; do not duplicate cache infrastructure.

**Interfaces:** `loadAcademicWorkSnapshot(actor: { id: string; role: 'student' | 'instructor' }): Promise<AcademicWorkSnapshot>`. `useAcademicWork(actor)` returns cards plus loading/error/cached/offline state and `retry()`. Account and role form part of the cache/resource identity.

- [ ] Add failing source/hook tests for complete multi-page roster/submission counts, course assignment scope, membership withdrawal, instructor reassignment, archive/delete, account switch during a request, failed source read, cached offline load and duplicate realtime events.
- [ ] Run the two focused suites and confirm meaningful failures.
- [ ] Implement bounded/pageable reads under existing RLS. If a source cannot safely be aggregated under current RLS, extend the Task 2 migration with a tested authorized read RPC rather than granting broader table access. Load required student-private and instructor-roster data only for the current role. A failed constituent source makes the snapshot unavailable; never silently aggregate partial results.
- [ ] Subscribe to relevant coursework, project review/submission, enrollment/membership and course changes using existing realtime refresh/debounce patterns. Recheck server authority after invalidation. Guard late account/request responses. Update cached counts and states atomically from the same snapshot; refresh deadline flags from a clock without source mutations.
- [ ] Run focused suites plus existing offline-resource/realtime tests; commit Task 3 files and any narrowly required source grants with their database tests.

### Task 4: Integrate both My Tasks portals and assessment details

**Files:** Modify `src/pages/Tasks.tsx`, `src/pages/Tasks.test.tsx`, `src/features/tasks/task-overviews.css`, `src/features/tasks/taskNavigation.ts`, `taskNavigation.test.tsx`; create `src/features/workload/AcademicWorkBoard.tsx` and `AcademicWorkBoard.test.tsx`. Modify `src/features/courses/CourseWorkspaceScreen.tsx`, `SubmissionReviewEditor.tsx` and existing tests only where needed for focused assessment navigation. Reuse project detail controls from Task 2.

**Interfaces:** `AcademicWorkBoard` consumes Task 3's cards/load state and navigation callbacks; it emits no status mutation. Student tabs: Coursework / Personal. Instructor tabs: Teaching Work / Personal. Reuse existing assignment/project routes and focus parameters, extending `taskNavigation.ts` compatibly if needed.

- [ ] Add failing UI tests for role-specific columns, no academic dragging/status editing, separate personal create/edit/delete/move controls, one aggregate assignment card with counts, project member summary, keyboard card opening and exact source/detail navigation. Preserve existing personal-project access rather than dropping non-course work from navigation.
- [ ] Run affected suites; confirm intended UI failures.
- [ ] Implement board and tabs with course filters/search and useful empty/unavailable/saved-data states. Cards explain automatic status with short text and show actionable detail links. Keep project subtask movement in the project workspace; do not remove shared DnD dependencies needed elsewhere.
- [ ] Consolidate assignment submission and instructor assessment details using the existing editors/services. Remove redundant academic review columns/panels only after gradesheet/course links and My Tasks links reach the same controls. Preserve grade history, student feedback, return/resubmission and stale-editor warnings. Never auto-save a grade or mark reviewed merely by opening the detail.
- [ ] Add regression tests proving grade zero, returned work, stale draft conflicts and direct/legacy URLs still work. Reconcile related badges/priority-matrix links so summary cards and source-task counts are clearly labelled instead of silently mixing incompatible units.
- [ ] Run Tasks, board, navigation, coursework, project workspace, priority-matrix and personal-task tests; commit passing Task 4 work as a coherent batch.

### Task 5: Verify complete workflows and document rollout readiness

**Files:** Add `docs/qa/<execution-date>-automatic-academic-work.md`; update `TASKS.md`, relevant `SPEC.md` workload requirements and the plan checkboxes with actual evidence. Add focused regressions to their owning suites when bugs are reproduced.

- [ ] In isolated local Supabase, provision disposable student/member/leader/instructor accounts and a course with missing work. Disable real outbound email for fixtures. Verify actual assignment -> submit -> zero-grade -> return -> resubmit -> final grade and project submit -> return -> resubmit -> accept -> unsubmit across simultaneous sessions. Prove realtime delivery without duplicate cards/notifications, unauthorized writes, teacher reassignment and course archive behavior.
- [ ] Use Playwright CLI with managed Chromium for desktop and narrow responsive layouts of both roles; inspect screenshots at 360, 390, 768, 1024 and 1440 px. Test keyboard focus, long titles, counts, detail navigation and offline/reconnect. Verify Personal still moves manually and academic cards do not. Do not replace real source workflows with mocked authentication for acceptance.
- [ ] Verify device connectivity through Mobile MCP. Use the connected phone, otherwise existing DevSched_QA emulator; test installed-PWA navigation and the same student/instructor workflows with native taps. Request authorization for temporarily disabling real device networking if needed; emulator offline controls need no physical-phone disruption.
- [ ] Run Lighthouse MCP in desktop and mobile modes against the built local target; record performance, accessibility, best practices and any unavailable coverage. Fix reproduced UI regressions and rerun only affected checks.
- [ ] Run `npm run gate` against the verified local test stack and `./scripts/validate.sh` in the supported shell. Report exact failures; do not claim completion with missing required coverage. Clean only owned fixture records/files and stop task-owned servers/emulator when no longer needed.
- [ ] Self-check the implemented diff against every spec section, record remaining limitations and migration ordering, then commit task-owned documentation. Report local readiness separately from deployment. Stop before push, PR, merge or hosted migration unless separately authorized.

## Rollout sequence after separate authorization

Apply the tested additive project-review migration first; verify RPC grants/RLS/realtime and existing project submit/unsubmit compatibility. Publish the frontend only after backend readiness and CI. Verify production role flows using authorized accounts. Roll back the frontend if needed; retain review history and avoid destructive schema rollback. Existing assignments/projects gain derived cards without a task-copy backfill and without fabricating historical project acceptance.

## Companion system workstreams requested for planning

See the spec's additional oral-defense shortlist for the inspection findings. Keep these distinct from Tasks 1-5 so the automatic-work change does not silently redesign enrollment or authentication.

- [ ] Plan roster-checked enrollment: resolve roster identity matching, instructor roster maintenance and treatment of existing enrollments before changing class-code joining. Test authorized joining, shared-code outsiders and roster changes server-side.
- [ ] Plan automatic grouping: define requested group count/size, balanced allocation, treatment of existing groups and leader selection, while retaining manual adjustment. Do not automatically overwrite existing memberships.
- [ ] Plan instructor-visible last login: define a successful sign-in timestamp separately from last-seen activity, authorized handled-course visibility and an honest unknown state. Avoid duplicate auth observers/audit writes.
- [ ] Verify existing phone push and missing-submission instructor alerts end-to-end. Define follow-up timing and deduplication before adding any alert scheduler; task-card refreshes alone must not send reminders.
- [ ] Perform targeted desktop/mobile checks for reported UI complaints, deletion permissions and task visibility. Record reproduction evidence before treating an item as a bug. Clarify the unclear font-size comment before prescribing typography changes.
- [ ] Clarify initial-password provisioning and teacher-reset authority before designing authentication changes. Preserve the current recovery flow meanwhile; demonstrated Tinkercad credentials are not a proposed password policy.

Each confirmed independent feature needs a bounded design and implementation plan before coding. This shortlist is recorded work, not evidence of implementation or new runtime testing.
