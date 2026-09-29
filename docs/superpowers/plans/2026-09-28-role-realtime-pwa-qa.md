# Role, Realtime, and PWA QA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to execute this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Verify every implemented DevSched feature across Student, Instructor, and Administrator accounts in desktop and mobile layouts, repair confirmed defects, and prove realtime delivery between isolated authenticated clients.

**Architecture:** Exercise the live Vite application against the connected Supabase project with isolated browser contexts for each role. Combine source-backed feature inventory, existing unit and RLS tests, browser interaction, console/network inspection, and controlled temporary QA data that is removed after testing. Treat every observed defect as a separate root-cause investigation and regression-test cycle.

**Tech Stack:** React 19, Vite PWA, TypeScript, Supabase Auth/Postgres/Realtime, Vitest, Chrome DevTools MCP, Serena.

**Spec:** User request on 2026-09-28 for complete cross-role, desktop/mobile, realtime QA and repair.

## Global Constraints

- Use Serena for semantic retrieval, relationship analysis, diagnostics, edits, refactors, and debugging when those IDE-style tools fit the task.
- Preserve all existing user data; temporary QA records must be uniquely named and removed after their verification flow completes.
- Keep personal tasks, course assignments, and project tasks under their established role and scope rules in `mem:domain/task-authority`.
- Never expose credentials, access tokens, or private user data in logs, source, or reports.
- Use Supabase MCP for live database inspection or changes; do not use the Supabase CLI to change the remote project.
- Do not commit, push, deploy, or change production schema without explicit authorization.

## Review Focus

- An action made in one authenticated context appears in the intended recipient's open context without a manual refresh.
- Students cannot create, assign, or move work outside their own project authority, and instructors remain observers of project tasks.
- Reloading, reconnecting, and switching tabs preserve notification and task state without duplicate or stale UI.
- Every tested desktop flow remains usable at 390px touch viewport, including navigation, forms, dialogs, task boards, and data tables.
- PWA install, offline indication, cache update, dark mode, keyboard focus, and direct-route recovery remain functional.

### Task 1: Establish the feature inventory and baseline

**Files:**
- Verify: `src/App.tsx`, `src/pages/`, `src/features/`, `src/hooks/`, `src/components/`, `supabase/tests/`, `scripts/`

- [ ] Run the Vitest suite and database authority suites; record any baseline failure with its complete output.
- [ ] Map routes and feature ownership with Serena symbols, existing tests, and role navigation.
- [ ] Start the local PWA and authenticate isolated Student, Instructor, Administrator, and Student-mobile browser contexts.
- [ ] Inspect browser console errors, failed network requests, and Supabase advisories before mutating data.

### Task 2: Verify Student and mobile experiences

**Files:**
- Verify: `src/pages/Dashboard.tsx`, `src/pages/Tasks.tsx`, `src/pages/Projects.tsx`, `src/pages/Courses.tsx`, `src/pages/Calendar.tsx`, `src/pages/PriorityMatrix.tsx`, `src/pages/Notifications.tsx`, `src/pages/Preferences.tsx`, `src/features/projects/`, `src/features/tasks/`

- [ ] Exercise student navigation, dashboard deep links, personal-task create/edit/delete, task filters, status movement, course workspace, project workspace, comments, announcements, calendar, progress, resources, notifications, profile, preferences, and sign-out.
- [ ] Verify forbidden controls are absent or rejected for non-leaders, instructor-owned assignments, and other members' project work.
- [ ] Repeat route navigation, forms, dialogs, card interactions, and task board behavior in 390px touch layout and dark mode.
- [ ] Capture screenshots and console/network evidence for significant state transitions.

### Task 3: Verify Instructor and Administrator experiences

**Files:**
- Verify: `src/pages/InstructorDashboard.tsx`, `src/features/courses/`, `src/pages/admin/`, `src/pages/AdminDashboard.tsx`, `src/features/academic-calendar/`

- [ ] Exercise instructor dashboard tabs, course workspace, enrollment/roster flows, course task creation and review, course/project announcements, project oversight/comments, calendar and schedule management, reporting/export controls, personal tasks, notifications, profile, and sign-out.
- [ ] Verify instructors cannot become project members, leaders, project-task assignees, or project-task mutators.
- [ ] Exercise administrator calendar, schedules, announcements, course and project oversight, users, audit log, lifecycle controls, notifications, profile, and sign-out.
- [ ] Verify Student, Instructor, and Administrator layouts and navigation expose only the routes and controls their roles permit.

### Task 4: Verify realtime, PWA, and resilience behavior

**Files:**
- Verify: `src/hooks/useRealtimeRefresh.ts`, `src/hooks/useNotifications.ts`, `src/hooks/useTasks.ts`, `src/components/UpdateToast.tsx`, `src/components/OfflineIndicator.tsx`, `src/components/InstallPrompt.tsx`, `vite.config.*`, `scripts/verify-pwa.py`

- [ ] Use controlled temporary course/project records to verify course and project announcements, task assignment, project task movement/activity, comments, group-leader workflow, enrollment, notifications, read state, and refresh/reconnect delivery across isolated clients.
- [ ] Test tab background/foreground recovery, network offline/online transitions, reload, direct deep links, and stale-service-worker update handling.
- [ ] Run desktop and mobile Lighthouse audits and inspect console/network logs for runtime failures.
- [ ] Remove only the temporary QA records after confirming the recipient state and cleanup state.

### Task 5: Repair confirmed defects and complete validation

**Files:**
- Modify only source, tests, migrations, or configuration identified by root-cause investigation.

- [ ] For each confirmed defect, add a focused failing regression test, verify it fails for the observed reason, implement the smallest fix, and re-run the affected browser flow.
- [ ] Re-run `npm test`, `npm run test:db`, and the full `npm run gate` after application changes.
- [ ] Run `codex review --uncommitted` after the complete local gate, address actionable findings, and repeat affected validation.
- [ ] Record test coverage, defects fixed, findings left outside the requested behavior scope, and the cleanup outcome.
