# Forest + Cream migration inventory

Implementation base: `85520d2`. No production publication is authorized. This
inventory tracks preservation and verification; an implemented page is not
automatically accepted on every device or role.

## Route and workflow owners

| Surface | Existing source | Scope / required states | Plan task | Migration |
| --- | --- | --- | --- | --- |
| Shared application shell | `src/features/app-shell/AppShell.tsx`, `src/components/BottomNav.tsx`, `PageLayout.tsx`, `PageSidebar.tsx` | Permitted roles, hover/focus drawer, touch menu, page categories, resize, loading | 4 | Implemented; integrated install checks pending |
| Auth/introduction/setup/recovery | `src/features/auth/`, `src/pages/ForgotPassword.tsx`, `src/components/AuthLoading.tsx` | Signed out, first sign-in, Google boundary, invalid/expired recovery, manual admission | 5 | Pending |
| Welcome and Help tour | `src/features/guidance/`, `src/pages/Help.tsx` | Account/device frequency, replay, reduced motion, targets and focus | 5 / 11 | Pending |
| Student dashboard `/dashboard` | `src/pages/Dashboard.tsx`, `src/features/dashboard/` | Real counts, cached/pending/failed/realtime data, relevant actions | 6 | Pending |
| Instructor dashboard | `src/pages/InstructorDashboard.tsx`, `src/pages/instructor/` | Handled-course data, own personal tasks, schedules, students, oversight | 6 / 8 / 11 | Pending |
| Admin dashboard | `src/pages/AdminDashboard.tsx`, `src/pages/admin/` | Admission, users, course/staff/enrollment management, notices, schedules, audits | 6 / 8 / 11 | Pending |
| Tasks `/tasks` | `src/pages/Tasks.tsx`, `src/features/tasks/`, `src/components/ProjectBoard.tsx` | Personal/project separation, assignee, view-only, priority, editor/draft/drag | 7 | Pending |
| Priority matrix `/priority-matrix` | `src/pages/PriorityMatrix.tsx` | Task destination, clear click affordance, all quadrants, mobile filters | 7 | Pending |
| Project list `/projects` | `src/pages/Projects.tsx` | Personal/course scope, creation reveal, archived/empty/error states | 7 | Pending |
| Calendar `/calendar` | `src/features/academic-calendar/`, staff schedule/calendar tabs | Month/week/day, URL/history, date keys, overflow, failed loads, reschedule | 8 | Pending |
| Courses `/courses` | `src/pages/Courses.tsx`, `src/features/courses/CourseManagement.tsx` | Join/code copy, assigned-course management, archives, typed delete | 9 | Pending |
| Course workspace `/courses/:courseId` | `src/features/courses/`, `src/components/WorkspaceNavigation.tsx` | Addressable sections, draft retention, assignments/files/submissions/review/grades/rosters | 9 | Pending |
| Project workspace `/projects/:projectId` | `src/features/projects/` | Member/leader authority, tasks, activity, submit/unsubmit, comments/announcements | 10 | Pending |
| Course/group chat | `src/features/chat/` | Group-only project room, paging/replies/edit/report/moderation, keyboard/draft/revocation | 10 | Pending |
| Profile/preferences | `src/pages/Profile.tsx`, `Preferences.tsx`, `preferencesStorage.ts`, profile fields | Private identity, upload feedback, theme/notifications, account switch | 11 | Pending |
| Notices/email unsubscribe | `src/pages/Notifications.tsx`, `src/features/notifications/` | Unread vs backlog, read actions, opt-in, errors/capability/expired links | 11 | Pending |
| Resources/progress/help/about | Corresponding files in `src/pages/` | Existing role-scoped controls, file actions, empty/error states, tour replay | 11 | Pending |
| Offline and persistent surfaces | `src/components/StatusSurfaceStack.tsx`, `OfflineSyncPanel.tsx`, `OfflineIndicator.tsx`, `UpdateToast.tsx`, `InstallPrompt.tsx`, `NotificationPermissionPrompt.tsx`, `src/pages/Offline.tsx` | Local vs server states, retry/conflict/discard, stacked prompts, update/reload/install | 12 | Pending |

## Shared contracts and styling dependencies

- `src/main.tsx` imports the global `index.scss` and Bootstrap JS bundle. Production
  Bootstrap stylesheet imports occur in `index.scss`; `main.test.tsx` also names
  the bundle as test setup. There are no additional source Bootstrap imports in
  the initial `rg -l bootstrap src` inventory.
- The global SCSS imports `_bootstrap-overrides.scss`, Bootstrap and the existing
  `--color-*` tokens. Bootstrap utility/form/table/card classes and inline color
  references remain throughout source until their owning workflow is migrated.
- Existing root theme authority is `data-bs-theme` from `preferencesStorage.ts`.
  New utilities and portalled overlays must consume that same preference.
- Shared `base/` controls cover buttons, inputs/labels/hints, textarea, native
  select/options, badges, modal, checkbox/toggle, accordion, dropdown/tooltip,
  progress and avatars. Preserve their current event/ref/ARIA and routing contracts
  when replacing internals; map their actual callers using Serena at each task.
- `application/` owns tables, pagination and segmented/motion tabs. Keep existing
  sorting, table state, URL/category selection and motion accessibility.
- Radix/shadcn/Tailwind/Inter will be added without uninstalling active packages.
  Bootstrap/Popper become retirement candidates after zero consumers; Sass and
  old fonts require the same proof. Lucide, Sonner, Framer Motion, TanStack Table
  and dnd-kit remain functional dependencies until their actual usages end.
- `proof-sheet.cjs` initially selects the first compiled CSS file. The contrast
  audit already aggregates multiple CSS files but must use stable application
  load order and new/legacy probes during coexistence. Neither tool may declare
  the redesigned app verified using old-only fixture markup.

## Evidence

Baseline at 85520d2: 759 tests passed; production build passed. Instructor
Tasks and Course plus signed-out Auth screenshots were captured before migration.
Some Task screenshots captured loading placeholders, so they are not pixel-exact
loaded-state baselines. Foundation checks: 767 tests passed, typecheck/build
passed, legacy and Forest light/dark contrast checks passed. Generated Button/Card
proofs resolve Inter, 40 px controls, 8 px control radii and the approved palette.
Tasks and Course were checked at 390/900/1440 px in both themes without page-wide
overflow; Auth was checked in both themes at 1440 px. Existing body typography
remains Plex Sans on unmigrated routes. Desktop Lighthouse MCP on local /auth
reported accessibility 100 and best practices 100 (2026-10-28); this is not
authenticated-role or whole-app acceptance. Android 15 DevSched_QA connects through
Mobile MCP, but System UI initially stopped responding; device acceptance remains
pending broader recovery checks. The emulator subsequently opened /auth in Chrome
and exposed the email/password/Google sign-in controls through Mobile MCP; this
does not establish installed-PWA or authenticated-role coverage. No production
or physical-phone acceptance is claimed.
All further results must identify source revision, theme/viewport/role, actual
tool/device and any unavailable or redirected checks.

## Shared-control checkpoint (2026-10-29)

- Temporary base adapters now use local Button/Card/Input/Textarea/Label/Badge,
  Radix Dialog/Dropdown/Tooltip/Accordion/Progress/Avatar and table primitives.
  Existing route links, native input refs/events, zero/empty selections, field
  hints, controlled busy guards, fallback focus and independent accordion state
  are retained. Native checkbox/switch/select events remain deliberately native.
- Full suite: 778 tests / 130 files passed. Build, typecheck, lint and the legacy
  plus Forest contrast audit passed. Mobile Lighthouse MCP on local /auth scored
  accessibility 100 and best practices 100; authenticated workspaces require
  their own route acceptance later in the migration.
- Instructor task dialog at 390/900/1440 px, both themes: repeated Tab/Shift+Tab
  stays inside; Escape restores its trigger; no page-wide overflow. Course edit
  and archive dialogs fit those widths. Typed deletion at 390/1440 rejects the
  wrong name and enables only for the exact course name. Deletion was cancelled
  and the isolated local course was restored to active.
- Mobile MCP on Android 15 DevSched_QA / Chrome: signed in with a fictional local
  instructor and opened/cancelled the task form. A real keyboard overlap was
  reproduced and fixed using the visual viewport. At a 426 px visible height,
  the dialog fits from 16 to 410 px, scrolls internally, and the Create Task
  control becomes reachable above the keyboard (bottom 387 px). The regression
  also preserves the focused draft during viewport changes.
- Only the local 127.0.0.1:4177 service-worker registration was reset to inspect
  freshly rebuilt assets. This is not evidence of a production installed-client
  upgrade. Physical-phone and installed-PWA update coverage remain pending.
- Individual routes, native date inputs and persistent prompts still contain
  legacy styling until their owning tasks migrate. No hosted changes were made.

## Brand asset checkpoint (2026-10-29)

The source `src/assets/devsched-mark.svg` owns the approved calendar/four-node
geometry. The UI references its external glyph and derives theme/variant ink;
platform generators read the same glyph and apply their explicit backgrounds.
An inherited root color initially prevented variant tinting in the rendered
proof; the canonical geometry now leaves color to its consumer, and the corrected
16/32/48 px light, dark and Forest proofs were inspected. Square, rounded and
circular mask previews retain the artwork.

All existing icon and six iOS launch dimensions plus 16/32/48 favicons export
successfully. Opaque ordinary icons, the maskable center safe circle, alpha-only
monochrome ink, valid dimensions and referenced files pass. Six invalid/valid
asset fixture tests pass and run inside verify:pwa. Build, lint, repository
validation and 21 affected app tests pass. The SVG is included in precache.
Lighthouse MCP desktop /auth: accessibility 100, best practices 100. Manifest
id, start_url, scope, names and icon URLs retain the existing install identity.
Actual installed-client upgrade and launcher cache checks belong to the final
integrated release test (Task 12); they are not claimed complete here.

PhotoCraft rejected the worktree SVG as outside its automation root. No root
permissions were changed; browser SVG export was used after reporting this limit.

## Navigation checkpoint (2026-10-29)

- Shared header/rail/drawer, role-filtered links, profile menu, bottom navigation
  and in-flow page tools now use Forest/Cream. The desktop rail is 66 px and the
  expanded drawer is 202 px; content stays at the same x position during opening.
  Narrow desktop page tools move above content instead of squeezing the workspace.
- Student, instructor and admin browser checks covered 320/390/430/768/900/1100/
  1440 px in both themes. No header overlap or clipped bottom-nav labels. An
  upcoming calendar event button overflowed at 1100 px; bounding it to its own
  parent fixed the content overflow in both themes. Calendar styling remains
  owned by Task 8.
- Actual pointer route clicks in every role kept the drawer open without a
  transient close. Keyboard expansion/Escape returned to the matching rail link.
  Mobile route changes close the Sheet, repeated Tab/Shift+Tab stays inside, and
  focus returns to the actual Menu or More opener. Desktop crossover restores
  visible navigation and pointer access; rapid hover re-entry stays open.
- Reduced-motion duration resolves to 0.01 ms for the mobile Sheet. Mobile MCP
  on Android 15 Chrome exercised all three fictional roles: Menu/More, role
  destinations, About navigation, focus return and admin dark chrome. Current
  build checks bypassed the local QA service worker/cache; installed upgrades
  are still a separate Task 12 check.
- Query-driven staff links now expose one aria-current page, verified on both
  desktop and bottom nav. A rendered proof caught card direction and radio-peer
  selection leaks missed by jsdom; both regressions now fail the proof command
  if reintroduced. The obsolete custom mobile presence hook was retired after
  its controlled Sheet replacement passed these checks.
- Full suite: 785 tests / 129 files passed. Build/typecheck/lint, contrast and
  rendered proof passed. Lighthouse MCP mobile /auth: accessibility 100 and
  best practices 100. That MCP has no auth-session input, so these scores cover
  the public entry surface; protected navigation was verified through the
  signed-in browser and Android checks above, not claimed as a Lighthouse audit.
# Task 5 authentication and guidance evidence (2026-10-29)

- Introduction, flip form, recovery, account setup, welcome and tour use Forest semantic surfaces, Inter and shared controls. Auth/admission/OAuth services and guidance storage identity are unchanged.
- Introduction copy now matches existing instructor self-registration with manual approval. Regression failed before the correction and passed afterward.
- Playwright introduction/sign-in/register: 320, 390, 768, 900, 1100 and 1440 px, both themes, no horizontal overflow. One active credential form; flip heading focus and password concealment retained. Reduced motion removes rotation/entry animation. Stubbed Google boundary records one authorization request without contacting Google.
- Isolated Docker signup auto-confirmed as configured; disposable student completed setup and reached welcome. Welcome did not recur after reload or subsequent sign-in. Help tour replay fits and traps keyboard focus for student/instructor/admin at 390 and 1440 px.
- Captured Mailpit recovery email: actual single-use PKCE link, password mismatch feedback, password update, sign-out and first-attempt Enter sign-in passed, with one password-token request. Local redirect allowlist uses port 4192; QA forwarded the returned local callback query to the same requesting browser at 4177.
- Confirmation resend from a separate unconfirmed local fixture produced captured email and cooldown feedback. This admin-created fixture has no original signup PKCE challenge; automatic sign-in from that artificial confirmation link is not claimed. Confirmation UI and original signup state handling remain covered by tests. Both owned users and three owned captures were removed.
- Mobile MCP Android 15 emulator: native password and signup-name taps opened the keyboard; focused fields stayed inside the visual viewport with no horizontal overflow. Installed-client upgrade remains the final Task 12 gate.
- Full suite: 786 tests / 129 files passed; focused auth/guidance/App: 101 passed; build/typecheck, lint and contrast passed. Lighthouse MCP public sign-in mobile and introduction desktop: accessibility 100, best practices 100. These scores do not cover protected routes or delivery by Google.


## Task 6 dashboards (2026-10-29)

- All-role dashboards and instructor workload widgets now use Forest semantic colors, readable metric captions, wrapping action groups and in-flow responsive grids. Student calendar/schedule, project progress, attention, tasks and alerts remain reachable.
- Student events/projects and instructor heatmap/project/student panels now use the existing account-scoped cached resource hook. Failed refreshes retain data and show unavailable/retry feedback; unknown workload never becomes a healthy zero. Dashboard subtrees remount on instructor identity changes. Literal zero and immediate account clearing are regression-tested.
- Actual realtime QA exposed a rejected mixed subscription to unpublished profiles. Removed that private/unpublished table from dashboard channels; retained authorized profile reads and added focus/local-profile-event refresh. No publication or permission changes. Local WebSocket errors went from a profiles rejection to none; student and instructor progress reached 100 and admin unread increased to 2 without reloading. Original task status and temporary notification were restored/removed.
- All three roles checked at 320/390/768/900/1100/1440 in light and dark: no page/main horizontal overflow. Simulated 503 responses retained student/instructor projects and admin saved unread counts; retry restored current state. Student offline dashboard retained saved project progress. Existing task/offline suites cover local pending/conflict merges; installed/offline end-to-end remains Task 12.
- Native Mobile MCP Android: student project link navigated to the correct workspace; instructor Open Courses and admin Add Calendar Event navigated successfully. The existing install prompt initially covered Open Courses; dismissing it allowed the action. Task 12 must resolve that persistent-prompt overlap. The device rendered each role without horizontal overflow.
- Full suite passed: 791 tests, 130 files. Build/typecheck, lint, contrast and diff whitespace checks passed. The full run exposed an existing project test that asserted routing immediately after modal dismissal; it now waits for the actual URL, retaining the exact destination assertion.
- Lighthouse MCP desktop public sign-in: accessibility 100 / best practices 100. Protected dashboard visuals and actions were verified with authenticated Playwright/Mobile MCP sessions; Lighthouse does not accept their sessions.

## Task 7 task and project overviews (2026-10-29)

- Migrated task/project cards, in-flow filters, board wells, matrix, task feedback and personal editor to Forest/shared controls. Board columns use the available content width; assignee labels and view-only cards remain readable. Matrix links retain exact owning task/course/project destinations.
- Regression tests failed for High-before-Critical matrix ordering and the missing non-drag personal status control; both passed after correction. The focused draft survives realtime rerenders without losing focus. Status is patched only when deliberately changed, avoiding an unchanged-status overwrite.
- Project-list regression tests failed for error-as-empty and previous-account content. The list now caches per account, throws query failures, retains saved projects with retry feedback and remounts drafts/options on account changes. Real 503/retry and offline-saved-list checks passed.
- 80 role/route/width/theme combinations: Task Board and Projects for all roles, Matrix for student/instructor, 320/390/900/1100/1440 px, both themes. No page/main horizontal overflow with long unbroken titles and populated columns. Screenshots inspected; view-only assignment class recipient and student project assignee remain covered by focused tests.
- Real keyboard drag moved an owned personal task to In Progress; the editor status control restored it. Lifted overlay matched its source exactly (0 px x/y displacement), and Escape cancelled a subsequent lift without a mutation.
- Real offline edit plus a second authenticated session produced needs-attention feedback and retained the local title. Keep as draft produced a distinct local draft with explicit Create/Discard actions; the server task remained after refresh. The temporary draft and all 18 seeded personal tasks were removed through owned workflows.
- Mobile MCP Android native screenshot-based Edit tap and typing preserved the draft. Dialog bounds 16..410 px fit the 426 px keyboard viewport and internal scrolling remained available. Android Chrome's native hierarchy omitted web nodes after restart, so screenshot fallback was used; staff filter/personal-scope checks were through the attached browser session. Instructor/admin offered only All Tasks and Personal Task and showed no student project work. Installed-client upgrade remains Task 12.
- Full 795 tests / 130 files passed; focused 83 tests passed; typecheck/build, lint, contrast and whitespace checks passed. Lighthouse MCP mobile public sign-in accessibility 100 / best practices 100; protected-role workflows were checked in authenticated browser/device sessions.

## Task 8 calendar and schedules (2026-10-29)


Forest calendar/month/week/day, category colors, date/time controls, event dialogs and instructor/admin schedules migrated without changing services, date models or authority. Selected-date aria-pressed tests failed then passed; retry preserves date/view. Full 797/130 and focused59/8 pass; lint, build, contrast and whitespace pass.
108 calendar role/view/width/theme combinations; the six 320px month roundel failures were fixed at owning padding, then all36 month cases passed with24x24 circles. All24 staff schedule combinations fit. A long unbroken event title overflowed the288px dialog (scroll1843); wrapping fixed it (scroll288). CSS200% zoom week view fits. Native Android week screenshot inspected, Add Event tapped and cancelled with no write; event form fits width380. Native keyboard did not fully open in this run, so no new keyboard-height claim; shared keyboard containment previously proved in Tasks2/7 and final device gate remains Task12. Lighthouse mobile public signin100 accessibility/100 best practices; no authenticated-session support.
Ruling: hide tiny month quick-add below480px to preserve bounded accessible date circles; date opens day agenda with task creation still available. Outside-month dates retain muted ink without35% opacity to preserve contrast. calendarEventModel color constants changed only, no data/date model behavior.

## Task 9 course workspaces (2026-10-29)

Course list, Active/Archived and Join Course alignment, section navigation, assignment/file/review/grade forms and group controls now use Forest/shared UI. Course section components stay mounted; draft/realtime/history tests pass. Published instruction files remain separate from private student submissions. Scrollable gradesheets support keyboard focus. A real deleted-card focus regression failed then passed using the stable list heading fallback.

Validation: full800 tests/130 files passed before the final focus regression; affected67 tests/17 files, build/typecheck, lint, contrast and whitespace passed after it.24 course-list role/width/theme checks and54 section/role/width checks passed; an additional54 populated assignment/grade/project checks explicitly covered both themes at390/900/1440. Actual local create redirected to its course, archive and typed permanent delete succeeded, and focus returned to My Courses. That disposable course was removed.

Actual local Storage instruction upload/download, student private file submission and zero-score review reached the other account through realtime. A held PUT was cancelled, selection retained and retry published. Long filenames wrap within268/291px buttons without clipping. Native Android file picker opened through a screenshot-based touch (Chrome hierarchy omits web nodes), BACK cancelled with zero selected files and Save Files disabled. Five owned uploaded/cancelled records and objects plus the owned submission/review were removed; original fixture course/project/assignment remain for later phases. Installed PWA upgrade remains Task12; this phase's device visuals used explicit local QA service-worker bypass after detecting an old cached bundle.

## Task 10 project collaboration (2026-10-29)

Migrated project overview/board/member/activity/editor, comments, announcements, submit/unsubmit, private chat, replies and report/moderation controls to Forest/shared UI. Shared section navigation retains mounted drafts and room subscriptions. Chat history keyboard focus RED -> GREEN. Deleted task opener focus RED -> GREEN using the stable board heading; editor label associations are explicit. Existing oversight, student-only assignment/leadership, submitted locks, account-switch/revocation and offline suites pass.

Full802 tests/131 files passed with maxWorkers4; the initial default-concurrency run timed out one calendar test under simultaneous Docker/emulator/browser load. No assertions/timeouts were weakened. Final affected181 tests/16 files passed after the deletion focus fix; lint/build/contrast/whitespace pass.96 role/section/width/theme combinations (320/390/900/1440) had no page overflow. Lighthouse MCP mobile public signin100 accessibility/100 best practices; protected pages verified through authenticated sessions.

Actual isolated Docker checks: group student/instructor messages delivered both directions; responsible instructor/admin oversight; leader assignee choices excluded instructors; member moved only their assigned task with keyboard arrows and the instructor activity feed updated without reload. An unrelated student saw Project not found. Individual owner offered only self/unassigned, no group chat or leadership transfer. Submit locked a member task and unsubmit reopened it; original task statuses restored. Offline comment explicitly remained local and waiting-to-sync, invisible to instructor while offline, then arrived on reconnect. Revoked member's private composer/draft disappeared with access-removed feedback.

Android full keyboard screenshot showed textarea and Send button visible in474px visual viewport; draft and send eligibility retained. Emulator initially used floating stylus handwriting; temporarily disabled that emulator setting for docked-keyboard proof, then restored its original unset value. Local QA service-worker bypass is still separate from final installed upgrade acceptance. Owned temporary task/comments/chat bodies/individual project and two extra fictional accounts were cleaned; original three-role fixtures remain for later phases. Chat tombstones and submit/unsubmit audit history remain in that disposable fixture until final fixture cleanup.

## Task 11 remaining role and personal pages (2026-10-29)

Migrated admin user/course/project/audit/announcement tools, instructor student/sort controls, admissions review, profile/avatar, preferences, resources, progress, notifications, Help/About and email/unsubscribe presentation. Staff summaries share a row at768-1099px while remaining in the page flow. Wide tables now expose a named keyboard-scroll region. Broadcast type selection is announced with aria-pressed; audience/draft survives cancelling confirmation. Approval errors preserve explicit retry, using the actual requestError contract in tests. Role identity and notification chips use theme-aware semantic colors.

Full806 tests/131 files passed before final shared switch/avatar refinements; affected53 tests/16 files plus final32 tests/9 files passed after the refinements, alongside build/typecheck, lint, contrast and whitespace.48 staff tab/width/theme checks at320/390/900/1440 and126 role/personal-page/width/theme checks at390/900/1440 fit without page overflow. Instructor student_list.csv download succeeded. Lighthouse MCP mobile public /email-unsubscribe (invalid/missing token, no action) accessibility100 and best practices100; protected workflows use real authenticated sessions rather than Lighthouse scores.

Actual Docker/browser checks: instructor denied admin route; admin confirmation cancellation retained students audience; isolated faculty request approval503 kept confirmation and retry promoted the applicant correctly. Local admission gate originally disabled, temporarily enabled only in the isolated QA database for this workflow, then restored. Owned applicant/private decision history cleaned (Auth deletion initially blocked by its retained history FK; only this fixture history was removed for cleanup, no schema behavior changed). Email opt-in saved then restored off while global QA email delivery remained disabled. Avatar upload/removal and resource upload/cancel-delete/confirm-delete passed and owned objects removed. Help replay opened/closed the356px tour for all3 roles.

Native Android screenshot caught switch tracks stretched to44px tall by the generic touch rule. Excluded checkbox/radio visuals and gave labelled switches their own44x44 tap target; tracks are40x24. Native tap outside the visible track toggled dark mode, screenshot verified legible both-theme controls, then restored original light preference. Chrome native hierarchy still lacks web nodes, so screenshots/coordinates plus attached CDP were used. Final installed upgrade remainsTask12.

Ruling: generic migration briefly replaced code identifiers during local checks; restored only clean task-owned source from HEAD and restricted transformation to class expressions, then reran typecheck/tests. No user edits were restored or overwritten. Fixed compound vertical buttons to natural height at their owning pages.
