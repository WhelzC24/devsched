# Forest + Cream redesign acceptance

Status: local implementation and final review verified; closed on 2026-10-30. Local branch
`feat/forest-cream-redesign`; no redesign publication/deployment authorized.
Tasks1-11 committed through `e291d1a`; recovery/retirement committed as
`98cef3f`, followed by the reviewed schedule-order/short-viewport correction.

## Scope and evidence

All three account roles retain their authority and domain workflows. Detailed
phase evidence is in [the inventory](2026-10-28-redesign-inventory.md). That
record covers real isolated local Supabase auth, realtime, assignments, uploads,
grading, course lifecycle, project tasks/comments/chat, submission/unsubmission,
role denials, guidance, preferences and resource cleanup.

Final integration removed Bootstrap, Popper, Sass, old font packages and the
retired DevTools audit client after consumer checks. Shared components now use
locally owned shadcn/Radix controls, prefixed Tailwind and self-hosted Inter.
The retained root `data-bs-theme` selector is application state, not Bootstrap.

## Automated gates

- Final `npm run gate`:805 tests/132 files, TypeScript, ESLint, all16 database
  scripts, production build, PWA asset regressions/verification and contrast pass.
- `scripts/validate.sh`: passes,18 reusable skills and installer integration.
- `verify:design`: actual shared React controls in light/dark and desktop/mobile
  pass layout, touch-target, typography and selection assertions.
- Contrast checks all compiled CSS with14 text pairs,4 essential UI pairs and
 18 actual button normal/hover/focus states per theme. Light primary hover
 initially failed4.46:1;90% primary hover now passes.
- Final source review found missing skip-link positioning, a leftover responsive
 notification class and invisible prompt icons. Browser reproduction observed
 static/unhidden skip link, display:none prompt and equal foreground/background;
 fixes show fixed/hidden-until-focused link, desktop flex prompt and white icon
 on forest background. Final affected tests/build pass.

## Browser and device checks

- After dependency removal, task pages fit320/390/900/1440px for Student,
 Instructor and Admin; Inter active and no legacy stylesheet.
- Actual Help install invitation: app viewport bottom681px, prompt top697.75px,
 measured clearance219px. Persistent prompts no longer cover page actions.
- Real student offline create saved locally with1 pending change, then drained
 on reconnect. Fixture task deletion completed through the normal confirmation.
- Android15/API35 Pixel6 emulator `DevSched_QA`, using Mobile MCP and ADB/CDP.
 No physical device connected. Browser service worker activated and controls
 the fresh QA tab after bypass was disabled. Manifest id/start_url remain `/`;
 canonical any/maskable/monochrome icons are present. Native launcher icon
 installation succeeded. The installed standalone app loaded the prior cached
 revision, displayed a real waiting-worker update, accepted Reload and activated
 the new assets without a repeated notice after another reload. Skip link
 corrected, no page overflow. An offline reload of the installed task page
 loaded from cache with the explicit offline notice; connection restored.
- Mobile hierarchy sometimes omits Chrome web nodes; fresh screenshots and
 coordinates are used only for missing nodes, with CDP geometry supplemental.

## Lighthouse MCP

Target local production preview: `/` redirects to `/auth?view=intro`. Desktop:
performance54, accessibility100, best practices100, SEO82; FCP3.3s, LCP3.9s,
TBT220ms, CLS0. Mobile `/auth?view=intro`: performance79, accessibility100,
best practices100, SEO82; FCP3.3s, LCP4.0s, TBT150ms, CLS0. These are local
throttled runs during verification load, not production or authenticated-role
performance claims. Authenticated workflows are checked through actual sessions.
Load-time performance remains an improvement opportunity.

## Final integration and review

The fresh whole-branch reviewer resumed the same review after a quota pause.
One Important finding: same-day dashboard events were limited before time
ordering. A12-event reversed-time fixture failed the earliest-five assertion;
the loader now orders by date, start time and stable id before limiting. The
regression and final805-test suite pass. No other actionable findings; no
second whole-branch reviewer commissioned.

A real conflict at390x420 exposed an oversized prompt stack (app47px vs64px
topbar). Capping the scrollable stack at35dvh leaves181px of app viewport,
147px status panel, no horizontal overflow. Conflict actions fit320/390/900px.
The390x420 task dialog is358px wide, scrolls internally, retains focus through
14 Tabs and cancels without creating a task. This is short-viewport coverage,
not an exhaustive native-keyboard/translated-text claim.

Real account switching: student offline edit conflicted with an isolated second
session's remote edit; its pending panel disappeared on sign-out. Signing in
as Instructor in the same browser showed neither old draft nor old conflict
controls. All3 fictional accounts, course/project/task records and credential
fixture were removed after checking zero owned Storage objects. Private browser
context closed; local email delivery remained disabled.

One fresh student login initially landed on account status; navigating to the
portal then completed welcome and loaded the workspace. Later instructor login
completed normally. Admission/auth routing was unchanged by this redesign; this
intermittent preexisting routing observation needs separate investigation.

## Delivery and coverage limits

Local project folder is synced on `feat/forest-cream-local`, preserving the
master ref and uncommitted skill/index/logo edits. `npm ci`, production build,
lint and PWA verification pass there. A final serial 2-worker run passes all
805 tests/132 files; the previously timed-out suites pass all57 tests in7.58s
without changing assertions/timeouts after concurrent dependency installation
ended. Repository validation passes11 current skills and installer integration.

No redesign push,
PR, merge or hosted deployment is authorized or performed. User-owned master
skill changes remain separate and uncommitted.

Android launcher icon shows the canonical forest calendar/nodes mark. Physical
device/iOS coverage and OS icon refresh on previous production installations
remain unproven. The emulator was available for installed update/offline proof;
it was disconnected at the final resumption, so that unchanged evidence was
reused. Lighthouse is a local public-page check, not proof of authenticated
production performance. No hosted backend behavior changed.

Dependency installation reports15 advisories (7 low,4 moderate,4 high). No
forced dependency updates were included in this visual migration; these need
separate dependency triage. No deferred redesign minor findings were reported
by the final reviewer.

Implementation decisions are retained in
[the decision record](2026-10-28-forest-cream-decisions.md). The ignored QA ledger
and sync backups are retained because they include recovery copies of user
files; no broad scratch deletion was performed.
