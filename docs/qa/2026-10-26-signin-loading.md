# Sign-in loading visibility

The sign-in overlay initially rendered at opacity 0, then faded to 0.97 over
500ms after a requestAnimationFrame. A real local sign-in measured opacity 0.093
while authentication was pending, making fast sign-ins appear to have no loader.
The overlay now renders fully opaque immediately. The existing auth-state
handoff remains unchanged; no artificial wait was added.

## Verification

- Regression test failed before the fix (expected opacity 1, received 0).
- Four focused suites pass: 35 tests, including continued loading while the
  signed-in profile has not reached app auth state. Production build and lint pass.
- Fresh `codex review --uncommitted` exited 0 without actionable findings.
- Built browser checks at 1440x900 and 390x900 held the password request,
  confirmed immediate opacity 1 and full-viewport pointer coverage, then released
  the request. Real local authentication reached Welcome and removed the loader.
  The narrow check used reduced motion. Screenshots were visually inspected.
- Mobile MCP found no physical device. The existing Android 15 emulator was
  started, checked through Mobile MCP and Chrome CDP, and authenticated against
  local Supabase. At 412px the loader was opaque, covered the viewport, had no
  horizontal overflow, and disappeared after reaching Welcome. The emulator's
  System UI ANR dialog interrupted native screenshot inspection; this limits
  native visual evidence and is not an application error.
- Lighthouse MCP, local `/auth?view=signin`, mobile: accessibility 100 and best
  practices 100. This checks the idle sign-in page, not the held-request overlay;
  performance and SEO were not rerun for this small visibility change.
- Isolated Docker backend only; one disposable confirmed fictional student,
  outbound email disabled. No production sign-in or real-user email.

Changes are local and unpublished. Physical installed-PWA coverage is unavailable.
