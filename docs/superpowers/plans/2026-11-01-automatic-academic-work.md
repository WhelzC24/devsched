# Unified Course Access and Academic Workflow Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking. Use Serena for semantic retrieval and editing; preserve unrelated local changes.

**Goal:** Deliver code-first authenticated course joining, reusable approved rosters, automatic academic work for students/instructors, project assessment, grouping and activity improvements in one ordered plan.

**Architecture:** Establish server-authorized roster eligibility and credential activation before integrating the new joining UI. Build account-scoped work projections from existing coursework sources, with a revision-bound project review source. Keep source actions authoritative: the board never writes academic status, and course imports never clone student accounts or historical coursework.

**Tech Stack:** Existing React/TypeScript, Supabase/Postgres/RLS/realtime, IndexedDB offline resources, Vitest, Playwright CLI managed Chromium, Mobile MCP and Lighthouse MCP. No new UI dependency.

**Spec:** [Approved workflow and proposed engineering design](../specs/2026-11-01-automatic-academic-work.md).

**Consolidated:** 2026-11-02. This is the single implementation plan for the combined conversation. Its original filename is retained for link stability; the spec records behavior, not a competing implementation plan. Implementation is committed through `244d801`. See the [November 3 acceptance record](../../qa/2026-11-03-automatic-academic-work.md) for actual evidence and remaining rollout/verification boundaries.

## Execution order and decision boundaries

Execute R1 -> R2 -> R3 -> Tasks 1-4 -> Task 6 -> Task 7 -> Task 8 -> Task 5 (final integrated verification). Task identifiers 1-5 retain the original academic-plan references. Each unit gets focused tests and a coherent local commit; all contribute to one final acceptance record.

Before R1 identity claims are coded, resolve verified-email/ID matching, existing-account linking, protected initial-credential delivery/activation and teacher reset authority. Before Task 6, settle allocation/leader rules. Before any new reminder scheduler in Task 8, settle timing and recipients. These are bounded decisions, not permission to invent policy or weaken existing access. Unblocked planning/source investigation and pure academic derivation can continue while a decision is pending.

## Global constraints

- Academic cards have no drag handles or manual status selector.
- Instructors cannot become student group leaders or task assignees.
- Personal tasks remain private, manually managed and separate for each role.
- Do not queue announcements or new grading/review operations.
- Hosted migration and frontend publication require separate authorization.
- Checked items record completed local implementation or verification. Hosted activation and unavailable external-provider/device checks remain separate.
- Join by class code still requires authenticated identity and approved roster eligibility; nickname-only access is superseded.
- Roster import copies join eligibility only; preserve existing enrollments and all account/coursework data.
- Keep instructor approval, restricted admin provisioning, Forest + Cream, flip-card motion and existing email opt-in.

## Review focus

1. Identity spoofing, duplicate activation and shared codes must not claim an existing account or bypass roster eligibility (R1/R3); imports must not copy enrollments or credentials (R2).
2. Membership/instructor changes and account switches must not expose stale private cards or sign-in history; grouping must not overwrite existing memberships (Tasks 3/6/7).
3. Numeric zero is a final grade and missing work remains outstanding (Task 1); retried/concurrent project reviews must not accept a different submission revision (Task 2).
4. Removing a review panel must preserve feedback, return actions, history and stale-draft protection (Task 4).
5. Small screens, offline data and late realtime responses must not conceal actions or invent empty/completed states (Tasks 3 and 5).

## File boundaries

New `src/features/workload/` files own projection types, pure derivation, source loading and the academic board. Keep `src/hooks/useTasks.ts` as the existing task/personal mutation source. Existing coursework services/editors remain authoritative for grading. New project-review service/controls sit next to project-submission code. Do not rewrite the large course/project screens wholesale.

### R1: Establish roster eligibility and protected student activation

**Files:** Create timestamped additive migrations for course-roster/activation authority, `src/features/courses/courseRosterService.ts` and tests, `scripts/test-course-roster.mjs`, and a narrowly scoped Supabase Edge Function for privileged credential provisioning if the resolved design requires Auth administration. Modify `src/features/auth/accountAdmission.ts`, existing admission tests and `package.json` database test entry only as needed. Inspect current Auth/admission/RLS and enrollment RPCs before designing contracts.

**Interfaces:** Approved roster entries are distinct from enrollments. Proposed service `checkCourseJoinEligibility(courseId: string): Promise<{ eligible: boolean; reason: 'approved' | 'not-listed' | 'setup-required' }>` uses server-verified identity; client-supplied email or ID is not evidence. Provisioning and account-linking contracts are finalized only after the decision boundary above.

- [x] Define and document the exact verified identity/activation/reset contracts in the spec, including how an existing Google/email identity is reused. Do not store initial plaintext passwords in roster tables, browser caches or logs; no Auth admin key belongs in frontend code.
- [x] Write failing database/integration tests for approved and unlisted accounts, fabricated email/ID, unrelated staff, role/admission restrictions, duplicate activation, existing identities, archived courses and concurrent instructor reassignment. Prove existing enrollments and historical work remain unchanged.
- [x] Implement server-only identity matching, roster RLS and retry-safe activation. Require newly invited students to choose their first password through the BISU activation link before portal access, enforced server-side. Preserve existing account credentials. Keep responses generic enough to avoid unauthenticated roster/account enumeration. Deliver activation links through the protected email channel, not a public roster listing.
- [x] Run the new local Docker suite plus current admission/coursework tests, inspect grants and lifecycle cleanup, then commit passing R1 changes. Do not change hosted data.

### R2: Add independent roster maintenance and course-to-course import

**Files:** Create `src/features/courses/CourseRosterManager.tsx`, `CourseRosterImport.tsx` and their tests. Extend R1's `courseRosterService.ts` and database tests. Modify `src/features/courses/CourseWorkspaceScreen.tsx`, `src/pages/Courses.tsx` and the actual instructor course-creation surface located through Serena.

**Interfaces:** `importCourseRoster(input: { sourceCourseId: string; destinationCourseId: string; rosterEntryIds: string[]; operationId: string }): Promise<{ added: number; skipped: number }>` validates current authority and selected identities server-side. Define preview data separately from the mutation.

- [x] Write failing tests for select-all/subset import, duplicate skipping, denied source/destination, reassignment during confirm, retry, cancelled preview, partial invalid selections and no copying of passwords/groups/grades/enrollments. Specify atomic rejection of invalid selections rather than silent partial authorization.
- [x] Implement individual roster entry, source picker, selection/preview and import in course creation and People. A newly saved course is revealed first; import failure offers retry without creating a second course. Removing imported eligibility does not silently delete existing enrollment or work.
- [x] Verify source/destination rosters remain independent and unenrolled roster entries do not inflate assignment requirements. Check desktop/mobile touch, focus and error states; run focused UI and local database suites, then commit R2.

### R3: Implement class-code-first authenticated entry

**Files:** Modify `src/features/auth/AuthIntro.tsx`, `AuthScreen.tsx`, `useAuthFlow.ts`, `googleOAuth.ts` and affected tests; `src/pages/Courses.tsx` and `src/components/ProtectedRoute.tsx` where required. Create `src/features/auth/JoinCourseScreen.tsx`, `courseJoinIntent.ts` and tests; mount the route in the existing application route owner found through Serena.

**Interfaces:** A short-lived local join intent contains a course reference and stage, never a credential or authorization grant. After authentication/setup, call the roster-aware joining RPC and navigate to the confirmed course. Resolve class-code metadata through a rate-limited, minimal server endpoint without exposing the roster.

- [x] Write failing flow tests for valid/invalid codes, Google callback continuation, new-account activation, first-password setup, existing sign-in, setup/admission delays, roster mismatch, expired intent, open-redirect attempts, account switch, duplicate callbacks and interrupted/offline joins.
- [x] Implement course confirmation -> authentication/registration -> roster verification -> enrollment -> course navigation. Preserve existing standalone sign-in, password recovery and instructor/admin boundaries. Activation links verify the prepared identity and require first-password setup rather than silently making a duplicate account. Validate BISU Google identity on the server, not only by frontend email suffix.
- [x] Keep Forest + Cream and flip-card/reduced-motion behavior, explicit loading/retry and field focus. A failed join does not falsely show enrollment success or destroy a valid account session.
- [x] Run auth, route, admission and course tests plus local real Google-contract/credential flows where controllable. Document provider checks that require real external identity separately. Commit passing R3 work.

### Task 1: Define and test automatic card states

**Files:** Create `src/features/workload/academicWorkTypes.ts`, `academicWorkState.ts`, `academicWorkState.test.ts`. Consult `src/features/courses/courseWorkspaceTypes.ts`, `src/features/tasks/studentTaskState.ts`, `src/features/projects/projectWorkspaceTypes.ts`.

**Interfaces:** Export `AcademicWorkSnapshot` (actor, courses, assignments, enrollments, submissions, projects, student memberships and current revision-bound reviews), `AcademicWorkCard` (stable key, source kind/id, course, title, due date, role-specific state, flags, counts and owning destination), and `deriveAcademicWork(snapshot: AcademicWorkSnapshot, now: Date): AcademicWorkCard[]`. Model student and instructor states as distinct unions, not generic writable TaskStatus.

- [x] Write failing `academicWorkState.test.ts` cases: graded zero -> Completed; submitted -> Submitted/Needs Action; returned -> To Do/Waiting; all received graded but one enrolled student missing -> not Completed; zero enrollments -> Waiting; overdue flag does not override review work; project acceptance must match current revision; shared member visibility excludes nonmembers; duplicate input rows do not duplicate cards.
- [x] Run `npx vitest run src/features/workload/academicWorkState.test.ts` and confirm the intended missing implementation fails.
- [x] Implement pure derivation with injected `now`, deterministic sorting, critical-before-high priority, and the spec's instructor state precedence. Keep personal and project-subtask rows outside this projection.
- [x] Run the focused suite; require all cases pass and commit only Task 1 files.

### Task 2: Add explicit project review with server authority

**Files:** Create a uniquely timestamped migration `supabase/migrations/<execution-timestamp>_project_review.sql`, `src/features/projects/projectReviewService.ts`, its `.test.ts`, `ProjectReviewControls.tsx`, its `.test.tsx`, and `scripts/test-project-review.mjs`. Modify `projectWorkspaceTypes.ts`, `ProjectWorkspaceScreen.tsx`, and `package.json` test:db entry. Read `20261025060000_project_submission.sql` and `scripts/test-project-submission.mjs` before implementation.

**Interfaces:** `reviewCourseProject(input: { projectId: string; action: 'accept' | 'return'; expectedRevision: number; operationId: string; feedback: string }): Promise<ProjectReviewResult>`. RPC `review_course_project(p_project_id, p_action, p_expected_revision, p_operation_id, p_feedback)` records actor, outcome, reviewed submission revision and feedback in immutable history. Result contains current project submission/review state and operation outcome; follow existing replay-result conventions.

- [x] Add failing local database cases for responsible instructor acceptance, student/unrelated instructor rejection, archived-course rejection, return/reopen, stale revision, retry after lost response, and concurrent review versus unsubmit. Check no client can write review columns/history directly. Acceptance must not close student subtasks or assign the instructor.
- [x] Run `node scripts/test-project-review.mjs` against the verified isolated local Docker database; record the expected failing checks.
- [x] Implement RLS, row locks, revision checks, idempotency, current-course authority, review invalidation on subsequent submit/unsubmit, and realtime visibility. Returning reopens authorized student edits atomically. Preserve submission history and existing lifecycle deletion behavior; integrate real transition notifications through existing deduplication, not projection refresh.
- [x] Add service/control tests: duplicate click, offline disabled, stale response, feedback/history, accept/return and safe error recovery. Mount controls only for authorized staff in the project detail, with the current review outcome visible to students.
- [x] Run focused Vitest suites, new database suite and existing project-submission/authority database scripts. Commit the migration, implementation and tests together after passing. Do not apply to hosted Supabase.

### Task 3: Load complete, account-scoped academic snapshots

**Files:** Create `src/features/workload/academicWorkService.ts`, `academicWorkService.test.ts`, `useAcademicWork.ts`, `useAcademicWork.test.tsx`. Reuse `src/hooks/useOfflineResource.ts`, `src/hooks/useRealtimeRefresh.ts` and existing offline-store account boundaries; do not duplicate cache infrastructure.

**Interfaces:** `loadAcademicWorkSnapshot(actor: { id: string; role: 'student' | 'instructor' }): Promise<AcademicWorkSnapshot>`. `useAcademicWork(actor)` returns cards plus loading/error/cached/offline state and `retry()`. Account and role form part of the cache/resource identity.

- [x] Add failing source/hook tests for complete multi-page roster/submission counts, course assignment scope, membership withdrawal, instructor reassignment, archive/delete, account switch during a request, failed source read, cached offline load and duplicate realtime events.
- [x] Run the two focused suites and confirm meaningful failures.
- [x] Implement bounded/pageable reads under existing RLS. If a source cannot safely be aggregated under current RLS, extend the Task 2 migration with a tested authorized read RPC rather than granting broader table access. Load required student-private and instructor-roster data only for the current role. A failed constituent source makes the snapshot unavailable; never silently aggregate partial results.
- [x] Subscribe to relevant coursework, project review/submission, enrollment/membership and course changes using existing realtime refresh/debounce patterns. Recheck server authority after invalidation. Guard late account/request responses. Update cached counts and states atomically from the same snapshot; refresh deadline flags from a clock without source mutations.
- [x] Run focused suites plus existing offline-resource/realtime tests; commit Task 3 files and any narrowly required source grants with their database tests.

### Task 4: Integrate both My Tasks portals and assessment details

**Files:** Modify `src/pages/Tasks.tsx`, `src/pages/Tasks.test.tsx`, `src/features/tasks/task-overviews.css`, `src/features/tasks/taskNavigation.ts`, `taskNavigation.test.tsx`; create `src/features/workload/AcademicWorkBoard.tsx` and `AcademicWorkBoard.test.tsx`. Modify `src/features/courses/CourseWorkspaceScreen.tsx`, `SubmissionReviewEditor.tsx` and existing tests only where needed for focused assessment navigation. Reuse project detail controls from Task 2.

**Interfaces:** `AcademicWorkBoard` consumes Task 3's cards/load state and navigation callbacks; it emits no status mutation. Student tabs: Coursework / Personal. Instructor tabs: Teaching Work / Personal. Reuse existing assignment/project routes and focus parameters, extending `taskNavigation.ts` compatibly if needed.

- [x] Add failing UI tests for role-specific columns, no academic dragging/status editing, separate personal create/edit/delete/move controls, one aggregate assignment card with counts, project member summary, keyboard card opening and exact source/detail navigation. Preserve existing personal-project access rather than dropping non-course work from navigation.
- [x] Run affected suites; confirm intended UI failures.
- [x] Implement board and tabs with course filters/search and useful empty/unavailable/saved-data states. Cards explain automatic status with short text and show actionable detail links. Keep project subtask movement in the project workspace; do not remove shared DnD dependencies needed elsewhere.
- [x] Consolidate assignment submission and instructor assessment details using the existing editors/services. Remove redundant academic review columns/panels only after gradesheet/course links and My Tasks links reach the same controls. Preserve grade history, student feedback, return/resubmission and stale-editor warnings. Never auto-save a grade or mark reviewed merely by opening the detail.
- [x] Add regression tests proving grade zero, returned work, stale draft conflicts and direct/legacy URLs still work. Reconcile related badges/priority-matrix links so summary cards and source-task counts are clearly labelled instead of silently mixing incompatible units.
- [x] Run Tasks, board, navigation, coursework, project workspace, priority-matrix and personal-task tests; commit passing Task 4 work as a coherent batch.

### Task 6: Add previewed automatic course-project grouping

**Files:** Create `src/features/courses/automaticGrouping.ts`, `automaticGrouping.test.ts`, `AutomaticGroupingDialog.tsx` and tests. Modify `CourseProjectAdministration.tsx`, `courseProjectRoster.ts` and their tests. Add a tested server RPC/migration for atomic batch creation if existing project-creation contracts cannot safely perform it.

**Interfaces:** Export `EligibleStudent` (student ID/display name), `GroupingSettings` (a discriminated group-count or target-size setting plus an optional seed), and `GroupDraft` (draft key, selected student IDs and eligible student leader ID) from `automaticGrouping.ts`. `previewGroups(students: EligibleStudent[], settings: GroupingSettings): GroupDraft[]` is pure and deterministic for a given input/seed. Finalize validation limits and leader defaults at the decision step below. Persist only after explicit preview confirmation with operation identity and server revision checks.

- [x] Settle group-count/size behavior, leftovers and leader defaults in the spec. Write failing tests for uneven populations, empty lists, duplicates, invalid sizes, absent leaders, manual adjustment and existing memberships.
- [x] Implement selection, preview, adjustment and confirm. Recheck enrollment and course authority at confirm. Prevent duplicate membership/partial group creation on retry or race; never overwrite existing groups or include instructors.
- [x] Run pure/UI/database tests and verify every created group is navigable after creation; commit passing Task 6 work.

### Task 7: Show authorized last successful sign-in

**Files:** Modify `src/pages/instructor/StudentsTab.tsx` and tests. Create a timestamped migration/read RPC and `scripts/test-student-signin-visibility.mjs`; add a small source service beside the instructor screen if needed. Consult `src/hooks/useAuth.ts` and its current audit behavior before choosing a timestamp source.

- [x] Write failing tests for only handled-course student visibility, unrelated student denial, unknown timestamps, successful versus failed login, duplicate auth delivery and course reassignment. Distinguish last sign-in from token refresh and last-seen activity.
- [x] Choose an existing authoritative successful-sign-in timestamp if available; otherwise record it server-side without adding another global auth observer. Expose only the required timestamp through a protected interface, not the Auth users table.
- [x] Add a clearly labelled, accessible timestamp/unknown display; run UI/auth/database checks and commit Task 7. Do not invent historical timestamps.

### Task 8: Verify follow-up notifications and reproduce remaining UI concerns

**Files:** Inspect existing push/reminder functions and migrations; modify only reproduced failures. Add focused regressions beside the owning module and record evidence in Task 5's unified QA report.

- [ ] Test actual desktop/phone push enablement and delivery with owned fixtures; distinguish unsupported browser push from application failures. Verify email continues to honor opt-in.
- [x] Reproduce missing-submission alert behavior. If a new scheduler is needed, define timing, recipients, eligible missing/returned states and suppression after submission/grading before implementation. Test repeated runs, retries, enrollment changes and recipient deduplication; do not send alerts on board refresh.
- [ ] Check reported deletion permissions, task visibility and specific usability complaints in all affected roles. Clarify the unclear font-size comment; do not apply a global font change without evidence. Fix confirmed defects in bounded commits with regression tests.
- [x] Report verified passes, actual fixes and unresolved items separately. Finish with Task 5's integrated gates; do not mark untested complaints resolved.

### Task 5: Verify complete workflows and document rollout readiness (run last)

**Files:** Add `docs/qa/<execution-date>-automatic-academic-work.md`; update `TASKS.md`, relevant `SPEC.md` workload requirements and the plan checkboxes with actual evidence. Add focused regressions to their owning suites when bugs are reproduced.

- [x] In isolated local Supabase, provision disposable student/member/leader/instructor accounts and a course with missing work. Disable real outbound email for fixtures. Verify actual assignment -> submit -> zero-grade -> return -> resubmit -> final grade and project submit -> return -> resubmit -> accept -> unsubmit across simultaneous sessions. Prove realtime delivery without duplicate cards/notifications, unauthorized writes, teacher reassignment and course archive behavior.
- [x] Verify class-code entry -> authentication/activation -> roster check -> enrollment -> exact course, then import selected students into a second course and join without account duplication. Cover grouping, leader permissions, last-sign-in visibility and actual follow-up delivery. Test existing-account migration compatibility and admin boundaries; no real student credentials or mail are used. External BISU Google consent and hosted cron/webhook acceptance are separately recorded limitations.
- [x] Use Playwright CLI with managed Chromium for desktop and narrow responsive layouts of both roles; inspect screenshots at 360, 390, 768, 1024 and 1440 px. Test keyboard focus, long titles, counts, detail navigation and offline/reconnect. Verify Personal still moves manually and academic cards do not. Do not replace real source workflows with mocked authentication for acceptance.
- [x] Verify device connectivity through Mobile MCP. Use the connected phone, otherwise existing DevSched_QA emulator; test installed-PWA navigation and the same student/instructor workflows with native taps. Request authorization for temporarily disabling real device networking if needed; emulator offline controls need no physical-phone disruption.
- [x] Run Lighthouse MCP in desktop and mobile modes against the built local target; record performance, accessibility, best practices and any unavailable coverage. Fix reproduced UI regressions and rerun only affected checks.
- [x] Run `npm run gate` against the verified local test stack and `./scripts/validate.sh` in the supported shell. The complete gate passed with two process-local Vitest workers after two default-concurrency timing failures; no tests or timeouts were changed. Configuration validation passed 11 skills. Owned fixture records and credential file were removed and task-owned servers/emulator stopped. Tool policy blocked removal of the ignored temporary persistent-browser profile; the acceptance record reports this cleanup limitation and missing positive desktop push coverage.
- [x] Self-check the implemented diff against every spec section and record remaining limitations and migration ordering in the acceptance record. Independent application review's one finding was corrected and confirmed; final CLI documentation review reports no actionable findings. Commit task-owned documentation and report local evidence separately from deployment and unavailable coverage. Push, PR, merge and hosted migration require separate authorization.

## Rollout sequence after separate authorization

Apply tested additive roster/activation and project-review migrations first, plus grouping/activity changes and any required Edge Functions. Verify RPC grants/RLS/realtime, admission compatibility, preserved existing enrollments and project submit/unsubmit before frontend publication. New roster restrictions must not break the deployed client's joining contract: use backward-compatible gates and a coordinated activation switch, then retire old bypasses only after frontend readiness. Define rollback behavior for joining restrictions before activating them. Publish only after backend readiness and CI; verify authorized production flows. Retain review history and existing coursework; avoid destructive schema rollback. Do not fabricate historical project acceptance, sign-ins or extra task rows.
