# Forest + Cream Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans for the user's preserved Native execution preference. Implement task-by-task with one fresh whole-branch review at the end. Steps use checkbox syntax for tracking.

**Goal:** Replace DevSched's maroon/Bootstrap presentation with the approved Forest + Cream shadcn/ui experience across Student, Instructor and Admin, without losing working features.

**Architecture:** Keep domain hooks, services, routes and server permissions. Introduce isolated, locally owned shadcn components, migrate shared controls and complete workflows, then remove unused legacy styling/packages. Every phase leaves a working checkout; no production activation is part of this plan's approval.

**Tech Stack:** Existing React 19/TypeScript/Vite 8/Supabase/PWA stack; shadcn CLI 4.23.0 with Radix foundation, Tailwind CSS and Vite plugin 4.3.3, self-hosted Inter 5.3.0. These registry versions were checked on 2026-10-28; record exact installed/generated dependencies in the lockfile. If a compatibility failure appears, resolve it before expanding the migration and document the selected version.

**Spec:** `docs/superpowers/specs/2026-10-28-forest-cream-redesign.md` (user approved).

## Global constraints

- Forest primary `#166534`, cream canvas `#FAF9F5`, white cards, blue links `#2563EB`; dark canvas `#111B15`, cards `#19251D`, primary `#86EFAC`, links `#93C5FD`. Use all paired tokens in the spec and verify rendered contrast.
- Approximately 14 px card radii and 8 px control radii; readable metadata, visible focus, safe areas, reduced motion and touch targets of about 44 px.
- Retain the calendar plus four connected task nodes, manifest identity/start URL, account/device guidance frequency and auth flip card.
- Keep the global drawer and non-drawer page navigation; preserve URL state, mounted drafts, post-create reveal, error/retry states and real dashboard populations.
- No new features, role switcher, fabricated counts/sync status, backend redesign, permission change or new offline queues.
- Keep Bootstrap and existing functional packages until migrated consumers work. Retain useful Lucide/Sonner/motion/table/drag packages; uninstall only proven-unused dependencies.
- Use isolated local Supabase/Docker and fictional users for writes; no real email recipients. No push, PR, merge, hosted operation or deployment without publication authorization.
- New files below are planned deliverables, not claims that those APIs/files already exist. Preserve unrelated working-tree changes.

## Review focus

1. A modal trigger disappears after deletion: restore focus to its supplied fallback; never leave keyboard focus behind an overlay (Task 2).
2. A task draft is open while realtime updates or workspace navigation occur: keep its values, identity and stale-save protection (Tasks 7, 9, 10).
3. Account changes while offline work is pending: prevent old-account cards, chat bodies and sync actions from appearing under the new account (Tasks 6, 12).
4. Long filenames/translated or enlarged text and the mobile keyboard reduce width: preserve actions without page-wide horizontal scrolling or prompt overlap (Tasks 8-12).
5. Existing installed clients update from the previous assets: retain install identity, controlled update/recovery, offline launch and distinguish icon-cache limitations (Tasks 3, 12).

## Working method and common gates

At execution, reuse a suitable isolated worktree or create one with the worktree
skill. Start from this branch including the approved spec and plan. Keep a local
task ledger with commits, checks, findings and coverage limitations.

Before changing a shared component, use Serena overview/symbol/reference tools to
enumerate its callers. Make a route/control inventory in
`docs/qa/2026-10-28-redesign-inventory.md`: source, role, desktop/mobile behavior,
state variants, dependencies and owning task. A listed folder's tracked consumers
are in scope; do not silently omit a tab, modal, editor or loading state because
the dashboard preview did not depict it.

For behavior changes: add a focused failing regression, observe the relevant
failure, implement the change, and run the regression plus affected suites.
For pure styling: use baseline/rendered acceptance; do not add tests that merely
repeat CSS literals. Each task ends with typecheck/lint, relevant tests, built
desktop/mobile inspection and a coherent local commit. Reuse unchanged evidence.

Common commands: `npx tsc -b`, `npm run lint`,
`npx vitest run --maxWorkers=2`, `npm run test:db`, `npm run build`,
`npm run verify:pwa`, `npm run verify:contrast`, `bash ./scripts/validate.sh`.
Run all at final integration; use affected subsets during individual tasks.

### Task 1: Isolated theme and usable shadcn button/card foundation

**Files:** Create `components.json`, `src/styles/layers.css`, `src/styles/legacy.scss`, `src/styles/ui.css`, `src/styles/forest-theme.css`, `src/lib/utils.ts`, `src/components/ui/button.tsx`, `src/components/ui/card.tsx`, `src/components/ui/ui-contract.test.tsx`, `DESIGN.md`, `docs/qa/2026-10-28-redesign-inventory.md`. Modify `package.json`, lockfile, `vite.config.ts`, `src/main.tsx`, `scripts/proof-sheet.cjs`, `scripts/contrast-audit.cjs`.

**Interfaces:** `cn(...inputs: ClassValue[]): string` combines clsx/tailwind-merge; local `Button` accepts the generated native button props and variants, defaults to `type="button"`; local Card exports the generated composition. Canonical theme storage remains `initDarkMode()` and `[data-bs-theme]`; no duplicate provider/preferences store.

- [ ] Capture baseline source revision and key legacy screenshots; reuse passing baseline tests only if the source is unchanged. List root and nested Bootstrap imports, inline hardcoded styles and package consumers in the inventory.
- [ ] Add `button_does_not_submit_a_parent_form_without_explicit_submit_type`: render a form with the new Button, click it, assert submit handler untouched; submit-type Button calls it once. Run `npx vitest run src/components/ui/ui-contract.test.tsx`; expect missing-component RED first.
- [ ] Install exact compatible foundation versions, including Tailwind/Vite plugin 4.3.3 and Inter 5.3.0. Inspect `npx shadcn@4.23.0 init --help`; initialize the existing project with `--base radix`, never scaffold/overwrite the app. Configure aliases `@/components/ui`, `@/lib/utils`, CSS variables and the Tailwind v4 `tw` prefix. Add only button/card initially; inspect the generated source and dependencies.
- [ ] Put the current complete `index.scss` import inside `@layer legacy` through `legacy.scss`; declare `legacy, theme, base, components, utilities` ordering first. Import Tailwind theme/utilities with `prefix(tw)` and omit global Preflight while legacy UI exists. Generated v4 utilities must actually compile as `tw:*`, not v3 `tw-*`. Prefixing alone does not solve unlayered legacy rules; verify cascade layers in the built CSS.
- [ ] Scope new base/reset rules to `.ds-ui` and annotated portal roots. Add all light/dark semantic token pairs, Inter and shared spacing/radii; record them in the new DESIGN.md as the migration contract. Configure the Tailwind dark variant against `[data-bs-theme="dark"]` so the existing persisted preference and first paint remain authoritative, including portals. Keep old `--color-*` values until their remaining consumers migrate; new shadcn theme must not recolor unrelated old selectors by accident.
- [ ] Update the proof-sheet/audit asset loader to read all compiled CSS chunks in app order rather than the first `.css` filename. Extend contrast coverage to new theme pairs while retaining old probes for remaining consumers. Validate paired text 4.5:1 and essential UI/focus indicators 3:1 against their actual surfaces.
- [ ] Run the focused test, build and contrast audit. Inspect new controls alongside untouched Tasks/Auth/Course screens in both themes at 390/900/1440 px. Confirm no new reset/font/color/layout drift on unmigrated surfaces. Commit `feat: add isolated Forest and Cream UI foundation`.

### Task 2: Forms, overlays and shared-control compatibility

**Files:** Add needed shadcn source to `src/components/ui/` (`input.tsx`, `textarea.tsx`, `label.tsx`, `badge.tsx`, `dialog.tsx`, `alert-dialog.tsx`, `sheet.tsx`, `select.tsx`, `dropdown-menu.tsx`, `tabs.tsx`, `tooltip.tsx`, `table.tsx`, `skeleton.tsx`, `checkbox.tsx`, `switch.tsx`, `accordion.tsx`, `progress.tsx`, `avatar.tsx`, `popover.tsx`, `sonner.tsx`); add `ui-overlay.test.tsx`. Modify existing `src/components/base/` consumers/adapters and `src/components/application/{tabs,table,pagination}/` as each interface is converted; update their existing tests.

**Interfaces:** Preserve existing Button `isDisabled`, `isLoading`, `color`, `size`, icons, `href` routing and explicit submit behavior through temporary adapters. Preserve Input label/hint/required/invalid/ref/`aria-describedby` behavior. Preserve `ModalProps` (`isOpen`, `onClose`, `children`, `maxWidth`, `ariaLabel`, `ariaLabelledBy`, `focusFallbackRef`). New controls use local generated APIs directly; adapters are only for existing callers.

- [ ] Add failing overlay tests: Tab/Shift+Tab containment, Escape closure, accessible name, nested overlay stacking, and removed-trigger focus fallback. Extend existing input/button/select tests for controlled values, zero/empty selections, disabled/loading and route-link semantics. Expect RED for the replaced interaction before fixing it.
- [ ] Add the listed components only as their consumers need them. Replace the old modal internals with controlled Radix Dialog/AlertDialog; preserve the close callback and focus fallback, label naming, mutation-close guards and pending forms. Native-select consumers remain native until the caller's option/event contract is deliberately migrated.
- [ ] Annotate portalled content/overlay with the new styling boundary; derive dark theme from the existing root selector. Reuse the single Sonner host and notification store; do not mount a second global toaster. Keep accessible hidden titles when only an aria label is supplied.
- [ ] Run the focused control tests first, then `npx vitest run --maxWorkers=2` because shared adapters affect callers throughout the app, plus typecheck/lint. Inspect date/task editors, typed course deletion, menus and nested chat dialogs in desktop/mobile with keyboard, dark mode and reduced motion. Commit the coherent control batches; record remaining adapter callers.

### Task 3: Canonical icon and PWA brand assets

**Files:** Create `src/assets/devsched-mark.svg` and `scripts/brand_assets.py`; modify `src/components/DevSchedIcon.tsx`, `scripts/generate-icons.py`, `scripts/generate-splash.py`, `scripts/verify-pwa.py`, `index.html`, `vite.config.ts`, affected `public/icons/`, favicon and existing `public/splash/` outputs.

**Interfaces:** Canonical geometry comes from `docs/superpowers/specs/assets/devsched-forest-icon-concept.svg`. `DevSchedIcon` retains its current size/class/variant API. `brand_assets.py` exposes shared parsing/render helpers to both generators; neither stores a second hardcoded copy of the mark.

- [ ] Extend icon verification to catch malformed dimensions, opaque ordinary icons, maskable content outside safe areas, monochrome transparency/tint problems and missing referenced files. Observe failures against deliberately invalid temporary fixtures, not by weakening the current assets.
- [ ] Add the canonical mark, consistent variant colors and exact platform exports: current 192/512/1024 standards, Apple 180, maskable 512, monochrome 512, favicon and the existing splash size list. Keep manifest `id`, `start_url`, names and URLs compatible; update theme/background HTML/manifest colors.
- [ ] Render and inspect 16/32/48 px, rounded/circular masks, light/dark chrome and launch surfaces. Use PhotoCraft for supported image inspection/export; report root/capability limits before using a vector/browser fallback. Preserve sources and deterministic generators.
- [ ] Run `npm run icons`, `npm run build`, `npm run verify:pwa` and relevant main/update tests. Verify an existing local installation upgrades while retaining identity; record launcher icon cache limitations. Commit `feat: update DevSched calendar and task-node branding`.

### Task 4: Shared shell and responsive navigation

**Files:** Modify `src/features/app-shell/AppShell.tsx`, `navigation.tsx`, `navigationConfig.ts`, `useDesktopDrawer.ts`, `useSidebarTransition.ts`, `useCloseMobileDrawerOnDesktop.ts`, their existing tests; `src/components/BottomNav.tsx`, `PageLayout.tsx`, `PageSidebar.tsx`, `src/App.tsx` and associated tests. Add `src/features/app-shell/app-shell.css` for shared geometry/motion.

**Interfaces:** Retain Layout/router outlet and current navigation configuration/role filtering. Shell composition uses generated Sheet/Dropdown/Tooltip controls; mobile menu state is controlled, desktop hover/focus expansion is independent of route content. Existing page sidebar slots remain in-flow page controls.

- [ ] Add failing `navigation_keeps_desktop_drawer_stable_across_route_clicks` and `mobile_drawer_closes_and_restores_focus_on_route_change`. Extend role-nav tests to assert permitted links and retained page categories; no production role selector.
- [ ] Implement the approved 66 px rail/roughly 202 px expansion, overlay expansion without page reflow, focus/hover continuity, touch drawer, profile menu and role-appropriate mobile bottom nav. Close/reset mobile state on desktop crossover and preserve keyboard access independent of hover.
- [ ] Render actual sync/unread state, safe areas and skip-link destination. Verify widths 320/390/430/768/900/1100/1440, long names, route changes and interrupted/reduced animations. No flicker or overlapping header/page sidebar/bottom controls.
- [ ] Run shell/BottomNav/PageSidebar/App tests and typecheck/lint/build. Commit `feat: adopt Forest and Cream app navigation`.

### Task 5: Public introduction, authentication and guidance

**Files:** Modify presentation in `src/features/auth/{AuthIntro.tsx,AuthScreen.tsx,authPresentation.tsx,authStyles.ts,AccountSetupScreen.tsx,InstructorRequestStatus.tsx,EmailConfirmationPanel.tsx,ConfirmRecoveryScreen.tsx,ResetPasswordScreen.tsx}`, `src/pages/ForgotPassword.tsx`, `src/components/AuthLoading.tsx`, `src/features/guidance/{WelcomeScreen.tsx,WelcomeGate.tsx,GuidedTour.tsx}` and existing focused tests. Keep `useAuthFlow`, admission/OAuth/error services and guidance identity/storage rules unchanged unless integration requires a verified fix.

- [ ] Run existing auth-flow/loading tests; add interaction regressions only for changed controls: Enter submission once, immediate busy handoff, flip focus/hidden face, reduced-motion state and recovery-form errors.
- [ ] Restyle the intro/forms/feedback and guidance with the shared UI while preserving the flip card, bare-root introduction routing, first sign-in success, return URLs, pending/rejected admission and recovery states. Retarget tour anchors to stable semantic IDs, not generated CSS classes.
- [ ] Verify local captured-inbox signup/password reset, password sign-in and stubbed Google redirect boundaries with no real emails/password changes. Check narrow widths, keyboard-open forms and once-per-account/device guidance plus Help replay.
- [ ] Run `npx vitest run src/features/auth src/features/guidance src/hooks/useAuth.test.tsx src/components/AuthLoading.test.tsx src/pages/ForgotPassword.test.tsx`; run affected App tests/build. Commit `feat: refresh authentication and guidance presentation`.

### Task 6: All-role dashboards with truthful data

**Files:** Modify `src/pages/Dashboard.tsx`, `src/features/dashboard/{DashboardSummary.tsx,DashboardAttention.tsx,DashboardTodayTasks.tsx,DashboardGroupProjects.tsx,DashboardSchedule.tsx,DashboardCalendar.tsx}`, `src/pages/instructor/DashboardTab.tsx`, `src/pages/admin/OverviewTab.tsx`, `src/pages/RecentAlertsCard.tsx` and current metric tests. Add `src/features/dashboard/dashboardPresentation.test.tsx` for new composition behavior.

**Interfaces:** Consume existing `useDashboardMetric`, dashboard model/metrics, role-scoped hooks and task navigation. Preserve metric meanings, pending local workload inclusion, errors/reconnect and current task ownership/assignment destinations. Keep scheduled/calendar content reachable even when the compact preview did not show it.

- [ ] Add failing `dashboard_retains_cached_data_and_marks_failed_refresh_unavailable` and `dashboard_clears_previous_account_work_before_new_account_render`; assert literal zero stays zero and a failed fetch never becomes a healthy zero or fake synced badge.
- [ ] Implement the approved hierarchy and role-specific attention/work panels with live profile/greeting, real counts, project progress and announcements. No sample identities, counts or generic all-synced constant. Preserve existing actions/data panels through sections rather than deleting them to fit the mockup.
- [ ] Run dashboard metric/model and presentation suites. Verify representative empty/loaded/error/refresh/offline/pending/conflict states and realtime updates for all roles at desktop/mobile widths. Commit `feat: redesign role dashboards around current work`.

### Task 7: Task Board, matrix and project lists

**Files:** Modify `src/pages/{Tasks.tsx,PriorityMatrix.tsx,Projects.tsx}`, `src/features/tasks/{PersonalTaskEditor.tsx,TaskAssigneeDetail.tsx,TaskLoadError.tsx}`, `src/components/ProjectBoard.tsx` and associated tests. Retain the existing editor/detail ownership in these consumers rather than introducing an unrelated new task-detail architecture.

- [ ] Extend existing tests for project/personal separation, owner-only management, assignee display, view-only cards, Critical ordering, graded assignment state and exact deep-link navigation. Add a failing draft test for realtime rerender while editing a personal task.
- [ ] Migrate cards, filters, board columns, controls and task editors; maintain touch/keyboard drag permissions and alternative status controls. Keep instructor personal tasks separate and project tasks student-assigned only. Preserve card-click affordances and nested action propagation.
- [ ] Run Tasks/PriorityMatrix/Projects/PersonalTaskEditor/assignee/navigation/priority/drag suites. Inspect 320/390/900/1100/1440 px with long titles, many cards, empty columns and conflicting pending edits. Commit `feat: migrate task and project overview workflows`.

### Task 8: Academic calendar and schedules

**Files:** Modify `src/features/academic-calendar/{AcademicCalendar.tsx,CalendarDragTargets.tsx}`, `src/pages/instructor/{CalendarTab.tsx,ScheduleTab.tsx}`, `src/pages/admin/{CalendarTab.tsx,ScheduleTab.tsx}` and current tests; preserve existing URL/date/event models and import/service authority.

- [ ] Extend calendar interaction tests for bounded selected/today highlights, week-cell alignment, keyboard date movement, overflow details and a failed resource retry that keeps the selected date/view. Preserve drag/reschedule authority tests.
- [ ] Migrate month/week/day controls, agenda, date picker/event popovers and schedule tables/forms to the new UI. Preserve URL/history state, role visibility, scheduled times/timezone handling, CSV imports and returned errors.
- [ ] Inspect 320/390/430/768/900/1440 px in all three views, both themes, zoom/long titles and open keyboard/dialogs. Run academic-calendar and instructor/admin schedule suites and typecheck/build. Commit `feat: refresh calendar and schedule presentation`.

### Task 9: Courses, assignments, files and grades

**Files:** Modify `src/pages/Courses.tsx`, `src/features/courses/{CourseWorkspaceScreen.tsx,CourseManagement.tsx,CourseProjectAdministration.tsx,AssignmentEditor.tsx,AssignmentFiles.tsx,AssignmentInstructionFiles.tsx,AssignmentSubmissionEditor.tsx,AssignmentPointsEditor.tsx,SubmissionReviewEditor.tsx,AssignmentReviewHistory.tsx,CourseGradesheet.tsx}`, `src/components/WorkspaceNavigation.tsx` and their existing tests.

- [ ] Add/extend failing regressions for unchanged dirty drafts across category/realtime changes; typed permanent-delete confirmation and focus fallback; zero-grade/maxima semantics; cancelled/retried long-name file selection with publication/submission separation.
- [ ] Migrate Active/Archived controls, Join Course alignment, code-copy toast, workspace categories, creation/reveal, task/file/review forms, gradesheet and roster administration. Keep archive write guards, authorized read-only downloads, stale revisions and explicit removal confirmation.
- [ ] Run `npx vitest run src/features/courses src/pages/Courses.test.tsx`. Exercise local instructor/admin/student course management, actual Storage upload/download/cancel, enrollment visibility and grading/review realtime. Inspect touch file picker and wide tables at 390/900/1440 px. Commit complete course-control groups before the workspace integration commit.

### Task 10: Project workspaces, collaboration and chat

**Files:** Modify presentation in `src/features/projects/{ProjectWorkspaceScreen.tsx,ProjectTaskEditor.tsx,ProjectComments.tsx,ProjectAnnouncements.tsx,ProjectSubmissionControls.tsx}`, `src/features/chat/{ChatWorkspace.tsx,ChatMessage.tsx,ChatComposer.tsx,ChatModerationPanel.tsx,ChatOwnReports.tsx,chat.css}` and current tests. Keep service/hooks/offline command contracts unchanged.

- [ ] Extend failing tests for category/realtime draft retention, read-only instructor oversight, submitted task locks, student-only assignment/leadership and chat composer visibility with the keyboard open. Confirm revocation/account switch clears private chat state.
- [ ] Migrate board/activity/member/leadership, comments/announcements, submit/unsubmit history, private chat/replies/reports and own-message controls. Keep comments distinct from chat, group-only project chat and mounted composer behavior. Do not remount rooms or duplicate subscriptions for visual transitions.
- [ ] Run project/chat suites and affected offline tests; test student leader/member/individual owner, responsible instructor/admin and unrelated-user denial on local Docker. Verify realtime messages, task movement activity and offline comments with desktop/mobile keyboard/touch. Commit `feat: migrate project collaboration presentation`.

### Task 11: Remaining role tools and personal/settings pages

**Files:** Modify remaining `src/pages/admin/{UsersTab.tsx,CoursesOversightTab.tsx,ProjectsOversightTab.tsx,AuditLogsTab.tsx,AnnouncementsTab.tsx}`, `src/features/instructor-requests/InstructorRequestsPanel.tsx`, `src/pages/instructor/{StudentsTab.tsx,StudentTableOverview.tsx,WorkloadHeatmap.tsx,GroupProjectsOverview.tsx,sortableColumnHeader.tsx}`, `src/pages/{InstructorDashboard.tsx,AdminDashboard.tsx,Profile.tsx,Preferences.tsx,Resources.tsx,Progress.tsx,Notifications.tsx,Help.tsx,About.tsx}`, `src/features/notifications/{EmailNotificationSettings.tsx,EmailUnsubscribeScreen.tsx}` and their existing tests/required shared fields.

- [ ] Use the inventory to account for every role tab, destructive action, filter, pagination/export and loading/error state. Add meaningful regressions for changed controls, including account approval errors and selected audience persistence; do not fabricate services for presentational tests.
- [ ] Migrate admin/instructor tables, admissions/announcements and oversight, personal/settings and utility pages. Preserve approval authority, image/file controls, email/push opt-in, unavailable browser capability messages, unsubscribe and Help tour replay.
- [ ] Run affected role/settings tests; verify each listed workflow with permitted and denied local accounts. Check long tables/names, empty results, CSV downloads and dialogs at desktop/narrow/mobile. Commit coherent role/page batches; record any missing coverage explicitly.

### Task 12: Recovery surfaces, legacy removal and final acceptance

**Files:** Modify `src/components/{StatusSurfaceStack.tsx,OfflineIndicator.tsx,OfflineSyncPanel.tsx,UpdateToast.tsx,InstallPrompt.tsx,NotificationPermissionPrompt.tsx}`, existing `PersistentPrompts.test.tsx` and associated component tests, `src/pages/Offline.tsx`, `src/main.tsx`, `src/styles/ui.css`, `scripts/{proof-sheet.cjs,contrast-audit.cjs}`, `package.json`, lockfile and root `DESIGN.md`; remove legacy component/style files only after zero consumers. Create `docs/qa/2026-10-28-forest-cream-redesign.md`; update README/SPEC/TASKS/ROADMAP status accurately.

- [ ] Add failing integration regressions for account-isolated pending/conflict controls and update-toast state across reload/sign-in. Preserve offline retry/discard confirmations and the prompt stack's layout ownership.
- [ ] Migrate all status surfaces with actual pending/offline/install/push state. Inspect stacked surfaces and open keyboards at 320/390/900 px; verify controls remain reachable and do not overlay primary actions.
- [ ] Audit imports and rendered class usage, not package names alone. Remove Bootstrap bundle/SCSS and Popper only after no consumer remains; remove Sass/old fonts only if unused. Delete expired adapters after callers migrate; keep purposeful domain styling and functional packages. Clean Vite legacy warnings/chunk comments as applicable. Do not restore the retired DESIGN validator package automatically.
- [ ] Replace old proof/contrast probes with actual new compiled/component states; retire old probes only when their consumers are gone. Write the new DESIGN.md token/component/interaction contract and maintenance commands. Validate all generated CSS chunks, portal themes, text/focus/UI contrast and any design-contract check before including it in `gate`.
- [ ] Run the full common gates with 2-worker Vitest if necessary and record exact results. Run `codex review --uncommitted` as the repository review gate while changes remain reviewable; verify/fix actionable findings and rerun affected checks. Use the executing-plans final fresh whole-branch review; fix real defects with focused regressions and one final green suite rather than repeatedly reviewing unchanged code.
- [ ] Complete the role/workflow inventory with desktop, narrow-desktop and mobile evidence. Use Playwright, local Supabase realtime/auth/Storage, Mobile MCP connected phone or configured emulator, and desktop/mobile Lighthouse. Record the actual Lighthouse target (including redirects), scores/findings and unavailable authenticated/device checks. Verify cached offline launch, permitted local edit/reconnect/conflict, account switching, update/recovery, install identity and all owned fixture cleanup.
- [ ] Commit `refactor: retire legacy UI after Forest redesign acceptance`; sync the verified source into the user's main local checkout while preserving unrelated changes. Report local completion and remaining acceptance gaps truthfully. Stop before publishing unless publication is explicitly authorized; then use PR readiness, CI, merge/deployment and production smoke for the actual revision.

## Self-review and execution handoff

- Shared contracts: `cn`, generated local UI, existing Button/Input/Modal adapters,
  canonical mark and current root theme selector have one definition each.
- Coverage: Tasks 1-3 cover foundation/theme/brand; 4-6 shell/auth/guidance and all
  dashboards; 7-10 academic workflows; 11 remaining role/personal tools; 12
  recovery/offline, dependency retirement, design contract and integrated proof.
- All five review-focus conditions have an owning task and concrete acceptance.
- Role authority, backend behavior and offline policies remain invariant; no
  production sample data or preview role switcher is introduced.
- Versions/configuration references: [shadcn Vite](https://ui.shadcn.com/docs/installation/vite),
  [CLI](https://ui.shadcn.com/docs/cli), [components.json](https://ui.shadcn.com/docs/components-json),
  [Tailwind Preflight/isolation](https://tailwindcss.com/docs/preflight).
- Native execution is preserved from the user's earlier choice. Review this plan
  before execution; no further design survey is required. Publication remains a
  distinct authorization after the completed change is concrete and verified.
