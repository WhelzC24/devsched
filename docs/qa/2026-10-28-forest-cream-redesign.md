# Forest + Cream redesign acceptance

Status: final acceptance in progress on 2026-10-29. Local branch
`feat/forest-cream-redesign`; no redesign publication/deployment authorized.
Tasks1-11 committed through `e291d1a`; final recovery/retirement changes pending.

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

- Full `npm run gate`:804 tests/131 files, TypeScript, ESLint, all16 database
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
 on reconnect. Fixture task deletion issued through the normal confirmation.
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

## Remaining acceptance

Fresh whole-branch review, final account-isolation/conflict/keyboard checks,
fixture cleanup and preserving local checkout sync remain. Android launcher
icon shows the canonical forest calendar/nodes mark. OS icon-cache refresh on
previous production installations and physical-device/iOS coverage are not
proven by the local emulator run.
No hosted database or production behavior was changed by this redesign.
