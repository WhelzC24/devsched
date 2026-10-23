# Hostinger worker recovery verification

Scope: user chose to remain on Hostinger and authorized application-side
automation. No hosting/CDN setting, DNS, provider account or database was changed
for this feature. No messages, real-user edits or Google sign-in tests were run.
This is normal browser verification with bounded recovery, not removal of the
CDN policy or a claim that future interactive challenges can always run unseen.

## Design and safety

The original failure is a worker script request returning HTTP 403 with the
Hostinger browser-check HTML. An expired browser can still render its cached
app, so it never executes the foreground check that would renew verification.

`recoverCdnAccess` probes the network-only recovery document, confirms a 403
HTML challenge from `hcdn`, and loads that document in a same-origin frame. Its
standalone script signals readiness with an unpredictable per-attempt nonce.
The parent checks message origin, exact frame source and nonce before retrying
the real registration/update request. A successful ordinary fetch of sw.js is
not treated as proof that worker-script fetching succeeds; the CDN can classify
the two differently.

The main app does not navigate, clear storage, unregister a worker, change
offline queues or load another React/Auth app. Periodic/focus/reconnect checks
catch rejected promises and clean up listeners/timers. A ten-minute automatic
attempt cooldown and single in-flight attempt limit retries. Timeout/unavailable
automation offers one persistent Verify action. Its separate-tab completion
permits an immediate foreground retry; feedback clears after a healthy worker
check. The normal user-approved waiting-worker update/reload flow remains.

Recovery assets are excluded from precache and `/api` navigation fallback.
Origin cache headers mark them no-store. The production artifact verifier checks
that both files are emitted and excluded from the generated precache manifest.

## Live mechanism proof (before deployment)

In the existing production browser, only the test browser's `hcdn` cookie was
cleared to reproduce expiry; application storage was retained. Worker update
failed with 403. An initial ordinary fetch could return 200 even while the
actual update still failed, so that shortcut was rejected.

Waiting until the same-origin frame completed normal verification allowed the
real `registration.update()` to succeed. The proof used the existing `/api`
network navigation exclusion and existing SPA fallback. It did not deploy or
claim to test the new standalone assets in production. The production browser
was left on its auth page; no new production version was activated by this
feature implementation.

## Built-browser automation

Playwright MCP used isolated browser contexts against a temporary loopback
HTTP fixture serving the actual production build. The fixture returned 403 for
worker requests until its simulated normal verification completed, rather than
stubbing the recovery function. Its synthetic cookie is local to that fixture.

- Initial worker registration failed with 403. The real helper preflight/frame
  loaded, verification completed, and native worker registration succeeded.
- A delayed recovery-script response allowed entering text during recovery.
  At 390 px with dark preference/reduced motion, the entered email remained,
  the main document-load counter stayed at one, the frame was removed, and no
  horizontal overflow appeared. Desktop 1440 px recovery also completed.
- A never-completing challenge produced one automatic frame attempt, removed
  it at timeout, and offered Verify while the editing page stayed open.
- At 1024 px, the manual verification fallback opened the actual standalone
  page. Completing the fixture's verification and returning to the original
  tab retried native registration, cleared the notice and retained entered
  email text. The Verify action remained available until the healthy result.
  Popup request setup initially needed adjustment in the QA fixture because
  Playwright exposes some popup requests before their frame exists; that was
  not an application defect.
- No fake auth accounts/providers or production UI bypasses were added.
  The fixture and its cookies are not part of the product.

## Automated checks

Focused tests cover message spoofing, timeout/abort cleanup, offline behavior,
storage failure, cooldowns, concurrent requests, unrelated network errors,
initial registration, native recovered waiting workers, no automatic activation,
foreground/reconnect throttling, late callbacks, persistent manual feedback and
standalone-page messaging.

The full gate passed with 89 files / 538 tests, all seven database suites,
TypeScript/ESLint, build, design/PWA/contrast checks. Initial Codex review found
one actionable classification gap: an actual worker 403 could be stranded when
an ordinary probe succeeded. A failing regression reproduced the missing manual
action; the fix retains the original worker error and offers one manual action
for this case without automatically treating arbitrary HTML as a challenge.
All 35 focused recovery tests, TypeScript and affected ESLint checks then passed.
Follow-up `codex review --uncommitted` completed with no actionable defects;
the reviewer independently reran the 35 focused tests, TypeScript, production
build and PWA artifact verification. Live CDN/installed-device behavior was not
independently accepted by that review. Repository validation
passed, including installer integration and 18 checked skills. Existing design
lint retains three orphan-token warnings with zero errors.

## Lighthouse and device coverage

Lighthouse MCP against the normal local build's `/auth?view=signin` at port
4185 returned desktop performance 61, accessibility 100, best practices 100,
SEO 82; mobile 76/100/100/82. Desktop LCP 4.0 seconds/CLS 0.001; mobile LCP
4.1 seconds/CLS 0. These are local anonymous auth-page scores, not production
CDN acceptance or authenticated portal performance. Performance/SEO remain
existing follow-up opportunities.

Mobile MCP again reported no connected physical device, simulator or emulator.
Responsive tests do not establish installed-device behavior. No paid remote
device was allocated. No local Supabase mutations were necessary: the change
does not alter Auth, database or realtime behavior, and browser checks stayed
anonymous without submitting credentials.

Temporary fixture/preview servers were stopped and their browser contexts
closed. The original anonymous production browser completed normal foreground
verification again and its worker update succeeded. No test harness is shipped.

## Rollout boundary

This feature is not deployed until separately authorized. Publish both static
recovery assets with the frontend through the existing FTP workflow. Existing
clients stuck on older code need the already verified one-time network visit
to receive the new code; old code cannot acquire new recovery logic remotely.

After rollout, reproduce expiry in a dedicated browser and verify automatic
recovery, native update/acceptance, retained form/queued work, and the manual
fallback. If the hosting policy stops allowing framed verification, the
fallback remains necessary. The narrow administrator/support exception is
still the permanent way to remove that upstream dependency.
