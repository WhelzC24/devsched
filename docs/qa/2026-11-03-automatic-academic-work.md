# Unified course access and academic workflow verification

## Scope and environment

Local implementation of the approved November 1 plan, consolidated November 2.
The implementation starts after `4d56348`. Application commits through
`244d801` include roster-controlled joining, activation, automatic academic
boards, project assessment, grouping, sign-in visibility and assignment
follow-ups. The hosted backend and production frontend have not received this
feature rollout.

Tests used the isolated `devsched-agent-qa` Docker stack at
`http://127.0.0.1:55421`, a built frontend at `http://127.0.0.1:4192`, managed
Chromium through Playwright CLI, and Android 15 `DevSched_QA` through Mobile MCP
and ADB. No physical device was connected. Owned fixtures comprised an
instructor, two students, an administrator and two courses. External email
delivery stayed disabled. Activation mail was captured by the local inbox.
Runtime helpers, session data and credentials are ignored local files.

## Functional evidence

- Real local Auth, Edge Function and captured activation email verified a new
  account, required password setup, and continued into the intended course.
  Repeating activation preserved existing account credentials. Roster import
  added eligibility without copying enrollment, accounts or historical work.
- Class-code-first authenticated joining opened the exact approved course on
  desktop and native Android. Rejected eligibility and delayed/account-switched
  responses have regression coverage. Live external BISU Google consent and
  Workspace administration were outside isolated testing.
- Student assignment submission updated the simultaneously open instructor
  board to Needs Action once. Grade zero appeared in student Completed. Return,
  native resubmission and another zero grade preserved feedback and correct
  counts. A missing enrolled student kept the aggregate outstanding.
- Native student project submit, instructor return, student resubmit, instructor
  acceptance and native unsubmit updated the other session. History survived
  later transitions. A real two-connection PostgreSQL review/unsubmit race
  rejected the stale review without a deadlock or extra review event.
- Automatic grouping preview fit narrow and desktop layouts. Creation opened a
  created workspace and focused the results after dialog closure. Actual
  concurrent authenticated confirmations created one group set, rejected the
  stale competitor, and returned the same IDs for the winning retry. Existing
  memberships and instructors were excluded.
- Last successful sign-in used the existing Auth timestamp. Real successful,
  failed and token-refresh requests proved only the successful sign-in changed
  the persisted value. Authorization tests cover unrelated staff/students,
  reassignment, archive and unknown values. Final review found archived-only
  students could invalidate the whole timestamp request. `244d801` restricts the
  visible student scope to active handled courses and ignores late requests.
- Concurrent real PostgreSQL follow-up runs emitted one notification, and a
  repeated run emitted none. Database tests cover cutoff, missing/returned
  work, submission/grading suppression, current enrollment, recipient changes
  and email category opt-out. Board refresh sends no follow-up.
- Android native notification permission and subscription succeeded. The local
  `send-push` function delivered a student project notification and an instructor
  Assignment Follow-up notification, each reporting one delivery. Both appeared
  in the Android notification shade. Tapping the instructor summary reused the
  installed app and focused the exact assignment anchor, without horizontal
  overflow. Local webhook invocation was explicit because this isolated stack
  intentionally has no hosted push webhook trigger.
- The initial managed desktop Chromium context reported notification permission
  denied and displayed the blocked setting correctly. A headed context with
  permission granted explicitly logged that Chrome does not support Push API in
  incognito mode. A separate task-owned persistent managed Chromium profile
  accepted permission but did not complete subscription within the observation
  window. Positive desktop OS push delivery remains unverified. Android
  transport success does not establish desktop delivery.
- Installed standalone PWA had an active controlling service worker. After an
  online warm-up, stopping the frontend, disabling emulator Wi-Fi and mobile
  data, force-stopping Chrome and opening the home icon loaded the saved student
  dashboard. Native Tasks navigation showed saved coursework and an offline
  label. Offline personal create/edit synced exactly one edited task after
  connectivity returned. Both network settings were restored to enabled.
- An earlier cold launch reached unavailable account status with no admission
  cache. A subsequent online admission check populated the cache, and the full
  cold offline repeat passed. This observation has no established application
  root cause and no speculative source change. First-time offline admission
  without a prior confirmed active cache remains intentionally unavailable.
- Switching the installed app from student to instructor used real password
  authentication. The instructor's first-device welcome appeared. Teaching Work
  loaded, and a newly created instructor personal task moved to Completed through
  its manual editor. The student's personal task was absent.

## Visual, accessibility and performance evidence

Responsive roster, teaching-board, grouping-preview and sign-in-table checks
covered 360, 390, 768, 1024 and 1440 px without page-wide overflow. Screenshots
were inspected. The roster identity field, whole-card inherited underlining and
post-dialog result focus were corrected during implementation. Native Android
assignment/review, personal-task and notification-link surfaces were inspected.
The affected workflow was tested across student and instructor sessions. This
is not a repeat audit of every pre-existing admin feature.

Lighthouse MCP audited the built public join-course route with throttling.

| Mode | Performance | Accessibility | Best practices | LCP | CLS |
| --- | --- | --- | --- | --- | --- |
| Desktop | 64 | 100 | 100 | about 3.7 s | 0 |
| Mobile | 84 | 100 | 100 | about 3.7 s | 0 |

These are local public-route measurements. Authenticated portals and production
were not Lighthouse targets. Initial loading performance remains an improvement
area.

## Automated verification and review

The earlier full application run passed 931 tests in 152 files and all 22
portable database suites, TypeScript, lint, build and PWA checks. Contrast was
initially blocked by a missing managed Chromium executable. Installing the
required managed browser allowed every checked contrast pair to pass. The
archived-student correction then passed 17 affected tests, TypeScript and lint.
A November 3 resume check passed 37 auth, admission, workload and student tests.
Two default-concurrency resume runs each encountered a different timing failure
under machine contention. The isolated calendar suite passed all 32 tests. A
full rerun with process-local `VITEST_MAX_WORKERS=2` passed all 933 tests in 152
files. Application code, test timeouts and repository test configuration were
unchanged.
The complete bounded-worker `npm run gate` exited zero, including all 22 database
suites, TypeScript, lint, production build, PWA checks and every checked contrast
pair.

The configuration validator passed 11 skills and installer integration under
Git Bash, including the final rerun. An independent final implementation review reported one supported
finding, corrected in `244d801` and confirmed resolved by that reviewer. Required
CLI review covered the final task-owned documentation. Its corrections clarified
cron registration versus disabled generation, activation-link first-password
setup, and completed gate results versus pending acceptance items. Application
code review and final documentation review are separately scoped.
The final CLI documentation review reported no actionable defects.

## Rollout prerequisites and remaining boundaries

1. Apply the additive local-tested migrations in filename order, starting with
   `20261102010000_course_roster.sql` and ending with
   `20261103030000_assignment_followups.sql`. Preserve existing enrollments.
2. Deploy the matching `course-activation`, `course-lookup` and `send-push`
   functions and verify hosted Auth redirects, captured/approved activation mail
   delivery, function authentication and webhook configuration.
3. Publish the matching frontend only after its backend contracts are available.
   Coordinate the legacy joining cutover with the roster-aware endpoint by
   enabling `private.course_access_config.strict_joining` after preparing
   independent approved rosters. This also enforces roster checks on legacy RPCs
   and direct student enrollment writes. Verify
   real BISU Google continuation with an authorized external test identity.
4. Enable assignment follow-ups only during separately authorized hosted
   activation. Set the activation cutoff to the current rollout time, then
   enable the private configuration. The cron job is registered immediately and
   runs every 15 minutes, but emits no follow-ups while
   `private.assignment_followup_config.enabled` is false. The cutoff prevents
   historical deadline floods. Email remains independently
   opt-in, including its Assignment Follow-up category.
5. Verify hosted end-to-end cron/webhook/OS delivery and positive desktop push
   with an accepting browser. Local explicit function delivery does not prove
   hosted trigger configuration. Performance, ambiguous oral font-size feedback
   and un-reproduced general UI complaints remain separately tracked.

Publication, hosted activation and a full physical-phone acceptance run remain
separate from this local implementation evidence.

## Cleanup

The scoped cleanup helper removed owned courses and Auth users and deleted its
credential fixture file. Local outbound email and assignment follow-up settings
were verified disabled. Emulator networking was restored before shutdown.
Tool policy rejected removal of the verified task-owned persistent Chromium
profile, and Playwright CLI `delete-data` did not remove that custom directory.
It remains under the ignored QA workspace. Its test accounts have been deleted.
