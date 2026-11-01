# Forest + Cream and PWA publication

The user authorized push and merge on 2026-11-01. This supersedes earlier
local-only delivery statements for the already-approved redesign and PWA fixes.
Target: master. No database migration or workflow change is part of this branch.
User-owned uncommitted skill changes and the untracked source logo are excluded.

## Evidence

- Final original-folder `npx vitest run --maxWorkers=2`: 847 tests, 135 files, pass.
- Production build, ESLint, PWA assets and contrast: pass. Configuration validation:
  11 skills plus installer integration pass after empty removed-skill directories
  were cleaned from the QA worktree.
- Prior complete database gate: all 16 scripts pass; unchanged database/service
  contracts reuse that evidence. No hosted backend writes are needed.
- Existing whole-redesign Codex review, scoped UI-fix Codex review, and independent
  PWA review cover the committed application diff. The PWA review's status-chunk
  recovery finding was fixed and verified with RED/GREEN and an actual blocked
  Chromium chunk request. No actionable finding remains.
- Desktop/mobile role sign-in and stored-session restoration, saved/unavailable
  courses, offline edits/reload/reconnect, two-theme layout and Android Chrome
  checks are recorded in the linked evidence below. Temporary test data removed.

## Representative local screenshots

![Student mobile dashboard](screenshots/2026-11-01/student-mobile.png)

![Instructor desktop dashboard](screenshots/2026-11-01/instructor-desktop.png)

## Records and limits

- [Redesign acceptance](2026-10-28-forest-cream-redesign.md)
- [Five UI fixes](../superpowers/plans/2026-10-30-ui-layout-fixes.md)
- [PWA fixes](../superpowers/plans/2026-10-30-pwa-reliability-fixes.md)

Local Lighthouse: performance 65 desktop / 84 mobile, LCP about 3.7 seconds;
accessibility and best practices 100. These are local public-page measurements.
Existing-install launcher icon refresh, iOS and native push delivery were not
re-proved. Dependency advisories remain for separate triage, without forced
upgrades. PR checks and the existing automatic FTP deployment must be observed
for the actual published commit; local checks do not establish deployment success.

## CI configuration correction

Initial PR CI passed lint and all 847 tests, then failed the separate root
`npx tsc --noEmit` command because TypeScript 6 deprecated `baseUrl`.
The solution build had passed because the app config suppressed that deprecation.
Removed `baseUrl` from root and app configs; the existing `@/*` mapping already
uses `./src/*`, so resolution remains relative to the config location. Verified
both the exact CI typecheck and production solution build without suppressing
that root error. Workflow commands remain unchanged.
