# Coursework Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Use subagents only when separately authorized by the user or applicable instructions. Steps use checkbox syntax for tracking.

**Goal:** Add editable coursework instructions, private file submissions and a role-scoped assignment gradesheet through one consistent course workspace.

**Architecture:** Extend course assignments in `tasks` and existing `assignment_submissions`. Keep private attachment metadata separate from signed download URLs. Extract only the affected coursework components from the existing large workspace; retain its course loading, role checks and realtime integration.

**Tech Stack:** React, TypeScript, Supabase PostgreSQL/Auth/Storage/Realtime, Vitest/Testing Library, local Docker Supabase, Playwright, mobile-mcp and Lighthouse MCP.

**Spec:** [Approved design](../specs/2026-10-25-coursework-feedback-design.md).

## Global Constraints

- DevSched assignment scores only; no exams/quizzes or weighted final grades.
- Preserve existing submissions, grades, feedback, personal tasks and project authority.
- PDF, DOCX, XLSX, PPTX, JPG and PNG; 10 MiB per file, at most five files.
- All new writes require connectivity; no new offline queues or queued announcements.
- Students see only their own grades and attachments. The responsible instructor and authorized administrator can oversee the course.
- Desktop and mobile share acceptance scope; inspect actual separate controls.
- No new UI/dependency framework. Preserve light/dark themes and reduced motion.
- Work locally first; no hosted migration, push, PR, merge or deployment from plan approval alone.

## Review Focus

1. A lost submission response followed by retry must not duplicate files or overwrite newer work (Tasks 2-3).
2. A forged course/student/storage path must not reveal files or permit grading another account (Tasks 1-3).
3. A legacy grade with no maximum must remain unchanged and must not imply a percentage (Task 4).
4. Enrollment removal, instructor reassignment or sign-out during a request must invalidate further access (Tasks 2, 4-5).
5. Long names, many assignments and formula-like CSV cells must remain usable and safe (Tasks 4-5).

## Current source and planned boundaries

Existing `src/features/courses/CourseWorkspaceScreen.tsx` contains `createAssignment`,
`submitAssignment`, `reviewSubmission` and all coursework rendering. Submission is
currently text-only despite an `attachment_url` column. Existing progress shows a
raw-grade average; do not reuse it as a normalized gradesheet result.

Modify `src/features/courses/courseWorkspaceTypes.ts` for shared contracts. Proposed
new modules under the same directory are `courseworkService.ts`,
`AssignmentEditor.tsx`, `AssignmentSubmissionEditor.tsx`, `assignmentAttachments.ts`,
`CourseGradesheet.tsx` and `gradesheet.ts`, with colocated tests. These paths are
planned creations, not existing APIs. Use timestamped additive migrations and
`scripts/test-coursework.mjs` for database regression checks.

### Task 1: Editable published assignments

**Files:** existing workspace/types/tests; new service, editor and tests; new
`supabase/migrations/<actual-timestamp>_coursework_editing.sql` and DB test script.

**Interfaces:** `updateCourseAssignment(input: { id: string; expectedUpdatedAt: string; title: string; description: string; dueDate: string | null; priority: string }): Promise<CourseTask>`. Add authoritative `updated_at` and explicit edit timestamp to the returned assignment contract; creation alone must not display Edited.

- [ ] Write failing editor tests for prefilled values, cancel, whitespace-only title, offline disable, retained text after failure and stale-edit recovery. Write DB tests for student/other-instructor denial, current-instructor success and two concurrent edits where exactly one revision succeeds.
- [ ] Run focused Vitest and `node scripts/test-coursework.mjs`; confirm failures are the missing behavior, not absent environment credentials.
- [ ] Add a narrowly scoped server operation that validates current authority and revision atomically. Protect section/creator identity; update only editable fields. Preserve submissions, scores and feedback.
- [ ] Integrate the editor with current assignment cards and realtime refresh. Show Edited only after a successful edit; keep stale local text available for reconciliation.
- [ ] Re-run focused tests and local PostgreSQL concurrency checks; commit only this deliverable after passing checks.

### Task 2: Private attachment lifecycle

**Files:** new attachment module/tests; shared service/types; additive private Storage/metadata migration; DB test script and local Storage integration fixture.

**Interfaces:** `validateAssignmentFiles(files: File[]): string | null`; attachment metadata contains `id`, `submission_id`, `storage_path`, `original_name`, `content_type` and `size_bytes`. `getAssignmentDownload(attachmentId: string): Promise<string>` returns a short-lived authorized URL. Keep upload cancellation through `AbortSignal` and byte-progress callbacks in the upload adapter.

- [ ] Add failing tests for every allowed format, zero-byte files, five-file count, exact size boundary, oversized/unsupported files and sanitized display names. Do not trust extension checks alone.
- [ ] Add local Storage tests for forged object paths, cross-student reads, cross-course writes, removed enrollment, instructor reassignment and expired download access. Verify authoritative file limits and membership checks, not just frontend validation.
- [ ] Create a private bucket and attachment metadata model. Use account/assignment-bound unique object identifiers, not user-supplied filenames as object keys. Separate uploaded candidates from attached submitted work.
- [ ] Implement authorized finalization and cleanup: only verified existing objects may attach; interrupted uploads remain retryable or removable; cleanup must never delete committed files. Provide a bounded expiry/reconciliation mechanism for abandoned candidates and record how it is invoked.
- [ ] Test upload success followed by metadata failure, cancellation, failed cleanup and response-loss retry. Verify retry cannot replace a newer submission revision. Re-run local Storage/DB tests and commit the lifecycle independently.

### Task 3: Student file submission and instructor review

**Files:** new submission editor/tests; workspace/service/types; attachment module; local end-to-end fixture.

**Interfaces:** `submitCourseAssignment(input: { taskId: string; expectedUpdatedAt: string | null; content: string; attachmentIds: string[]; operationId: string }): Promise<AssignmentSubmission>`. The server binds the student identity; stable operation IDs support idempotent retries, with revision checks for edits.

- [ ] Write failing UI tests for text-only, file-only, mixed work, accessible file removal, upload progress/cancel, retry, duplicate taps and offline submission. Files must not be presented as submitted before finalization succeeds.
- [ ] Integrate the private lifecycle and existing submission/review states. Preserve legacy text/link records. Show filenames, sizes, download errors and expired-link retry; never render an uploaded document as active HTML.
- [ ] Enforce student-owned content/attachment updates separately from instructor-only score/status/feedback updates. A submitted or graded record must not accept forged student grade edits.
- [ ] Test replacement/resubmission explicitly: ungraded and returned work may be revised; graded work is read-only until explicitly returned by the instructor. Returning clears the current grade and retains a private review-history entry; resubmission preserves prior feedback as history. A failed replacement retains the previous committed version and must not carry an old grade forward as though it grades new work. Add a narrowly scoped review-history table in this task's additive migration.
- [ ] Verify actual uploads/downloads and cross-session refresh in local Docker Supabase. Test account switch mid-upload and cleanup; commit after focused checks pass.

### Task 4: Assignment gradesheet

**Files:** new gradesheet component/helper/tests; service/types/workspace; additive points migration; DB test script; `package.json` DB gate entry.

**Interfaces:** `buildGradesheet(assignments: GradeAssignment[], students: GradeStudent[], submissions: AssignmentSubmission[]): GradeRow[]`; `exportGradesheetCsv(rows: GradeRow[], assignments: GradeAssignment[]): string`. Define these DTOs alongside existing course types, with nullable maximum points and explicit submission status rather than zero-filled blanks.

- [ ] Write failing tests for zero vs missing, returned/submitted states, legacy unknown maximum, decimal grades, different assignment scales, unauthorized peers and search/export consistency. Test CSV commas, quotes, newlines and leading formula characters.
- [ ] Add nullable maximum points for legacy assignments; default new assignments to 100. Validate positive finite maxima and finite scores between zero and the known maximum on the server. Lock maximum-point changes after grading for this release; do not modify legacy values automatically.
- [ ] Implement desktop student-by-assignment table with accessible headings and contained horizontal scrolling. Mobile uses expandable student summaries with full assignment names. Student mode renders only the signed-in student's results; instructor/admin mode is course-authorized.
- [ ] Reuse submission review from cells. Make each loading/unavailable/retry state distinguishable from an empty class. Preserve raw legacy scores and label unknown maxima. Use earned/possible totals only over graded assignments with known maxima and label excluded legacy entries; do not label this an official final grade.
- [ ] Export all authorized filtered rows, with formula-safe quoting, clear status labels and matching assignment maxima. Keep downloaded exports user-initiated and out of service-worker application caching.
- [ ] Verify realtime grade updates, enrollment changes and instructor reassignment in separate local sessions. Add the new DB script to `test:db`, run focused tests and commit.

### Task 5: Shared interface polish and release acceptance

**Files:** affected coursework components/styles/tests; `SPEC.md`, `TASKS.md`; new `docs/qa/2026-10-25-coursework-feedback.md` and hosted rollout instructions.

- [ ] Standardize View instructions, Submit work, Review submission and Edit assignment placement and copy. Check all three roles, keyboard focus, touch access, reduced motion, dark contrast and in-flight error feedback.
- [ ] Verify at desktop and narrow widths, including 360/390 px mobile and 768-1100 px desktop. Include long filenames/names/instructions, many assignments, empty classes, virtual keyboard and fixed bottom navigation. Screenshots must establish actual layout, not DOM assertions alone.
- [ ] Use mobile-mcp to check connectivity and repeat the installed-PWA workflow on the physical device; preserve device settings and restore any explicitly authorized connectivity changes. If unavailable, report that exact acceptance gap.
- [ ] Use Lighthouse MCP on the local built target in desktop/mobile modes; record scores, exact URL, authenticated coverage and limitations. Audit dark authenticated controls separately where Lighthouse cannot reach them.
- [ ] Run `npm run gate` against isolated local Supabase, including the new database suite; do not use hosted credentials or email real users. Run repository validation if configuration/layout changes require it.
- [ ] Run `codex review --uncommitted` after the full gate, verify findings, fix actionable defects, rerun affected checks and repeat until clean. An unavailable review is a readiness blocker.
- [ ] Record per-feature evidence and blockers. Commit coherent verified batches; no unrelated QA findings or source-photo paths in Git.

## Hosted rollout and recovery (separate authorization)

Back up affected data and Storage configuration before hosted application. Deploy
additive backend prerequisites before the frontend; keep existing submission
columns until legacy records are demonstrably compatible. Verify private bucket,
authorization and cleanup scheduling on the hosted target before enabling uploads.
Do not claim live availability based on local tests. Obtain authorization for
hosted changes and publication; merging master triggers Hostinger deployment.

If rollout fails, disable the new entry points and restore the previous frontend;
preserve uploaded work and metadata for reconciliation. Avoid destructive schema
rollback or automatic deletion of submitted files/grades.

## Handoff status

Local implementation completed natively. Five migrations were exercised locally;
hosted migration application, scheduling and publication remain separate.
The gate passed 630 tests and eleven database suites. Follow-up Codex review was
clean after fixes from the independent whole-change review. See
[verification and explicit device/Lighthouse limits](../../qa/2026-10-25-coursework-feedback.md)
and [operations](../../qa/coursework-operations.md). The original step checkboxes
are retained as the detailed acceptance checklist; they do not certify untested
physical-device or hosted workflows.
