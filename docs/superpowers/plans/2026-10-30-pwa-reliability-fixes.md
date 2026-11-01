# Remaining PWA reliability fixes

Approved scope: correct student sign-in routing, distinguish failed course loads
from empty accounts, repair stale icon caching, reuse notification windows,
improve initial loading and offer persistent storage for unsynced work.

Work in the existing Forest + Cream worktree; preserve unrelated skill edits.
Auth, Courses and worker/cache implementation are independent agent scopes.
Root owns storage/performance, integration, validation and local synchronization.
No backend, production configuration, email delivery, push/merge or deployment.

- [x] Auth: wait for refreshed profile/admission readiness, retain requested
  routes, keep pending/rejected access denied, make instructor application explicit.
- [x] Courses: persistent Retry/unavailable state, account+role saved snapshots,
  labelled stale data and revision-aware management reconciliation.
- [x] Icons/cache: version stable icon references, match those URLs in precache,
  revalidate stable files while retaining immutable generated /assets/ files.
- [x] Push clicks: normalize safe same-origin destinations including search/hash;
  focus exact match or navigate another app window, with safe failure fallback.
- [x] Durability: offer storage protection only for saved pending work and request
  permission only from its explicit button. Handle denial/missing API/errors;
  do not block saves or sync. Never queue announcements.
- [x] Startup: measure current build then defer authenticated workspace/status
  chunks from public intro; keep accessible route loading/error boundaries.
- [x] Consolidated application checks: regression RED/GREEN, unit suite, lint/build, PWA assets,
  contrast, public desktop/mobile Lighthouse, actual browser auth/course/offline
  checks and Android emulator if no physical device is connected.
- [x] Fresh scoped Codex review, small commits, fast-forward original local folder,
  rebuild local dist, remove owned QA fixtures and stop owned preview/emulator.

Review focus: delayed or failed profile refresh; cached course scope changes and
management revisions; query/hash targets and closed clients; versioned icons under
offline navigation; absent/denied storage APIs without unsolicited permission;
lazy-module error/loading boundaries on auth and protected routes.

Rulings: stable icon URLs require a new query version as well as revised headers,
since old immutable responses remain cached. Browser-provided persistence cannot
prevent deliberate site-data clearing or guarantee that a permission is granted.
Performance scores are local measurements, not a production guarantee. Final
review will target only task-owned commits, excluding unrelated user skill changes.

Baseline: local Lighthouse desktop63/mobile82; LCP3.9/3.8s, accessibility100,
best-practices100, SEO82. Entry218549 bytes. After lazy workspace/status split:
entry74087 bytes, desktop65/mobile84, LCP about3.7s, other scores unchanged.

Validation completed locally on 2026-11-01:

- Auth regression: initial unavailable profile, active admission and delayed
  profile reconciliation retain the requested student route. Pending/setup-required
  accounts remain denied. An ordinary sign-in resumes an already restored session
  after document navigation without another password submission. Explicit intro,
  signup, confirmation, recovery/callback and password-updated notice stay separate.
- Playwright CLI: six fresh Chromium contexts (three roles at 1440/390 px) passed
  password sign-in, correct portal and subsequent stored-session restoration. All
  mobile contexts delayed profile responses by 800 ms. No runtime errors. Student
  Account status did not expose an instructor form without an explicit request.
- Courses browser matrix: twelve combinations of role, viewport and theme passed
  populated, saved-data, no-cache unavailable and Retry states, without horizontal
  page overflow. No failed request was reported as an empty account.
- Full Vitest suite: 846 tests / 135 files passed. Final review added one recovery
  case; 29 affected App/boundary/storage/auth tests passed after that change.
  ESLint, TypeScript/Vite build, PWA assets and contrast checks passed.
- Calendar test repair: four existing cases implicitly displayed the current month
  while their task fixtures were fixed to October. November exposed the defect.
  Explicit October URLs now make these tests independent of the execution date;
  all 32 calendar tests pass. Application calendar behavior was not changed.
- Worker/cache: 13 actual-worker VM tests, nine Apache response-header probes and
  nine versioned-icon offline fetches passed. Stable icons revalidate; only hashed
  /assets/ paths retain immutable caching. Push icon uses an existing PNG.
- Storage: desktop/mobile, light/dark pending panels fit their viewports. No
  permission request occurred before clicking Protect saved changes. Denial was
  handled normally and offline reload retained the queued task. Android Chrome
  also passed password sign-in, welcome, dashboard/session resumption and an actual
  network-off task save/reload. On reconnection the pending panel cleared. Both
  Wi-Fi and mobile data were restored to their original enabled state.
- Startup budget: 74,087 bytes vs 218,549 before. The public introduction does not
  request authenticated AppShell or StatusSurfaceStack chunks. Final idle
  Lighthouse: performance 65 desktop / 84 mobile; LCP 3.73 / 3.72 s;
  accessibility and best practices 100 in both, SEO 82. A concurrent test/emulator
  audit scored 49 desktop; it is recorded as a loaded-machine measurement, not a
  comparable baseline. Further loading improvement remains possible.
- Fresh read-only review of ca146cc..fa8bd17 found one P2: a rejected lazy status
  chunk lacked an error boundary. Fixed in db5d20a. RED/GREEN regression and actual
  Chromium aborted-chunk verification confirm the workspace remains mounted and
  Reload is available. No other actionable review findings.
- Temporary fictional accounts, their course/project records and credential file
  were removed. Emulator origin was cleared and the owned emulator stopped. Local
  Supabase Docker services remain running. No hosted writes, email activation,
  push, PR, remote merge or deployment occurred.
- Original project folder was fast-forwarded through db5d20a and its production
  build regenerated. Unrelated skill removals/edits and untracked logo preserved.

Resolved configuration validation note: grilling was intentionally removed.
The validator does not require that specific skill; it checks every skill directory.
The QA worktree retained an empty grilling/agents directory after the removal.
Removing those empty directories resolved the failure without changing validator
rules. scripts/validate.sh now passes in both the original project and QA worktree:
11 skills checked, including a passing installer integration test.

Limits: native QA used an Android Chrome tab/emulator, not iOS or an installed
launcher update. Installed icon refresh and native push delivery were not proved.
The earlier intermittent Helium document reload could not be attributed to an
application reload call; Chromium and Android checks passed, and stored-session
resumption now covers document reloads without requiring a second sign-in.
Evidence is saved under ignored tmp/pwa-fixes-2026-11-01 in the original folder.

