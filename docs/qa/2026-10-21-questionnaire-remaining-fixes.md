# Remaining questionnaire fixes and acceptance evidence

Work continued in `fix/questionnaire-pilot-corrections`, after base `4f47e6c`. These are local fictional-account checks, not thesis respondent ratings or production acceptance. No questionnaires, live academic rows, production Auth configuration or real passwords were changed.

## Implemented changes

| Commit | Change |
| --- | --- |
| `52c7862` | Recipient-independent recovery confirmation route and matching email template. Normal sign-in stays PKCE. |
| `7c81ca9` | Accepted updates reload after controller changes, including activation by another tab and acceptance after activation. |
| `bb989a5` | Course/history load errors show unavailable states instead of false missing/empty records. |
| `8ba7c78` | Pending work retries automatically after temporary contention/failure; conflicted ordered queues still wait for resolution. |
| `39cc3b3` | Offline lazy page-code failures recover after reconnect, including Chromium, Firefox and Safari messages. |
| `d6c4bff` | Push registration verifies account ownership and server writes, reports save errors, and revokes this device subscription on account departure. |

The additional route-error recovery change handles lazy page-code downloads that fail while offline. React caches a rejected lazy import, so retrying only the render repeats the failure. The boundary now explains offline unavailability, reloads once on reconnect or explicit online retry, and retains in-page retry for ordinary render errors. Chromium, Firefox and Safari message variants have regression cases. Browser message references: [WebKit](https://bugs.webkit.org/show_bug.cgi?id=270357), [Mozilla](https://bugzilla.mozilla.org/show_bug.cgi?id=1573262).

## Observed acceptance

- Administrator requested a reset for local Student B in browser A. Fresh browser B opened the template link, confirmed the single-use recovery credential, changed the password, and returned to sign-in. New password accepted, old rejected, reused link rejected. Administrator identity remained unchanged. The token fragment was removed from the confirmation route. Existing same-browser recovery and external Gmail delivery evidence remain separate passing checks.
- The initial rename-only generated update fixture was invalidated for full post-update behavior: lazy chunks still imported the original entry and could initialize the app twice. A corrected fixture preserved the entry URL, changed its revision, and added an observable marker. The installed student app accepted genuine Reload; a normal second tab accepted its stale prompt after activation. Both loaded the marker, kept the saved task/account and had no waiting worker. A lazy-loaded Preferences page worked with no page errors. The original source entry/index/worker were restored and the obsolete renamed fixture removed. This verifies update handoff, not a different business feature release.
- Actual administrator offline reload showed unavailable history and no false empty-history text; reconnect restored the existing broadcast. Screenshot inspected visually. Course offline reload also exposed a lazy-import failure; after the boundary change it showed unavailable/offline and recovered on reconnect with no false not-found state.
- Continuous task run held the actual server create response, queued an immediate High-priority edit, released the response, and received a successful PATCH. Server High priority confirmed. With a competing Web Lock held, a later Low-priority edit stayed pending; releasing the lock led to automatic PATCH in approximately 5,040 ms without clicking Sync now, and Low survived reload. A real server revision change while an offline Critical edit was queued still produced needs-attention and retained server Medium priority. The rejected local change was discarded. Three fixtures from failed selector/instrumentation attempts were removed through the task UI; those attempts are not counted as passes.
- Added fictional other-instructor account could not read another instructor's private course posts, materials, tasks or assignment submissions; the assigned instructor positive control saw them. This is bounded RLS evidence, not a full security audit.
- A real Microsoft Excel workbook exported the schedule CSV. Administrator UI imported one event, zero skipped; database fields matched title/type/date/times/location/description.
- A normal task-owned Helium profile installed via the browser PWA protocol and launched a standalone window with the existing student signed in. Saved tasks were visible. After the corrected update, the installed app also showed instructor assignment/materials/submission grade data and administrator broadcast history. It signed out, uninstalled through the protocol and rejected a subsequent launch. This is desktop protocol evidence; complete role mutations in installed mode remain incomplete.
- User enabled Android Chrome OS notifications manually; permission persisted across restart. An existing endpoint belonged to Student B while Student A's preference appeared enabled. The fix created a new A-owned endpoint. With Chrome backgrounded, the local authenticated handler sent one notification, the Android shade showed its matching title/body, and tapping returned to Preferences under A. Opt-out removed the subscription and caused the next request to skip delivery. Re-enable/sign-out revoked the endpoint; the next request pruned it. B's old endpoint was also pruned. All sends targeted fictional local accounts; the production trigger stayed excluded. The QA-only bundled dependency harness initially lacked Buffer; explicit Node imports corrected that harness. Canonical edge-function source was unchanged.

## Rollout and remaining limits

The recovery fix needs the frontend route and [matching Auth email template](recovery-email-template.md) published together. HTML committed here has not been applied to the hosted project. Local test Auth was restored to Mailpit afterward. Live expiry configuration, production redirects and production email configuration were not changed or validated.

The prior automatic approval rejection of the command opening Android notification settings was not bypassed. The user enabled permission manually. Android OS delivery/click/opt-out/sign-out cleanup now have passing emulator evidence; physical-device and production push remain unverified.

Human learnability, independence and satisfaction still need actual BISU respondents. Physical-device coverage, complete installed-PWA role mutations/offline behavior and sustained performance/availability remain outside completed evidence. No numeric respondent answers were invented.

## Validation and artifacts

The final `npm run gate` passed: 82 test files, 466 tests, TypeScript, ESLint, database checks, build, design tokens, PWA and contrast checks. Configuration/installer validation passed earlier for unchanged configuration. The first push review was interrupted by a usage limit; the resumed `codex review --uncommitted` completed with no actionable findings. Earlier boundary review identified unsupported Safari/Firefox variants; reproducing tests failed before the variants were added and then passed.

The after-fix matrix has exactly 135 unchanged questionnaire statements: 80 PASS, 31 PARTIAL, 24 HUMAN, zero unresolved ISSUE/BLOCKED entries. PASS is bounded functional evidence, not a Likert answer or a claim that all platform acceptance is complete. Baseline statuses remain in a separate column. All three questionnaire file hashes remain unchanged.

Machine-local evidence is under `%LOCALAPPDATA%/DevSchedQA/`: `logs/remaining-fixes-runtime-evidence.json`, `logs/cross-browser-recovery-credentials.json`, `logs/other-instructor-isolation.json`, `logs/offline-history-fixed.png`, `logs/update-fixture-stage.json`, gate/review logs, and the follow-up questionnaire matrix. No credential files are included in this repository.

Final Lighthouse MCP results and public-page performance limits are recorded in the local follow-up report and final audit artifacts. The connector was not exposed after restart; its installed stdio server was invoked directly via MCP. The first invocation lacked a detected Chrome path; the task-scoped CHROME_PATH pointed to the installed Helium executable. Authenticated pages were not audited; automated accessibility is not a full accessibility pass.

Final public `/auth` Lighthouse MCP scores (desktop/mobile, throttling on): performance 59/81, accessibility 100/100, best practices 100/100, SEO 82/82. First contentful paint was about 3.1 s and largest contentful paint about 3.8 s in both modes; total blocking time was 160/170 ms and layout shift approximately zero. Public-page performance remains a follow-up, not a passing speed guarantee. Neither authenticated Lighthouse coverage nor sustained-load checks were completed.

The source matrix is [2026-10-22-questionnaire-after-fixes.csv](2026-10-22-questionnaire-after-fixes.csv). Machine-local final results are in `REMAINING-FIXES-REPORT.md` and `questionnaire-test-matrix-after-fixes.csv`. Credentials were kept outside Git; the fictional Student A credential was rotated after testing and its old value rejected. Owned test sessions were signed out; the installed desktop test app was removed.

Android follow-up completed the native Chrome Install and launcher Add to home screen confirmations. DevSched opened from its home entry in `WebappActivity` without the browser address bar. Student sign-in and saved task reads passed. After closing/reopening Chrome, a genuine Reload prompt loaded the corrected fixture's visible `QA update B` marker while retaining the account and saved Medium-priority task. Source entry/worker restored afterward. Launcher Remove reported Item removed and the home entry disappeared; the local account had zero remaining Auth sessions. This is browser-backed standalone installation/update/home-entry removal, not a separately verified WebAPK package uninstall. Installed offline behavior, other Android role mutations and physical-device checks remain incomplete. Evidence: `logs/android-installed-pwa-evidence.json`.

Publication screenshots from the fictional local QA run: [truthful offline broadcast history](offline-history-fixed.png) and [Android OS push delivery](android-push-delivered.png). These show the tested questionnaire changes; unrelated calendar changes present in the earlier test checkout are excluded from the publication branch.

Publication CI initially found the new sync-panel waiting test importing a real Supabase client without environment configuration. The test now mocks that dependency consistently with the existing sync-panel suite; this changes test isolation only, not application behavior. The failure was reproduced locally without Supabase environment variables, then all seven focused tests passed with the mock.
