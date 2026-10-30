# Remaining PWA reliability fixes

Approved scope: correct student sign-in routing, distinguish failed course loads
from empty accounts, repair stale icon caching, reuse notification windows,
improve initial loading and offer persistent storage for unsynced work.

Work in the existing Forest + Cream worktree; preserve unrelated skill edits.
Auth, Courses and worker/cache implementation are independent agent scopes.
Root owns storage/performance, integration, validation and local synchronization.
No backend, production configuration, email delivery, push/merge or deployment.

- [ ] Auth: wait for refreshed profile/admission readiness, retain requested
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
- [ ] Consolidated checks: regression RED/GREEN, unit suite, lint/build, PWA assets,
  contrast, public desktop/mobile Lighthouse, actual browser auth/course/offline
  checks and Android emulator if no physical device is connected.
- [ ] Fresh scoped Codex review, small commits, fast-forward original local folder,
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

Validation ledger to be completed after consolidated verification.
