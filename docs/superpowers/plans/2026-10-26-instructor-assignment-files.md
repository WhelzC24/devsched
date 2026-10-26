# Instructor Assignment Files Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans with the user's native inline execution preference.

**Goal:** Let assigned instructors/admins publish assignment activity sheets and templates for enrolled students to download.

**Architecture:** Reuse private assignment-files uploads with an explicit instruction purpose, published attachment state and atomic revision-safe attachment replacement. Keep student submission files separate. Reuse delayed Storage-first cleanup when files are replaced or tasks/courses/accounts are deleted.

**Tech Stack:** React/TypeScript, Supabase/PostgreSQL/Storage, Vitest/PGlite, Docker and browser/device MCP.

**Spec:** The queued instructor attachment request in TASKS.md and the design decisions below. The user requested completion of the queued work; defaults preserve existing upload conventions.

## Design and constraints

- Instructors manage files on their currently assigned course assignments; active admins retain oversight. Students can download published instruction files only for enrolled assignments. Reassigned/inactive users lose access.
- Up to five files, 10 MB each: PDF, DOCX, XLSX, PPTX, JPG/JPEG, PNG, matching current submission limits. Keep private immutable objects, short signed downloads, cancellation/progress, online-only uploads and archive guards.
- A new assignment is saved first and revealed using the existing creation navigation. Its activity-sheet upload control is immediately available there. Explain this two-step workflow in the creation form; do not report a failed file upload as a failed assignment creation or create duplicate assignments on retry.
- Files remain unpublished until the explicit Save Files operation confirms them. Removing a file from the editor takes effect only after Save Files. Stale saves preserve the draft and offer reload/discard; unchanged lost-response retries confirm prior results without overwriting newer changes.
- Student submission uploads cannot be relabeled or attached as instructor instructions. Published instruction files are excluded from the abandoned-upload worker. Detachment preserves object metadata beyond the two-hour signed-upload-token window.
- Preserve existing student submission/editor behavior and authorized archived downloads. No public bucket, email campaign, offline file queue or new provider.

## Review focus

- Role changes and reassignment cannot attach a previous owner's pending upload.
- A cleanup claim racing publication cannot delete a newly published attachment.
- Lost responses and competing text/file edits preserve the newer server data.
- Course deletion, late signed uploads and rejected commits retain cleanup paths.
- Mobile file selection, long filenames, cancellation and stale drafts remain usable.

### Task 1: Private instruction lifecycle

**Files:** Create `supabase/migrations/20261026090000_assignment_instruction_files.sql`, `scripts/test-assignment-instructions.mjs`; update package DB suite.

**Interfaces:** `begin_assignment_instruction_upload(p_task_id,p_name,p_content_type,p_size)` returns an instruction upload. `set_assignment_instruction_files(p_task_id,p_expected_updated_at,p_attachment_ids,p_operation_id)` atomically publishes/replaces files and returns confirmed task revision. Add upload purpose and instruction_attached_at metadata.

- [x] Write/run failing authority, size/type/count, purpose separation, revision/retry, cleanup and archive regressions.
- [x] Implement the RPCs, private read/write policies, retention guards and safe student-submission compatibility.
- [x] Run isolated DB tests; commit passing backend batch.

### Task 2: Instructor file controls and student downloads

**Files:** Create `src/features/courses/AssignmentInstructionFiles.tsx` and tests; modify assignment file service/types and CourseWorkspaceScreen.

- [ ] Write/run failing UI/service tests for file selection, upload progress/cancel, stale drafts, safe retries, removal confirmation, offline/read-only controls and student downloads.
- [ ] Reuse the upload transport and file list; provide a clearly labeled activity-sheet/template editor and creation guidance. Refresh confirmed state without discarding failed drafts.
- [ ] Run affected suites/typecheck/lint; commit passing frontend batch.

### Task 3: Runtime acceptance and delivery

- [ ] Verify actual local HTTP/Storage access with fictional student/instructor/admin accounts, reassignment, archived reads and cleanup; remove owned fixtures.
- [ ] Verify desktop/narrow/mobile emulator with file selection/touch, keyboard/dark/reduced motion and Lighthouse scope.
- [ ] Run full gates and required fresh reviews; fix actionable defects and revalidate. Commit/sync the main local folder.
- [ ] Apply hosted prerequisites and publish only within the separately authorized rollout scope; do not certify human questionnaire responses by automation.
