# Coursework feedback verification

Status: implemented and verified locally with the coverage limits below. Hosted
migrations, scheduler activation, publication and deployment are not authorized
or performed by this implementation task.

## Implemented behavior

- Responsible instructors/admins edit published assignment instructions with
  revision checks and an Edited timestamp.
- Students submit text, private files, or both; supported documents/images have a
  five-file / 10 MiB-per-file limit, upload progress, cancellation and retry.
- Submissions and reviews use server-owned authorization and revisions. A lost
  create response cannot overwrite newer work. Graded work requires an explicit
  return before resubmission. Earlier feedback and score scales remain in history.
- Assignment gradesheets distinguish missing, submitted, returned, graded and
  zero scores; legacy unknown maxima are excluded from comparable totals.
- Staff can search and export authorized rows as formula-safe CSV; students see
  only their own scores. Mobile uses expandable student details.
- Private file cleanup retains metadata across assignment/account deletion and
  uses Storage API removal with expiry, token grace and retry leases.

## Automated evidence

- Original baseline: 600 tests / 97 files.
- Current review-fix gate: 630 tests / 106 files, all eleven DB scripts,
  TypeScript, ESLint, production build, design lint/tokens, PWA and contrast checks
  passed. The standard gate includes all three new coursework DB suites.
- Repository validation: installer integration and all 18 skills passed.
- Local Docker PostgreSQL instruction race: exactly one edit committed; the
  competing stale edit returned SQLSTATE 40001.
- Real local Supabase Auth/Storage: private upload, signed download, retry
  idempotency, cross-student denial, forged grade denial, instructor reassignment,
  removed enrollment and actual abandoned-object cleanup passed. Email sending
  remained disabled; no real users were emailed.

## Browser and physical device evidence

Local built target: `http://127.0.0.1:4176`; earlier development checks used port
4175 against the same isolated backend. These are local results, not production
acceptance.

- Instructor instruction edit/return, student actual signed PUT upload, instructor
  grading and two-way realtime score/submission refresh passed in separate
  Playwright sessions. CSV downloaded with the expected score/status data.
- Inspected desktop 1440 px and mobile 390 px screenshots in light/dark. No page
  horizontal overflow at 360, 768, 900 and 1100 px in the inspected workflow.
- Administrator course workspace and gradesheet loaded with both enrolled rows;
  administrator return-for-revision succeeded.
- Physical OPPO A3x, Android 15: a separate temporary local WebAPK launched in
  standalone mode. Touch navigation, instructions, attachment controls, score and
  review history displayed. Native document selection and a 39-byte synthetic PDF
  upload succeeded using the original file filter; server status was submitted
  and the attachment was visible after confirmation. The OS chooser's misleading
  Photos & videos label opens its document browser; no speculative filter change
  was shipped. Production's installed app was not modified.
- After reconnecting the same phone, instructor touch-save persisted edited
  instructions after reload. Returning work succeeded; a local student API
  resubmission reached the instructor phone without reload. The stale review
  guard required explicit reload/discard before a touch-save recorded 42/100.
  The student gradesheet row expanded by touch.
- The administrator signed into the same standalone local PWA and viewed the
  expanded 42/100 gradesheet without horizontal overflow. Touch export generated
  the expected three-line CSV. After restoring native download handling from
  automation interception, Android showed File downloaded; the saved CSV was
  read and verified against this fixture's student and score, then removed.
  The final admin screenshot was inspected. These are targeted coursework checks,
  not complete physical-device coverage of every instructor/admin feature.

Screenshots and command/review logs are in the Git-ignored plan workspace. The
temporary credential fixture was removed after cleanup. Test data was not
published as production records.

## Lighthouse MCP

Built sign-in target `/auth?view=signin`, throttled Lighthouse 13.5.0:

| Device | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 82 | 100 | 100 | 82 |
| Desktop | 63 | 100 | 100 | 82 |

LCP was about 3.9 s mobile / 3.7 s desktop; these are individual local measurements,
not sustained performance evidence. The MCP tool has no authenticated-session
input, so these scores cover sign-in only. Authenticated coursework layout,
dark-mode contrast and interaction were checked separately with browser/device
tools; do not attribute Lighthouse scores to the protected gradesheet.

## Review findings and corrections

Initial Codex review found draft loss during parent refresh and a maximum-points
lock that could be bypassed by returning graded work. The independent whole-change
review found stale review drafts, deletion-orphaned files and row-limit truncation.
Each received a reproducing regression and a verified fix: background refresh,
persistent scale locks, frozen review revisions, retained cleanup metadata and
deterministic pagination. Follow-up Codex review reported no actionable
regressions and confirmed 630 tests plus database suites. The independent reviewer
examined the original snapshot; the author verified the corrections rather than
claiming an additional independent re-review.

## Release conditions

Final instructor and administrator gradesheets were checked at 390 px with no
horizontal overflow; their screenshots were inspected. The retained local course,
private files and five temporary accounts were removed, and fixture credentials
were invalidated. After the phone reconnected, a fresh isolated fixture was used
for the instructor/admin checks above and also removed. Local sign-out completed;
the temporary test WebAPK was uninstalled; the synthetic PDF and verified CSV
were removed. The task's two reverse ports and one browser-debug forward were
removed. The mobile-mcp server's own connection was preserved. The production
WebAPK remained installed and unchanged; network settings were not changed.

Follow
[operations](coursework-operations.md) for separately authorized hosted migrations
and cleanup scheduling before publishing the frontend. Retain explicit limits on
physical-role coverage and authenticated Lighthouse coverage.

The final fresh admin login logged a local `audit_logs` insert 401. Login and the
coursework workflow succeeded; login-audit persistence is a separate unresolved
observation, not a passing coursework assertion or a fix included here.
