# Project Tasks and Priority Views Implementation Plan

**Goal:** Make project work easier to complete and monitor, and let students and instructors prioritize academic work from My Tasks.

**Architecture:** The Project Workspace reuses project tasks, permissions, and status mutations in a responsive list. My Tasks offers workflow and priority views over the same academic cards and keeps private tasks in their own scope.

**Tech stack:** React, TypeScript, Tailwind CSS, React Router, Supabase, Vitest, and Playwright.

**Decisions:** Keep project submission separate from task completion. Use existing deadlines, task statuses, review counts, and priorities. Keep the existing data model, course roles, project authority, and offline behavior.

## Project Workspace

- [x] Replace the board surface in `ProjectWorkspaceScreen.tsx` with a task list. Keep the existing section ID and task detail links valid.
- [x] Show status, owner, and due date in each row. Let authorized users start a task, mark it done, and choose another supported state. Keep creation, editing, and deletion under their existing permissions.
- [x] Offer My tasks, All tasks, Due soon, and Overdue. Default students to My tasks where appropriate and ensure opening a specific task reveals it even if the default filter would hide it.
- [x] Add counts, the next deadline, overdue work, and unassigned work to the overview. Keep the submission and review controls explicit.
- [x] Verify student assignee and group leader actions, read-only instructor monitoring, deep links, empty states, and desktop and mobile layout.

## My Tasks

- [x] Add Workflow and Priority views to Coursework and Teaching Work. Default to Workflow and share search and course filters across views.
- [x] Preserve one academic card per assignment or project. Keep student revision and deadline signals and instructor grading, review, and follow-up signals meaningful within their respective views.
- [x] Add a private priority view to Personal. Keep its data and counts separate from academic work.
- [x] Route legacy Priority Matrix links to the corresponding My Tasks view while preserving its existing role access and supported filter information.
- [x] Verify card identity and links, filter persistence, role isolation, empty states, and responsive priority sections.

## Integration

- [x] Run focused tests, the full application gate, and the scope-limited Codex review.
- [x] Verify the integrated workflows in managed Chromium against isolated Supabase on desktop and mobile widths. Record Lighthouse and device coverage.
- [x] Commit the plan and the verified implementation without unrelated local edits.

### Browser and device evidence

- Managed Chromium with isolated Supabase passed project filters, deep links, browser Back after filtering, status changes, instructor read-only monitoring, academic priority grouping, private scope, and legacy routing at 1440 px and 390 px. Disposable fixtures were removed.
- Lighthouse MCP audited the local production-build sign-in page in desktop and mobile modes. Performance scored 57 and 82, with LCP of 3.9 s and 3.8 s. Accessibility and best practices each scored 100 in both modes.
- Mobile MCP connected to the Android 15 emulator and reached the DevSched browser shell. The Android localhost bridge command was blocked by tool policy. Authenticated Android and installed-PWA verification remain open.

- The full gate passed with 994 unit tests. After the final focus and deadline changes, TypeScript, project lint, and 153 focused tests passed. Codex review reported no actionable findings.
- A date-only task created from the 390 px flow retained its Manila end-of-day deadline after sync to local Supabase. One immediate Start-to-Done run timed out waiting for the second write. The rerun passed after waiting for the first write to finish syncing.
