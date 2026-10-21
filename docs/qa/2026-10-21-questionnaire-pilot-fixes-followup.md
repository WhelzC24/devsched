# Questionnaire pilot fixes followup

The bounded local fixes and questionnaire corrections are implemented. This is not a full acceptance pass: rapid personal-task create/edit synchronization remains faulty, and several environment-dependent exercises are still untested.

## Scope and revisions

User approval on 2026-10-21 authorized local implementation of the previously planning-only document. Work is on `fix/questionnaire-pilot-corrections` in `C:/Users/WHLZCY/reactjs_projects/devsched-questionnaire-fixes`, based on `5ca1c637df479692f01da86b7603558f1fc52264`. Main-checkout user changes were preserved. No push, merge, deployment, schema, account-password or security-setting change was performed.

Source commits: `e0a326e` (truthful admin events), `d175170` (retained sync counts/wait feedback), `fa0c662` (preserved existing recovery tests), `d2f1d2d` (accessible recipients and landmark), `4a57c8d` (offline wording), `fdc9458` (retain live rows through browser-storage failure).

The local browser walkthrough used the production preview at `http://127.0.0.1:4191`. The first real update changed `/assets/index-CIbIzNAW.js` to `/assets/index-DqW7WpB8.js` in all three authenticated demo roles. Most live follow-up evidence applies to that latter asset and commit `4a57c8d`. The final storage-retention fix was regression-tested and built as `/assets/index-D4GQjDWd.js`; its final browser migration was not conclusively established. A later registration had a waiting update while the open client still reported the older asset. Do not describe all final source changes as deployed or browser-verified.

Existing deployment workflow evidence points to `7571ed16cb72179a0d852a669cf18db74064f834` (run 39443076137), but the production frontend was not positively fingerprinted. Local evidence does not establish the deployed revision.

## Implemented behavior and verification

| Correction | Evidence | Limit |
| --- | --- | --- |
| Admin recent-event list distinguishes loading, unavailable, fresh and saved | Seven rows retained on offline full reload, saved qualifier shown, reconnect restored fresh results; hook/component regression tests include empty/error/account switch | No new campus event published |
| Failed browser storage retains same-account live results | Review regression failed first, then passed with the shared resource-hook correction; account switch remains isolated | In-memory fallback cannot survive closing/reloading a session with unusable persistent storage |
| Sync feedback retains last-known pending work and explains long waits | Deferred hook tests; real project POST deliberately held beyond 10 seconds, waiting text visible and retry disabled; after release, instructor saw exactly one task | Injected latency verifies feedback, not the original intermittent delay's cause |
| Reset action names identify recipient | Eleven live reset controls had resolved recipient labels and no literal template syntax; duplicate/missing-name tests | No reset email sent |
| Project page has one main landmark | Instructor project context had one main; compositional shell test retained | Not a full screen-reader audit |
| Offline banner describes supported changes | 390px light/dark screenshots showed banner above bottom navigation with no horizontal overflow | Captures occurred during loading/update states; full mobile sync-panel coexistence remains to rehearse |
| Instructor material link and student opening | Material visible after 2511 ms; student opened Example Domain in another tab | Single demo activity, no performance guarantee |
| Genuine browser update | All three old clients displayed a real update prompt and loaded the new asset; course context remained | No native installation; task/assignment/schedule-specific preservation was not all exercised |

No browser page errors were recorded in the ordinary tested flows. Expected offline failures and cleanup behavior must not be treated as ordinary application success/failure signals.

## Remaining sync defect and next fix plan

The student created `QA Fix 20261021 Personal`, then immediately changed Medium to High. The UI showed High, but the saved update entered needs-attention with `Task changed or was deleted before this update could sync.` Cloud data remained Medium. The queued project create stayed pending behind the conflict, as ordered-queue safety requires.

The local update's base revision was `2026-10-21T01:50:26.877Z`; the inserted cloud row had `updated_at` equal to its creation time `2026-10-21 01:50:29.691747+00`. This is evidence of an optimistic revision reaching a later command, not proof of the exact interleaving. Refresh latest explicitly discarded the test edit and restored the authoritative row. The later project create was then synchronized once. No stale-write predicate was weakened.

Before another queue change:

1. Add a deterministic create-then-edit regression that pauses own-create acknowledgement/reconciliation while the edit is being enqueued. Assert the final confirmed priority, retained local edit, one create, and no spurious conflict.
2. Compare three falsifiable cases: enqueue after the own-write rebase scan; a caller retaining the optimistic task after acknowledgement; an actual external writer advancing the revision. Distinguish them with request and queue-boundary observations.
3. Fix only the demonstrated interleaving, preserving account generation, leases, ordered replay and server revision checks. Never silently adopt an arbitrary newer server revision to make a stale edit pass.
4. Cover account switch, two tabs, interrupted acknowledgement and genuine competing server edits. A real external conflict must still require explicit resolution.
5. Repeat the personal-then-project sequence and two-tab sequence at least 20 times in an isolated demo backend, then rerun the full gate and required review.

This defect remains open. The original intermittent queue/transport delay also remains undiagnosed. The approved plan explicitly permits the independently verified feedback correction while retaining that limitation; there is no claim that synchronization is fully fixed.

## Questionnaire artifacts

Files remain in `C:/Users/WHLZCY/Documents/Devsched/masterFile`:

- `DevSched_Student_Evaluation_Questionnaire.docx`: items 5 and 27 now concern task priority changes and course material links.
- `DevSched_Instructor_Evaluation_Questionnaire.docx`: items 5, 27 and 28 now concern material-link timing, opening and sharing.
- `DevSched_Administrator_Evaluation_Questionnaire.docx`: reviewed and rendered, byte-for-byte unchanged.
- `DevSched_Role_Rehearsal_Guide.docx`: three-page companion covering ordinary role tasks, offline/access checks, clipboard, devices, installation/removal, genuine updates, safe administrator exercises and untested-item notes.

All three questionnaires retain nine rated parts, five statements per part, 45 consecutively numbered statements, rating columns 5 to 1, proper profile checkbox glyphs, the supplied institutional formatting and no N/A scale. Header/media parts were verified byte-for-byte against backups. Backups are in `masterFile/backups/questionnaires-before-pilot-corrections-20261021-100251`.

Hidden Microsoft Word rendered all three five-page forms and the final three-page guide; every final page was visually inspected. The guide's blank overflow page and inherited student footer were corrected and rerendered. The packaged LibreOffice renderer is unavailable, so Word COM export plus bundled pypdfium2 PNG rendering provided equivalent visual QA. PDFs/PNGs remain temporary QA artifacts.

The original AI pilot documents, ratings and CSV were not rewritten. They contain 30 student, 29 instructor and 22 administrator ratings (81/135), with the rest blank. Those are historical rehearsal counts, not a new complete pilot or human participant data. [The per-item follow-up coverage](2026-10-21-questionnaire-followup-item-coverage.csv) maps all 135 current statements to historical evidence and remaining exercises. New follow-up observations do not fabricate participant ratings or a study mean. The priority-change exercise is a failed case, not a passing timing measurement. Instructor item 27 has a prepared link; its opening must still be repeated in that role.

## Lighthouse MCP

Target: `http://127.0.0.1:4191/auth`, local production preview, Lighthouse 13.5.0 / HeadlessChrome 151. Three sequential runs per mobile and desktop mode used `throttling: true`, between 02:00 and 02:05 UTC on the `4a57c8d` build, before the final review-fix build completed. No signed-in dashboard or final storage-fix build audit is claimed. The connector exposes summary scores/metrics; explicit cache-reset controls and failed-audit detail are unavailable, so strict cold-cache equivalence is unverified.

| Mode/run | Performance | LCP ms | TBT ms |
| --- | ---: | ---: | ---: |
| Mobile 1 | 67 | 4028.38 | 512 |
| Mobile 2 | 80 | 3814.31 | 180.5 |
| Mobile 3 | 81 | 3764.47 | 163.5 |
| Mobile median | 80 | 3814.31 | 180.5 |
| Desktop 1 | 60 | 3793.38 | 149.5 |
| Desktop 2 | 60 | 3780.18 | 136.5 |
| Desktop 3 | 58 | 3807.77 | 172 |
| Desktop median | 60 | 3793.38 | 149.5 |

All six returned Accessibility 100, Best Practices 100, SEO 82 and CLS 0. The experimental Agentic Browsing category returned 50. Public automated accessibility scores do not establish authenticated accessibility. These measurements show an ongoing loading-performance opportunity, not a proven source cause. No speculative optimization or private-page indexability change was made. Audit-detail collection and final-build repetition remain acceptance work.

## Gates and review

`npm run gate` passed after `fdc9458`'s source changes: TypeScript, ESLint, 77 test files / 443 tests, six database regression suites, production build, design checks, PWA checks and light/dark contrast. Three existing non-failing design-token warnings and Node experimental localStorage warnings remain. Focused review-regression tests passed 17 tests across three suites.

The required `codex review --uncommitted` successfully reviewed the storage-retention correction after the gate and reported no actionable defects, also running 13 relevant tests and ESLint. A fresh whole-branch reviewer found that storage defect; it was reproduced RED, fixed and verified GREEN. Native `codex review --base 5ca1c637df479692f01da86b7603558f1fc52264` failed repeatedly with `The directory name is invalid. (os error 267)`, including with explicit `-C`; do not claim that optional branch-range invocation passed. The independent whole-branch review and required uncommitted review are distinct evidence, not a claim that the failed invocation succeeded.

## Remaining environment-dependent acceptance

No demo-only backend, Docker/Podman runtime or captured inbox is available. CSV import, campus event mutation, audience broadcast/exclusion, disposable account modification and real reset-email completion remain blocked. No real-user recipients or account credentials were changed. Native PWA install/open/remove, physical second-device sign-in, ordinary OS clipboard paste, screen-reader testing, complete role rehearsal and all item-specific update preservation checks remain unassessed. The guide gives concrete procedures for completing them.

## Fixture cleanup

Fixture course `e12b97cf-45a9-4f31-8678-ee7a964a9316`, project `fcc41e1b-39c3-44af-b56e-89027fab1f1d`, personal task `154a8975-f234-4d4c-bdb7-dc80d29fc25f`, project task `2b16e264-03a7-4524-a83f-2719b528e541` and material used the `QA Fix 20261021` prefix. Exact identities were checked before deletion. The test conflict was explicitly resolved, the delayed project request released, its route removed, and no task-owned pending mutations remained before cleanup. Both role pages were moved away from deleted project/course screens.

Scoped cleanup removed the course, project, two tasks, material, demo enrollment and two attributable notifications (`f88e39b9-4253-42dd-9e13-b9b53647070a`, `e7412377-478c-4f6f-9d06-110445d0b655`). A final database query returned zero matching courses, projects, tasks, materials, enrollments, posts, comments and notifications. Real academic records, accounts, existing campus events and normal sign-in audit records were preserved.

All three test roles signed out afterward. Opening the recorded private project or administrator route redirected to `/auth`. The test browser recorded no page errors.
