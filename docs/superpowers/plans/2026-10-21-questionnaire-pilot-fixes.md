# Questionnaire Pilot Corrections Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task when implementation is authorized. Steps use checkbox syntax for tracking. The user approved local implementation on 2026-10-21. Publication and deployment remain outside scope.

**Goal:** Correct the defects demonstrated by the three-role pilot and prepare a questionnaire rehearsal that measures actual role workflows.

**Architecture:** Reuse the existing account-scoped offline resource store for the administrator's recent-event list. Keep synchronization changes evidence-led, correct accessible names/landmarks in their owning components, and treat questionnaire preparation and environment-only acceptance checks separately from product features.

**Tech Stack:** React, TypeScript, Vite, Supabase, IndexedDB, Vitest/Testing Library, Playwright MCP, Lighthouse MCP, and Word DOCX questionnaires.

**Spec:** [DevSched specification](../../../SPEC.md) and [pilot evaluation evidence](../../qa/2026-10-21-questionnaire-pilot-evaluation.md). Existing [PWA evaluation plan](2026-10-20-pwa-evaluation-improvements.md) remains relevant; do not redo already verified implementation without a current failing case.

## Global Constraints

- User approval authorizes the local source fixes and questionnaire revisions below. No schema changes, publication or deployment are authorized.
- Preserve unrelated working-tree changes. When executing, use an isolated worktree and small task-owned commits after relevant checks.
- Cached authorized data remains available offline. Fresh authentication and server data require connectivity.
- Personal tasks, project tasks, and project comments may save locally and synchronize on reconnect within their permissions.
- Pending, conflicted, rejected, retry, and discard states distinguish local persistence from confirmed server persistence.
- Announcements and institutional/course event publication remain online-only.
- Account changes cannot display another account's cached workload or mutations.
- Do not send production broadcasts/reset emails or modify real academic records for test fixtures. Keep demo fixture cleanup scoped by recorded IDs.
- Preserve nine rated questionnaire parts with five statements each, the reference layout, proper checkbox glyphs, plain role-specific wording, and no N/A scale option. Unassessed responses stay blank.
- AI pilot answers are not thesis participant data or an ISO certification.

## Review Focus

1. First visit offline with no saved event list must say unavailable, not zero events; pin in Task 1.
2. A refresh error or account switch must not turn saved data into a healthy empty list or reveal another account's list; pin in Task 1.
3. A slow write that succeeds after a warning must not be retried concurrently and duplicated; pin in Task 2.
4. Duplicate display names and missing names must still produce useful reset-button labels without exposing template syntax; pin in Task 3.
5. A missed installation/update/clipboard exercise must remain unassessed rather than become a neutral or positive response; pin in Task 5's rehearsal audit.

## Priority and dependencies

| Order | Scope | Evidence | Exit |
| --- | --- | --- | --- |
| 0 | Identify deployed baseline and prepare safe acceptance environment | Local gate does not identify production frontend; several live writes were intentionally skipped | Exact build recorded; demo-only backend/inbox or checks explicitly blocked |
| 1 | Truthful admin recent events | F1 confirmed, repeatable | Offline/error/loading/success states distinguish saved, unavailable and confirmed empty |
| 2 | Diagnose sync delay and improve waiting feedback | F2 observed, root cause unproved | Delayed requests retain local work and clear status; no duplicate retries |
| 3 | Accessible reset actions and main landmark | F3/F4 confirmed | Useful per-row names; exactly one page main landmark |
| 4 | Accurate offline banner | F5 confirmed wording mismatch | Banner reflects supported work without promising offline admin publishing |
| 5 | Correct instrument and finish missing role exercises | F6 mismatch and coverage gaps | Five valid items per part, reproducible activities, explicit unassessed cases |
| 6 | Measure public performance and run final acceptance | F7 single-run variability | Repeated measurements, all applicable gates, review and fixture cleanup |

### Task 0 Establish the execution baseline and safe fixture environment

**Files:** Read `README.md`, `SPEC.md`, `TASKS.md`, the pilot report, and existing deployment evidence. Update the follow-up QA report only with verified facts.

**Interfaces:** Produces the exact local/deployed revision mapping, the demo fixture IDs and a list of permitted test audiences. Does not change authentication settings, production recipients or schema.

- [ ] Record the execution worktree revision and map the deployed asset/build identifier to a commit using existing deployment evidence. Do not infer deployment from a local build.
- [x] Compare each planned defect against the current baseline. Remove a task only after its original reproduction passes on that baseline and the evidence is recorded.
- [ ] Prepare a backend containing only disposable demo users for actual CSV imports, campus events and broadcast delivery. Use a captured inbox or explicitly designated disposable recipient for reset/recovery tests. If unavailable, retain these checks as blocked; do not redirect them at real users.
- [x] Establish the exact fixture names and cleanup query before creating records. Check role membership and recipient isolation before the first publication action.

### Task 1 Preserve truthful recent-event state for administrators

**Files:**

- Create `src/hooks/useAdminRecentEvents.ts` and `src/hooks/useAdminRecentEvents.test.tsx`.
- Modify `src/pages/AdminDashboard.tsx` and `src/pages/admin/ScheduleTab.tsx`.
- Extend `src/pages/admin/ScheduleTab.test.tsx`.
- Reuse `src/hooks/useOfflineResource.ts` and the existing account-scoped `offlineStore`; do not invent a second cache.

**Interfaces:**

- Export `RecentInstitutionalEvent` with the existing `LiveEvent` fields: `id`, `title`, `event_date`, and nullable `created_at`.
- Export `useAdminRecentEvents(accountId?: string)` returning `events: RecentInstitutionalEvent[] | undefined`, `status: 'loading' | 'fresh' | 'saved' | 'unavailable'`, `error: Error | null`, and `refresh(): Promise<RecentInstitutionalEvent[] | undefined>`.
- Consume `useOfflineResource<RecentInstitutionalEvent[]>({ accountId, resourceKey: 'admin-recent-institutional-events-v1', load, canLoadFresh })`. Keep the existing ordering by `created_at` descending and limit 20.
- `load` returns the rows on success and throws a returned Supabase error. Do not return an empty array on failure. `canLoadFresh` follows actual connectivity.
- Pass status/error/retry into `ScheduleTab`. The sidebar uses the same events and status rather than an independent count.

- [x] Write hook/component regressions that reproduce the current false-empty result: cached seven rows plus offline remount retains seven saved rows; no cache plus offline shows unavailable; first network load shows loading; a successful empty response alone establishes a fresh empty result.
- [x] Add refresh-failure and account-switch assertions: retain the previous account's data only while that account remains active; an account with no cache must not inherit it. Include successful empty data cached offline with a saved qualifier.
- [x] Run `npx vitest run src/hooks/useAdminRecentEvents.test.tsx src/pages/admin/ScheduleTab.test.tsx` and confirm the new cases fail for the existing behavior.
- [x] Implement the hook and view-state handling. Use plain loading/saved/unavailable/retry messages; never show "No institutional events yet" for a failed/unavailable fetch. Keep imports disabled offline. Show a saved count or unavailable count label as appropriate.
- [ ] Rerun the focused tests. In Playwright, load the admin schedule online, go offline, fully reload, then reconnect and refresh. Verify the original false-empty reproduction is gone and an online empty fixture still displays an honest empty state.
- [x] Commit only the hook, integration and relevant tests after these checks pass.

### Task 2 Diagnose slow synchronization and explain long waits

**Files:** Inspect `src/hooks/useOfflineSync.ts`, `src/features/tasks/offlineTaskCommands.ts`, `src/features/projects/offlineProjectCommands.ts`, and `src/lib/offline/offlineStore.ts`. Modify only the demonstrated failure seam. Extend `src/hooks/useOfflineSync.test.tsx` and the relevant existing command/store test. Modify `src/components/OfflineSyncPanel.tsx`; create `src/components/OfflineSyncPanel.test.tsx` for waiting-state behavior if needed.

**Interfaces:** Preserve account-scoped queue order, revision predicates, mutation IDs, leases and `SyncResult`. Do not change database contracts or replay an in-flight create just because a presentation timer expires.

- [ ] Build a browser timing probe for the exact create-to-server-visibility flow. Record enqueue time, request start/end, queue ownership and remote visibility without storing credentials or task content. Repeat the original personal-then-project sequence and a two-tab sequence at least 20 times in an isolated demo environment.
- [x] Distinguish three falsifiable possibilities before changing code: slow transport will have a long outstanding request; queue/lease waiting will delay request start; UI state failure will disagree with server/queue state after the request ends. The pilot alone did not choose among them.
- [x] Add deterministic deferred-request tests at the demonstrated seam. Before server confirmation, the mutation stays visible and durable. After resolution, it syncs once. If a new mutation arrives during sync, it gets the required follow-up pass. A lost/expired lease and account switch must retain correct ownership.
- [x] Make the long-wait message explicit after 10 seconds of an active sync: "Still waiting for the server. Your change is saved on this device." Preserve local data and distinguish this from an error or confirmed server save. Use existing enqueue/request information where available; any new timer must reset when the operation/account changes.
- [x] Test at 9,999 ms and 10,000 ms with fake timers, then resolve and reject the deferred operation. Pending work remains visible after a failure. Manual retry must not issue a second create while the original request remains in flight. Do not weaken stale-write/conflict checks.
- [x] Run `npx vitest run src/hooks/useOfflineSync.test.tsx src/features/tasks/offlineTaskCommands.test.ts src/features/projects/offlineProjectCommands.test.ts src/lib/offline/offlineStore.test.ts src/components/OfflineSyncPanel.test.tsx`. Add the panel path only once the test file exists.
- [x] Fix a queue/transport defect only if the probe supplies a repeatable failing case. If it does not reproduce, ship only the independently verified feedback correction and document the unresolved latency observation. Report timings and retained limits, then commit the bounded change.

### Task 3 Correct authenticated accessibility semantics

**Files:** Modify `src/pages/admin/UsersTab.tsx` and `src/features/projects/ProjectWorkspaceScreen.tsx`. Create `src/pages/admin/UsersTab.test.tsx`; extend `src/features/projects/ProjectWorkspaceScreen.test.tsx` and the shell integration test as needed.

**Interfaces:** No data or permission change. The shell retains the sole `main#main-content` skip target. The project board's inner column becomes a neutral container with its existing headings, layout classes and accessible controls.

- [x] Add a user-directory regression with two distinct users, duplicate display names, and an unnamed user. Assert reset labels identify their intended recipient; include email when needed to distinguish duplicate names. Assert literal `${` text is absent. Assert rendering/searching does not send an email.
- [x] Add a project-under-shell rendering assertion that `getAllByRole('main')` has length one and that the existing skip link still points to it. Preserve the student/instructor capability tests.
- [x] Run the new tests and observe failures before editing.
- [x] Interpolate the actual resolved name/email into reset labels. Replace the inner project `main` with a `div` while keeping the column classes and all heading/board behavior.
- [x] Run `npx vitest run src/pages/admin/UsersTab.test.tsx src/features/projects/ProjectWorkspaceScreen.test.tsx src/features/app-shell/AppShell.test.tsx`. Verify the live accessibility tree in the intended build without activating reset-email buttons.
- [x] Commit the two focused accessibility corrections and their tests.

### Task 4 Make the global offline explanation accurate

**Files:** Modify `src/components/OfflineIndicator.tsx`. Create `src/components/OfflineIndicator.test.tsx` or extend its nearest existing integration test. Preserve page-specific offline restrictions.

**Interfaces:** Keep its existing connectivity API. Use global text "Offline - supported changes save on this device". Personal/project pages retain their specific instructions; administrative publishing/import buttons stay disabled offline.

- [x] Test the banner in offline/online states and check that it does not claim that all actions are saved or mention only personal tasks.
- [x] Update the text without adding a new prompt or permission request.
- [x] Run the focused test and `npx vitest run src/pages/admin/ScheduleTab.test.tsx src/features/projects/ProjectWorkspaceScreen.test.tsx` to retain online-only admin/publication restrictions.
- [ ] Inspect light/dark mobile placement with the sync panel and navigation visible, then commit.

### Task 5 Align every questionnaire item with a testable role activity

**Files:** The three existing thesis evaluation questionnaires outside this repository and a role-specific rehearsal sheet beside them. Use the documents skill and rendered Word QA. The original AI pilot answers remain historical evidence and must not be rewritten to pretend the corrections were already tested.

**Interfaces:** Each questionnaire keeps 45 statements: nine rated parts, five statements each. Maintainability remains a limited user update-experience section, supported separately by the researcher technical checklist.

- [x] Replace Student item 5's unsupported course-file upload timing with an actual personal-work operation, such as "Changes to a task's priority appeared without a long wait." Replace Instructor item 5 with a supported material-link operation, such as "The material links I added appeared in the course without a long wait." Test those actions before finalizing wording.
- [x] Use actual linked downloadable demo materials for Student/Instructor item 27 if retaining file-opening wording. Otherwise rewrite it to the supported course-material-link activity. Replace Instructor item 28 with "I could share a resource from another website by adding its link to the course." Keep student private Resources upload distinct from course submission.
- [x] Prepare an ordinary clipboard-paste exercise using a short text from another application. Do not count programmatic input fill as an OS clipboard test.
- [x] Prepare actual install/open/remove, cross-device sign-in and old-to-new update procedures on supported devices. If an operation is unavailable, leave its item blank and record why. Do not add artificial updates or clear pending work to manufacture a passing result.
- [ ] In the isolated backend from Task 0, exercise campus CSV import, event create/edit/delete, selected-audience announcement delivery, and an allowed disposable account action. Verify intended recipients, exclusion of other roles, duplicate prevention and cleanup. A downloaded CSV template is not evidence of import success.
- [x] Review every item against the actual role surface, maintain five distinct statements per part, render all three forms, inspect every page and validate numbering/rating columns. Preserve blank originals/backups and keep AI pilot data outside participant results.
- [x] Record per-item coverage, valid-response counts and remaining limitations. Do not calculate a human-study mean from these AI answers.

### Task 6 Measure performance and complete final acceptance

**Files:** Update the follow-up QA evidence and this plan's checkboxes. Inspect actual Lighthouse findings before choosing any performance source file to change; the single-run scores do not identify a code cause.

**Interfaces:** Consumes completed task evidence. Produces a readiness report separating local checks, deployed verification, device tests, blocked operations and cleanup.

- [ ] Repeat Lighthouse MCP `/auth` audits three cold runs per mobile/desktop mode using the same revision and settings. Report medians plus individual scores, LCP/TBT and audit limitations. Collect failed-audit details before proposing a specific optimization. Leave private workspaces private rather than changing indexability to raise SEO.
- [ ] Repeat the complete three-role rehearsal, including the previously failing admin offline reload, sync wait feedback, accessible labels/landmark, true file/link exercises, signed-out guards, responsive views and any now-available device/update tests.
- [x] Run `npm run gate` for implementation changes and the repository-required checks for any configuration/skill/install changes. Retain the existing design-token warnings as warnings unless a task-owned change makes them actionable.
- [x] Run the required `codex review --uncommitted` after the complete local gate for non-trivial implementation changes, verify findings, fix actionable task defects, rerun affected checks and repeat until clear. An unavailable required review remains a readiness blocker.
- [x] Verify test fixture cleanup by recorded IDs and inspect the final diff for unrelated changes. Commit final evidence only after results are known.
- [x] Stop before push, pull request, merge, production migration or deployment unless separately authorized. Once publication is authorized, verify the exact deployed revision and rerun the affected production cases.

## Completion and rollback

The pilot is ready to repeat when confirmed defects pass their original reproductions, each rated item has an observed activity, and missing device/email/broadcast evidence remains explicitly blocked rather than passed. Task 2 may finish with a bounded feedback improvement and an unresolved latency investigation if the actual slow path cannot be reproduced; say so explicitly.

Each source task is a separate local commit. Roll back a problematic implementation by reverting that task's commit; do not purge account caches or unsynchronized mutations as a recovery shortcut. Questionnaire edits retain backups. Test records are removed by verified fixture IDs. No schema migration is currently justified by the pilot findings.

## Execution status on 2026 10 21

Tasks 1, 3 and the bounded Task 2/4 source corrections are implemented and locally validated. Questionnaire wording corrections and the role rehearsal guide are complete. Open checkboxes represent actual remaining acceptance, not implicit passes. Details and all 135 item mappings are in [the follow-up evidence](../../qa/2026-10-21-questionnaire-pilot-fixes-followup.md).

The full final gate passed 77 files / 443 tests and six database suites. The required uncommitted Codex review passed; its separate branch-range invocation remains unavailable with OS error 267. A fresh whole-branch reviewer found one storage-retention gap, now reproduced and fixed in fdc9458.

A newly observed rapid personal-task create/edit revision conflict remains open. The follow-up report records the exact symptom and a deterministic regression/fix plan. The original intermittent sync delay remains undiagnosed. No demo-isolated backend/inbox is available for broadcasts, imports and account-email exercises. Native installation, physical devices, OS clipboard and the complete final-build role rehearsal remain unassessed. Six Lighthouse summaries were collected, but strict cold-cache control, failed-audit detail and final-build repetition are unavailable or pending.

All task fixtures were removed with zero remaining recorded IDs. Changes remain local in the isolated worktree. No publication or integration has been performed.
