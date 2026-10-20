# PWA Evaluation Improvements Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Track acceptance evidence before checking off a task. The user authorized implementation after approving this plan.

**Goal:** Make DevSched's summaries accurate online and offline, put useful work first on mobile, complete keyboard access, and restore project-specific planning documents.

**Architecture:** Reuse the existing role and task-scope models, offline task resource, shared academic calendar, realtime refresh hook, app shell, and status-surface stack. Keep personal workload separate from instructor course oversight. Prefer focused query, label, and layout changes over a new dashboard framework.

**Tech Stack:** React 19, TypeScript, React Router, Supabase, IndexedDB, Sass, Vitest, Testing Library, Playwright MCP.

**Spec:** Role and offline requirements in `README.md`; `docs/superpowers/specs/2026-10-01-pwa-experience-design.md`; the acceptance requirements below. Reconcile overlapping calendar work with `docs/superpowers/plans/2026-10-16-calendar-usability.md`. The current root SPEC, ROADMAP, and TASKS describe Titus AI and cannot serve as DevSched product requirements until Task 7 is complete.

## Status and baseline

- Status: Implementation, local gate, and required review completed on fix/pwa-evaluation-improvements. Evidence and remaining acceptance-test limits are in docs/qa/2026-10-20-pwa-evaluation-followup.md. Composite unchecked items are not claimed complete. Publication is not authorized.
- Evaluation date: 2026-10-20, production site `https://devsched.dcsbisu.com` and current local checkout.
- Local baseline: 63 test files, 373 tests passed; build passed; PWA verification passed. Lint completed with zero errors and two warnings in `CalendarDragTargets.tsx`.
- Production observations: Progress reports seven institutional events this month while Calendar reports one; the instructor dashboard reports four students while its directory lists two unique students; offline Task Board says zero tasks in its header but renders three cached cards.
- Admin observations: Notification Queue counts unread notifications, and completed projects retain historical Next due dates.
- Visual observations: At 390 px, task tools consume most of the first viewport, with a notification prompt obscuring the board. No page-wide horizontal overflow was observed in the sampled 390/768/1024/1440 px layouts.
- Existing unrelated changes: `.serena/project.yml` and `docs/EISENHOWER_SORTING.md`. Preserve them.

## Global constraints

- Maintain Student, Instructor, and Administrator permissions. Instructors cannot become student project task assignees or group leaders.
- Personal tasks remain separate from course assignments and student project work.
- Keep offline queues account-scoped; announcements remain online-only and must never be queued.
- Keep the global drawer and non-drawer page sidebars. Desktop hover behavior remains; mobile page tools may collapse within the page.
- Keep the existing visual identity, dark/light themes, safe-area spacing, and reduced-motion behavior.
- Do not modify production academic records or use real student accounts as test fixtures. Use identifiable demo fixtures and clean up only records created for the test.
- Keep personal thesis paths and other local references in the existing ignored local-reference mechanism.
- This plan does not authorize pushing, publishing a PR, merging, deploying, or applying production migrations.

## Review focus

- One student enrolled in several sections counts once as a person, while enrollment seats remain separately identifiable. Task 1 tests both.
- Midnight, month/year boundaries, and date-only database fields use the same intended date range. Task 1 tests boundary entries.
- Offline reload, pending edits, reconnect, logout, and account switching cannot produce conflicting or leaked task counts. Task 2 tests these transitions.
- A failed query must display unavailable/stale state rather than a convincing zero or healthy system status. Tasks 1 and 3 test returned Supabase errors.
- Keyboard, mobile zoom, long text, overlays, and reduced motion must keep controls reachable. Tasks 4 and 5 verify these conditions.

## Task 1: Correct dashboard metric definitions and queries

**Files:** Modify `src/pages/Progress.tsx`, `src/pages/InstructorDashboard.tsx`, `src/pages/instructor/DashboardTab.tsx`, and `src/pages/admin/UsersTab.tsx`. Add `src/pages/Progress.test.tsx` and `src/pages/InstructorDashboard.test.tsx`; extend nearby tests where applicable.

**Metric contract:**

- Total Students means distinct student IDs enrolled in the instructor's handled sections. Enrollment seats can be shown separately as Enrollments.
- Active Tasks means unfinished course assignments and project tasks in handled course sections; exclude personal tasks and completed/cancelled work. Count a task once. Preserve permissions and source scope when collecting the records.
- Institutional events this month means campus institutional events within the current calendar month, using the same date semantics as Calendar. Do not silently include course-class events under an institutional label.
- The admin Users tile counts registered student profiles and must say Registered, not Enrolled. Active Students remains distinct enrolled students.
- Query errors yield an explicit unavailable state and retry; preserve the last successful value during refresh.

- [ ] Add failing tests: two students in two sections produce two students/four enrollments; completed, cancelled, personal, and unrelated course tasks are excluded from Active Tasks; duplicate joins do not inflate counts.
- [ ] Add month-boundary tests: entries on the first day are included, entries on the next month's first day are excluded, and December/January works with date-only values. Test query errors separately from genuine zero results.
- [x] Implement the metric contract using existing role/section models. Refresh affected metrics through `useRealtimeRefresh` for enrollments, handled sections, tasks, and institutional events; reset state on account changes.
- [ ] Run targeted component tests. In the controlled fixture, Calendar and Progress agree on institutional month totals, and the instructor directory agrees with Total Students.

**Exit:** Each displayed number has a defined population, time range, and error state. Realtime invalidation updates the displayed result without leaving the page.

## Task 2: Keep task totals consistent online and offline

**Files:** Modify `src/features/app-shell/AppShell.tsx`; consume the existing global, role-scoped `useTasks()` resource from `src/hooks/useTasks.ts`. Extend `src/hooks/useTasks.test.tsx` and add `src/features/app-shell/AppShell.test.tsx`.

**Interface:** The shell consumes `{ tasks, loading, error }` from `useTasks()` and derives its total from the same visible task collection as the unfiltered Task Board. Search/context filters affect the board's Visible Tasks count, not the global workload total. Preserve existing resource keys and pending-mutation merging.

- [ ] Add failing tests for a fresh offline mount with three cached tasks: header and navigation badge both show three, matching the board. An unavailable first load must not be labeled as a confirmed zero.
- [ ] Add tests for queued personal/project task creates and deletes, discard, successful synchronization, and account switching. Include a legitimate empty workload.
- [x] Remove the independent shell task SELECT and derive the count from the existing offline-aware task resource. Reuse its updates rather than adding a second count cache or auth observer.
- [ ] Run affected task and shell tests. With Playwright MCP, visit Task Board online, reload offline, reconnect, and verify header, badge, and cards stay consistent.

**Exit:** The observed zero-header/three-card mismatch is resolved, including after a full offline reload.

## Task 3: Make admin status and project deadlines truthful

**Files:** Modify `src/pages/admin/OverviewTab.tsx` and `src/pages/admin/ProjectsOversightTab.tsx`; add corresponding `.test.tsx` files.

**Decisions:** Rename Notification Queue to Unread Notifications and replace pending with unread. Do not imply delivery monitoring without delivery-job evidence. Next due considers only unfinished task deadlines; a project with all tasks completed displays Completed. Cancelled tasks do not create a future action. An unfinished project with no open task deadline may use its project deadline, otherwise No deadline.

- [ ] Add failing tests for unread count wording, failed count queries, mixed completed/open tasks, all-completed tasks, cancelled tasks, and absent dates.
- [x] Implement labels and deadline selection. Check Supabase response errors and show unavailable status when appropriate. Refresh affected summaries through the existing realtime pattern.
- [ ] Run targeted tests and verify completed/open project examples plus the admin overview in the browser.

**Exit:** Unread messages cannot be mistaken for undelivered jobs; completed work cannot appear as the next outstanding deadline.

## Task 4: Put task content first on mobile

**Files:** Modify `src/pages/Tasks.tsx`, `src/pages/AdminDashboard.tsx`, `src/components/PageSidebar.tsx`, `src/components/NotificationPermissionPrompt.tsx`, `src/components/StatusSurfaceStack.tsx`, and the affected rules in `src/index.scss`. Extend `src/pages/Tasks.test.tsx` and `src/components/StatusSurfaceStack.test.tsx`; add focused prompt tests.

**Layout decisions:** Below the existing desktop sidebar breakpoint, show a compact toolbar with Search, Filters, Add Task, and the visible count. Filters expand inline inside the page, with `aria-expanded` and `aria-controls`; expansion does not open another drawer. Retain the complete page sidebar on desktop. Apply the same compact-page-tools pattern to the admin workspace's redundant introductory tools block.

**Permission decision:** Replace the floating push-permission card on narrow screens with a compact invitation in the Notifications page/Preferences flow. Retain an explicit Enable action, supported/denied/granted states, and dismissal persistence. No native permission request occurs automatically. Urgent offline/conflict notices retain priority and remain visible.

- [ ] Add behavioral tests for opening/closing filters, preserving search/context state, creating a task from the compact toolbar, notification enable/dismiss states, and urgent status visibility.
- [x] Implement the mobile layout and notification invitation using existing components and motion tokens. Preserve the current desktop layout and account preferences.
- [ ] Visually check 390x844 and 360x800: task status/card content is visible in the initial viewport when filters are collapsed; the empty state is visible when there are no tasks. Check 768/1024/1440 px, long titles, light/dark, 200% zoom, reduced motion, and multiple simultaneous status surfaces.

**Exit:** Users reach work without scrolling through a large tools card, and permission invitations do not cover task cards or navigation.

## Task 5: Complete keyboard navigation

**Files:** Modify `src/features/academic-calendar/CalendarDragTargets.tsx`, `src/features/academic-calendar/AcademicCalendar.tsx`, `src/features/app-shell/AppShell.tsx`, `src/features/auth/AuthScreen.tsx`, and affected styles/tests. Extend `src/features/academic-calendar/AcademicCalendar.test.tsx` and `src/features/app-shell/navigationAccessibility.test.ts`.

- [ ] Reconcile Task 5 of the existing calendar usability plan with the current checkout and deployed frontend. Record which behavior already exists; implement only the remaining gap.
- [ ] Add failing interaction tests for calendar keyboard entry, arrow-key date movement, Enter/Space selection, full-date/event-count labels, and focus restoration after details close. Preserve nested event controls and drag behavior; do not wrap interactive event chips inside another button.
- [x] Complete the calendar's existing grid navigation pattern. Ensure every clickable day action has an equivalent keyboard path, visible focus, and a usable accessible name.
- [x] Add a focus-visible Skip to main content link to authenticated and public auth layouts, targeting a unique, programmatically focusable main region. Verify it works with the desktop rail and mobile drawer closed/open.
- [ ] Run targeted tests and lint. Verify keyboard-only operation, touch selection, reduced motion, and a browser accessibility snapshot for all three roles.

**Exit:** The two CalendarDragTargets lint warnings are resolved through accessible behavior, and repeated navigation can be bypassed with the keyboard.

## Task 6: Verify complete role workflows and recovery

**Files:** Record results in `docs/qa/2026-10-20-pwa-evaluation-followup.md` during implementation; add focused regression tests only for defects demonstrated by the workflow checks.

- [ ] Prepare a disposable course/project with one demo instructor and two demo students, including a student in two sections. Use the existing demo admin for official enrollment. Record fixture IDs for reliable cleanup.
- [ ] Verify assignment publication, student submission, instructor grading/feedback, project assignment/status changes, project comments, and an admin announcement targeted to students. Run audience-wide broadcasts only in an isolated test environment containing demo users, or through an existing verified demo-recipient allowlist; otherwise mark that check blocked. Use separate browser contexts to observe delivery without manual refresh, correct recipients, and duplicate prevention. Keep announcements online-only.
- [ ] Verify personal task, project task, and project comment offline saves; reload before reconnect; reconnect and observe one server result. Test a conflict with a second online session and ensure retry/discard controls preserve the user's choice.
- [ ] Check 390/768/1024/1440 px across roles, desktop/mobile navigation, light/dark, keyboard access, empty/error/loading states, and cached offline reload. Confirm tour retriggering from Help remains available.
- [x] Remove only fixture-owned records, then verify cleanup. If database access prevents cleanup or a live delivery check, report that exact blocker and keep the related acceptance item unchecked.

**Exit:** Evidence identifies tested account roles, action, expected/actual result, viewport, online/offline state, and cleanup result. Automated tests do not substitute for cross-account delivery evidence.

## Task 7: Restore DevSched planning documents

**Files:** Update `SPEC.md`, `ROADMAP.md`, and `TASKS.md`; review `AGENTS.md` only to identify any remaining Titus-specific instructions requiring a separate correction. Reference `README.md`, Serena `core`/`architecture/system-map`/`domain/task-authority`, and the existing DevSched design plans.

- [x] Replace copied Titus product requirements with verified DevSched roles, boundaries, offline capabilities, and acceptance requirements. Separate intended behavior from behavior demonstrated by tests.
- [x] Build a roadmap of DevSched outcomes and a task list showing completed evidence, current corrective work, deployment state, and unresolved validation. Reconcile the older calendar plan's unchecked tasks with implementation/migration evidence rather than assuming they are unfinished.
- [x] Preserve useful Titus agent configuration guidance in its appropriate tooling documentation. Keep all computer-specific document paths in ignored local references.
- [x] Check Markdown links and terminology; inspect the diff for credentials, personal paths, unsupported completion claims, and unrelated changes.

**Exit:** The root product documents describe DevSched, and their completion states match verified evidence.

## Validation and delivery

- During implementation, run each task's targeted Vitest tests before moving to the next task; use small coherent change batches.
- Final local gate: `npm run gate`, including database, design, PWA, and contrast checks. Use the documented Windows Python/runtime setup where required. Investigate genuine failures without weakening checks.
- Run `codex review --uncommitted` after the local gate, as required by repository instructions. Resolve actionable findings and repeat only the affected checks; report an unavailable review as a readiness blocker.
- Confirm browser observations against the actual build being evaluated. Local success does not establish that the same frontend is deployed.
- No production schema change is currently expected for Tasks 1-5. If existing access rules cannot supply a metric, document the smallest necessary query/RPC change and its database tests before changing production.
- Publish or deploy only when separately authorized. After publication, repeat the specific production regressions: month counts, distinct students, open-task count, offline header consistency, admin labels/deadlines, mobile first viewport, and keyboard date selection.
- Rollback: keep each task independently revertible; layout changes must not alter IndexedDB formats or delete pending mutations. Any fixture or schema work needs its own cleanup/rollback evidence.

## Suggested execution order

1. Tasks 1-3: accurate metrics, offline consistency, and admin clarity.
2. Tasks 4-5: mobile usability and keyboard accessibility, reconciling existing calendar work.
3. Tasks 6-7: complete workflow evidence and accurate project documentation.

Implementation was authorized after plan approval. Publication still requires separate authorization.
