# Instructor Course Management Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans task by task. Preserve the user's native inline execution preference.

**Goal:** Finish assigned-course editing, read-only archives, restoration, safe deletion and class-code copying.

**Architecture:** Transactional authorized RPCs own lifecycle changes. Database guards enforce archived read-only state for old and current clients; existing private upload retention handles detached assignment files. Shared management controls serve course lists, workspaces and admin oversight.

**Tech Stack:** React/TypeScript, Supabase/PostgreSQL, Vitest, local Docker, Playwright/Mobile/Lighthouse MCP.

**Spec:** `docs/superpowers/specs/2026-10-26-instructor-course-management-design.md`

## Global Constraints

- Current assigned instructor or active admin; source/creator never grants management.
- Read-only archives retain authorized reads and moderator/report safety actions.
- Delete only archived courses after exact-name confirmation; preserve personal/shared originals.
- Stable operation IDs, revision checks, server counts and durable private-file cleanup.
- Online-only management; no announcement/email queue.
- Local verification before any hosted rollout; preserve unrelated work.

## Review Focus

- Lost responses must confirm prior results without repeating stale writes.
- Concurrent archive and old-client child writes must serialize safely.
- Reassignment must revoke the previous instructor's management access.
- Academic cascades must preserve private cleanup metadata and personal work.
- Narrow touch controls, keyboard dialogs and clipboard failures must remain usable.

### Task 1: Authorized lifecycle and read-only backend

**Files:** Create `supabase/migrations/20261026080000_course_lifecycle.sql` and `scripts/test-course-lifecycle.mjs`; update the DB test command.

**Interfaces:** `manage_course(p_id uuid,p_revision bigint,p_operation_id uuid,p_action text,p_details jsonb)` returns the confirmed course/result; actions edit/archive/restore/delete. `course_deletion_preview(p_id uuid)` returns revision, course name and server counts. Lifecycle columns: archived_at, archived_by, management_revision.

- [x] Write/run failing isolated PostgreSQL tests for assigned-instructor/admin authority, denied students/unrelated/inactive actors, revision/name checks, retry payloads and archive/restore/delete behavior.
- [x] Implement RPCs, protected lifecycle fields, archive write guards, cleanup-safe explicit project deletion and exact server inventory. Cover child paths, legacy private ownership, reassignment and parent lock order.
- [x] Run tests including >1000 rows, personal-resource preservation and late-file cleanup; commit passing backend batch.

### Task 2: Shared course management and navigation

**Files:** Create `src/features/courses/CourseManagement.tsx` and tests; modify `src/pages/Courses.tsx`, course workspace/types and admin course oversight.

**Interfaces:** Shared controls consume lifecycle row plus onChanged callback. URL `view=archived` selects archive list. Clipboard button reports exact success text from the spec.

- [x] Write/run failing UI tests for active/archive filters, management role visibility, edit drafts/conflicts, typed deletion, restore and clipboard failure.
- [x] Implement accessible shared dialogs/actions, exact-course reveal and confirmed-state updates; show archived read-only workspace and suppress write controls while preserving reads.
- [x] Run affected suites, typecheck and lint; commit passing UI batch.

### Task 3: Acceptance and rollout readiness

**Files:** Add course-lifecycle QA evidence; update TASKS.md and this plan.

- [x] Verify real local Docker HTTP/Storage/realtime authorization and races using disposable fictional accounts; clean owned fixtures.
- [x] Verify desktop/narrow/mobile emulator, keyboard/dark/reduced motion and Lighthouse scope; run full local gate and required Codex review, fix actionable defects and revalidate.
- [ ] Commit/sync local source. Publish the already completed frontend fixes and this feature only within explicit publication authorization; hosted migration activation remains separately scoped.

## Subsequent work

Instructor assignment attachments receive a separate focused design/plan, reusing private file lifecycle. Older verification gaps remain tracked individually; human respondent acceptance cannot be fabricated by automation.
