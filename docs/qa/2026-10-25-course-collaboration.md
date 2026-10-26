# Course collaboration implementation evidence

Local implementation on `feat/course-collaboration` is complete, based on
`c2c97a3`. The dated phases below describe local evidence. A separately authorized
[hosted rollout](2026-10-26-hosted-collaboration-rollout.md) followed on 2026-10-26.

## Phase 1: focused workspace navigation

- Baseline: 630 tests / 106 files. Navigation changes: 638 tests / 107 files pass;
  TypeScript, affected ESLint and the production build also pass.
- Course navigation regressions were observed failing before implementation.
  Project section/draft regressions likewise failed before the project layout.
  A Grades-to-assignment regression failed and then passed with scoped navigation.
- Local built target `http://127.0.0.1:4177` uses the isolated Docker Supabase API
  on port 55421. Dedicated synthetic accounts/course/group are retained in the
  ignored plan workspace for later phases; local email delivery is disabled.
- Student, instructor and admin course categories and student project categories
  were exercised with Playwright. Assignment/review, project task and comment
  drafts survive category switches. Legacy assignment links and score links open
  Assignments; the board and project comments are separate focused sections.
- Inspected desktop and mobile screenshots. Student widths 360/390/768/900/1100
  had no page horizontal overflow. Instructor desktop 1440/mobile390 and admin
  mobile390/dark were inspected. A narrow-label visual failure was corrected by
  reserving mobile button width for text/counts; Assignments occupies one text
  line at360. Desktop retains icons. Header/sidebar/global navigation remain
  distinct. Late screenshots wait for the selected panel and disable finite
  animations rather than capturing a transition frame.
- mobile-mcp reports the physical OPPO A3x connected. Native installed-PWA checks
  for the new collaboration scope remain part of the final acceptance phase.

## Phase 2: exact-item creation navigation

- Creation uses the returned/stable record ID rather than matching titles. The
  shared consumer waits for rendered content and dialog closure, focuses once,
  and highlights for 1.5 seconds; it respects reduced motion and rejects late
  route/account completions. Tall cards align their beginning below fixed chrome.
- Built local browser checks covered personal tasks/projects, course creation,
  posts/materials/assignments, project tasks/comments/announcements, group project
  redirects, individual-batch result links, administrative notices and CSV imports.
  The inspected desktop/mobile destinations had no horizontal overflow. Pending
  local task publication and subsequent search changes have regression coverage.
- Fault injection accepted a course post on the server, then dropped its response.
  Automatic confirmation found one record. When confirmation reads also failed,
  a manual retry retained the ID, produced one record and focused it at 360px.
  A tall assignment initially focused above the viewport; the regression now
  aligns its heading inside the visible area.
- Direct inserts confirm ambiguous responses with authorized ID reads; they never
  upsert an original payload over newer remote edits. Bulk confirmations are
  chunked to avoid URL/row limits. The new local-only creation-receipt migration
  makes group/individual project RPC retries return the original IDs and checks
  current active-account/course authority before receipt access.
- PGlite and actual isolated PostgreSQL checks cover retries, changed requests,
  preserved newer data, concurrent group creation, individual batches and lost
  responses. The first Codex review found an unrelated roster update changing a
  group retry key. A component regression reproduced it; the key now contains
  only actual submitted fields. Follow-up Codex review found no actionable regressions.
- Current phone check: ADB and mobile-mcp both report no connected device. The
  requested Docker fallback cannot map `/dev/kvm` because it is absent from the
  Docker VM. No host virtualization settings were changed and no paid cloud
  device was allocated. Installed-PWA coverage remains pending.

### Creation-flow inventory

| Flow | Saved identity | Destination |
| --- | --- | --- |
| Instructor/admin course | Retained client UUID | Course heading |
| Personal project | Retained client UUID, no INSERT return representation | Project heading |
| Course group project | Retained operation UUID, server receipt project UUID | Project heading |
| Course individual batch | Retained operation UUID, ordered server UUIDs | One summary with exact workspace links |
| Personal task / published local draft | Existing command result / stable draft UUID | Task board, exact task filter |
| Course post, material, assignment | Retained client UUID | Owning category and exact card |
| Project task/comment | Existing local command result; retained UUID for online fallback | Board/Comments exact record |
| Project announcement | Retained client UUID | Announcements exact card |
| Class/campus event | Retained client UUID | Created date, day view, exact entry |
| Calendar quick task | Existing task command result | Calendar day and exact entry |
| Admin schedule CSV | Retained per-row UUIDs | One import summary and exact calendar links |
| Admin general notice | Retained client UUID, one shared notification | Exact broadcast history row |

Auth, enrollment, approval, roster transfers, upload staging and background
notification/activity inserts are outside content-creation reveal scope.

The phase-2 full local gate passes: 659 tests / 111 files, TypeScript, ESLint,
database suites, build, design/token checks, PWA verification and contrast.
Repository validation also passes. In a local browser offline check, a project
task focused immediately, then synchronized under the same UUID; the database
and a reload each showed one record. A new off-month instructor class opened its
January 15, 2027 day and exact entry at 360px without page overflow.

## Phase 3: project submission authority

Backend implementation is locally verified; frontend controls are the next phase.

- Submission state/revision is separate from legacy project status and deadlines.
  Current active student leadership/ownership, current enrollment and unarchived
  active work are required. Ambiguous legacy owner/manager candidates fail closed.
- PostgreSQL serializes task and roster mutations with transitions on the parent
  project. Submitted task creates, edits, movement and deletion are denied; parent
  deletion still cascades. Course assignments and personal tasks stay independent.
  Direct authenticated submission-column writes and history writes are denied.
- Retry history records one transition/activity per project/operation. Changed
  payload/actor reuse fails; an old retry returns the current state alongside its
  original outcome and cannot undo a newer transition.
- PGlite tests cover roles, cancelled-only/empty/open readiness, more than1,000
  completed tasks, current enrollment/leadership, retry/revision rules, private
  history, metadata protection and authorized parent deletion.
- Actual isolated Docker PostgreSQL checks demonstrate blocked competing sessions
  with `pg_blocking_pids` before releasing the lock holder. Task-before-submit,
  submit-before-task, enrollment removal and leadership reassignment maintain the
  required state. Concurrent transitions produce one success and HTTP409; lost
  responses preserve one event per operation. Comments and instructor announcements
  remain writable while submitted. Dedicated test users/records are removed.
- The real database caught the existing activity action constraint missing the new
  actions. Tests now load that constraint and the migration retains prior actions.
  Stale revisions use PT409, avoiding PostgREST14's retries of custom40001 errors.
- Review regressions cover trusted Auth-account cleanup of authored tasks and
  assignee SET NULL actions. Narrow nested-FK exceptions require the Auth/profile
  parent to be gone; assignee cleanup permits only assignment/timestamp changes.
  Direct submitted-task writes remain blocked. Actual local Auth deletion covers
  both paths while its submitted course project survives.
- The existing activity-insert policy was reproduced in the DB fixture. Direct
  member inserts of submitted/unsubmitted actions now fail a restrictive policy;
  authorized RPCs still create the canonical activity and history. Both PGlite
  and actual local HTTP tests confirm this protection.
- Only the isolated local backend has received60000. Hosted activation, remaining
  frontend controls/offline reconciliation and final whole-branch acceptance remain
  separate. The backend full gate passed; affected DB checks were rerun after the
  cascade/audit fixes and the follow-up Codex review is clean.

## Lighthouse MCP

Built sign-in `/auth?view=signin`, default throttling, Lighthouse13.5.0:

| Mode | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 82 | 100 | 100 | 82 |
| Desktop | 63 | 100 | 100 | 82 |

LCP was about3.9s mobile and3.7s desktop. These scores cover sign-in, not protected
course/project workspaces; the MCP audit has no authenticated-session input.
Functional/screenshot checks above establish the inspected protected layouts.

## Remaining acceptance

Submission controls and local task reconciliation are verified below. Chat,
whole-workflow acceptance, final installed-device checks and fixture cleanup are
not yet complete. See the approved implementation plan and TASKS.md. Historical
task-status corrections are recorded separately in the task backlog audit.

Phase 2 Lighthouse repeat, same built sign-in target/default throttling:
mobile82/100/100/82 (LCP3.8s), desktop62/100/100/82 (LCP3.9s).
Authenticated workspaces are outside the Lighthouse MCP session capability.

An admin broadcast response was deliberately dropped after acceptance: one POST,
one shared history row and exact focus; both creation dialogs closed. Local
email delivery stayed disabled. The complete phase-2 follow-up Codex review is
clean; its targeted tests passed. Installed-device coverage remains unavailable.

## Submission controls and reconciliation (2026-10-26 local follow-up)

- Submitted is authoritative and separate from task completion; project summaries
  use All tasks closed for derived completion. Current student leader/individual
  owner controls are online-only. Instructor/member/admin monitoring has no
  submission authority. Comments and instructor announcements remain available.
- Exact server task counts drive confirmation. Pending work for this project's
  tasks blocks Submit, including queued deletions. Unsubmit remains available
  with rejected task edits, allowing the existing explicit retry/discard flow.
- Two browser sessions reproduced offline edits arriving after remote submission:
  server rejection preserved the local edit as needs-attention. Unsubmit followed
  by explicit retry saved it once and refreshed the second session.
- Fault injection found and fixed a client regression: a successful transition
  followed by failed refresh restored an old cached revision. Confirmed metadata
  now survives fallback, with an atomic cache patch preserving newer local task
  and comment drafts. Regression tests pass; six aborted real refresh requests
  left Submitted displayed and task creation locked.
- Real group and individual owner submit/unsubmit flows pass. Instructor/member
  sessions update without reload; administrator oversight displays Submitted and
  retains monitor-only controls. An open editor preserves its draft and becomes
  read-only during submission.
- Responsive inspection at 360, 390, 768, 900, 1100 and 1440 px found no page
  overflow. The narrow dark-theme confirmation and reduced-motion mode were
  inspected. Native dialog focus returns to Project submission. Browser chrome
  remains accessible through the native dialog's standard Tab behavior.
- With no physical device connected, reused the existing Windows DevSched_QA
  Android 15/API 35 emulator (WHPX), controlled through Mobile MCP/ADB. The
  current built app's update Reload loaded successfully. Touch Unsubmit and
  Submit confirmations fit the screen; both transitions updated desktop task
  permissions without desktop reload (a window marker survived). This is
  Android Chrome emulator coverage, not physical-device or installed-PWA proof.
- Full gate passed: 114 test files / 684 tests, TypeScript, ESLint, database
  suites, production build, design checks, PWA checks and contrast audit.
  Repository validation passed (18 skills plus installer integration).
  Codex review found no actionable regressions; its own 132 focused tests and
  TypeScript check passed. The independent whole-branch review remains Task 7.
- Lighthouse MCP on built `/auth?view=signin`, desktop/default throttling,
  version 13.5.0: performance46, accessibility100, best practices100, SEO82;
  LCP4.0s, blocking360ms, CLS0.002. The machine was under memory pressure.
  Earlier Task4 mobile audit: 82/100/100/82, LCP3.9s. Both audits cover public
  sign-in only; protected-workspace evidence comes from the functional checks.
- No hosted migrations, outbound email, publication or deployment occurred.
  Local fixtures remain for chat/final acceptance and will be removed at Task 7.

## Chat backend (local only, 2026-10-26)

- Added lazy course/group rooms, current-role/enrollment/member authorization,
  online message/reply/edit/tombstone operations, revision checks, per-account
  read/mute state, private reports and explicit moderator resolutions. Individual
  projects have no chat. Submitted projects retain discussion access; archived
  or inactive project chat is read-only.
- UUID operations retain identity through retries. Authorization precedes replay
  lookup; hashed receipts contain no message snapshots. Account locks enforce
  30 new sends per minute across rooms. Room locks serialize message sequences
  with commit order. Latest/older/reconnect reads use 50-row keyset pages.
- Read cursors are monotonic and bounded by committed room history. Edits and
  tombstones do not create unread messages. Mute suppresses category badges
  while the room's unread count remains available.
- Reports are private to their reporter and current room moderators. Deletion
  clears message bodies; reports retain metadata/reason, not a body snapshot.
  Moderators explicitly resolve Content removed. Reports support paired
  timestamp/UUID paging and a status filter, including an unresolved-case queue.
- Fresh database tests cover authority, inactive accounts, reassignment/removal,
  guessed IDs, retries after access loss, Unicode limits/whitespace, same-room
  replies, own revisions, quotas, paging and moderation privacy.
- Actual local Supabase HTTP/websocket tests cover concurrent room creation,
  duplicate/lost-response sends, stale HTTP409 edits, reconnect catch-up, live
  membership revocation, and cleared tombstones without old bodies. A held
  transaction proves later sends block before committing in sequence; a cursor
  cannot acknowledge an uncommitted message. Concurrent reads preserve the
  greatest cursor and mute.35 parallel sends accept30 and reject5; an already
  accepted retry at the limit is not charged again.
- Review found two actionable defects and both were reproduced before fixing:
  Realtime DELETE bypassed RLS and exposed the composite read-state participation
  key; read rows now use opaque UUID primary keys, and actual unrelated-subscriber
  deletion events contain only that ID. The original latest50 reports endpoint
  hid older cases; regression tests now traverse52 reports without duplication
  and expose remaining open cases after the first50 are resolved.
- Final gate:115 files /692 tests plus all database, build, lint, design, PWA and
  contrast checks. Repository validation:18 skills and installer integration.
  Follow-up Codex review is clean; its TypeScript, ESLint, DB and8 service tests
  also passed. Author-run HTTP/websocket evidence is separate from that review.
- Each integration run removed its own fictional users/course/projects. Admission
  enforcement was temporarily enabled for pending-account tests, then restored
  to its original local value. External email remained disabled. Older retained
  collaboration UI fixtures are still reserved for final acceptance.
- Migration70000 exists only in the dedicated local QA backend. It has NOT been
  applied to hosted Supabase. Chat UI/categories are not yet exposed. This phase
  does not establish chat mobile/installed-PWA UX; those checks follow the UI.
  No push/email job is created by the chat migration. Current public-sign-in
  Lighthouse results are unchanged from the submission follow-up above.

## Chat UI and installed-app verification (local only, 2026-10-26)

- Course/group Chat categories preserve other workspace panels and drafts.
  Individual projects expose no Chat, including a guessed chat URL. Comments
  remain separate, lasting project feedback; chat is quick coordination.
- Leader, member, instructor and admin browser sessions verified live course/group
  delivery, replies, own edits/deletes, private reports and moderation. Members
  have no foreign edit/delete or moderation controls. Reports remain open until
  explicit resolution; remote deletion clears the body in an already-open case.
- Hidden panels do not read messages. Muting suppresses the category badge.
  Arrivals while reading history retain position and expose Jump to latest even
  across category switches. A 50-to-67 message history expansion had no duplicate
  IDs and preserved the visible message anchor. Long-message read acknowledgments
  occur after reaching the end, rather than requiring the whole row to fit.
- Offline text stays unsent in the mounted session; reconnect does not send it.
  Chat bodies are not put into persistent offline queues or service-worker
  caches. Chat-only activity left fixture notification/email job counts unchanged.
- Live membership removal cleared private messages and an open edit draft. The
  exact original membership was restored; access returned without resurrecting
  the editor. Late requests cannot restore data after access loss.
- Review reproduced and fixed late-response access-loss races, stale moderation
  bodies and a missing hidden-arrival Jump indicator. Regression tests also
  cover stale revisions, successful-send focus and removed reply targets.
- Checked widths 360/390/768/900/1100/1440, a 4,000-code-point unbroken URL,
  light/dark themes and reduced motion. No page horizontal overflow was found.
  Student leader/member, instructor and admin narrow layouts have reachable
  visible message fields and shared bottom-navigation clearance.
- Physical OPPO was disconnected. Mobile MCP used the existing Pixel 6 Android
  15 emulator. A temporary local Home Screen installation launched Chrome's
  WebappActivity with standalone display mode; this is browser-managed installed
  PWA coverage, not a separate WebAPK or physical-device claim.
- Native keyboard tests found and fixed Send overlapping bottom navigation and
  the global page lacking footer clearance. The built fix was verified after
  accepting Update/Reload and reopening the owned installed app: no injected
  style, 96px main bottom padding, field hit target TEXTAREA, Send reachable.
  Native touch sent "QA footer OK" exactly once to the instructor, cleared the
  draft and retained textarea focus and the open keyboard. One emulator reload
  target stalled; closing only that target and relaunching recovered it.
- Mobile MCP timed out while typing one longer test string; the observed partial
  text was verified before sending. Composition-event unit checks pass, but this
  does not establish every language/keyboard IME combination.
- Final implementation gate: 118 files / 724 tests plus TypeScript, ESLint,
  database suites, build, design, PWA and contrast checks. Follow-up chat review
  and footer-only Codex review found no actionable defects. Whole-branch
  independent review and fixture cleanup remain the final acceptance phase.
- Lighthouse MCP public sign-in, built local target, version 13.5.0/default
  throttling: mobile 82/100/100/82 (performance/accessibility/best-practices/SEO),
  LCP3.9s, TBT25ms, CLS0; desktop 61/100/100/82, LCP3.9s, TBT123ms,
  CLS0.00134. These pre-footer public-sign-in results are separate from the
  authenticated functional/visual evidence; MCP did not inject an auth session.
- Local commits: chat UI `6911f98`, shared mobile footer clearance `9d0d047`.
  No hosted schema application, push, merge or deployment occurred.

## Final acceptance and review (2026-10-26)

- Reused unchanged, bounded evidence from Tasks1-6 above: create/reveal/retry,
  persistent categories, student group/individual submit/unsubmit, permissions,
  stale/offline reconciliation and live chat. Final student-member and unrelated
  instructor/student UI checks confirm private group contents are unavailable to
  outsiders. Existing instructor project comments still reach students while
  the project is submitted, separately from chat.
- A fresh independent whole-branch reviewer inspected immutable range
  `c2c97a3..441852e`. No Critical findings; two Important findings were reproduced
  and fixed: read-only write rejection erased an authorized draft, and ordinary
  reporters could not inspect case status. The offline empty-room wording was
  treated as a correctness issue because unavailable history must not imply an
  empty discussion. All three have failing-then-passing regressions.
- Write permission failures now recheck read authority. The actual server race
  held a pending send, archived the owned QA project, then released the request.
  HTTP42501 retained the exact unsent draft/history, disabled Send and did not
  claim revoked membership. The original archive state was restored in finally.
- My reports uses the existing RLS-protected reporter read policy, scoped to
  room/account, with 50-row paired keyset pages. Refresh/polling revalidates the
  loaded window without dropping older cases. An ordinary member's 390px modal
  displayed only their two Content removed cases, with no moderation controls.
  No new schema or publication change was needed for this read path.
- The genuine installed-app Update/Reload loaded the final build. Native My
  reports opened successfully. A page-scoped offline reload restored the cached
  project and showed Reconnect to load chat history, no private cached chat body,
  and disabled Send. Connectivity was restored in finally; OS network settings
  and other origins were not changed.
- Final gate passed: **732 tests /120 files**, TypeScript, ESLint, all database
  suites, production build, design lint/tokens, PWA and contrast checks.
  Repository validation passed18 skills plus installer integration. Initial
  report-panel lint failures were corrected before this passing gate. Follow-up
  `codex review --uncommitted` found no actionable defects and independently ran
  targeted tests, build and lint. Final fix commit: `8c6ece5`.
- Final Lighthouse MCP, local built `/auth?view=signin`, version13.5.0/default
  throttling at04:15UTC: mobile **75/100/100/82**, LCP4.14s, TBT248.5ms,
  CLS0; desktop **42/100/100/82**, LCP4.08s, TBT440ms, CLS0.00153.
  Scores are performance/accessibility/best-practices/SEO. Public sign-in
  performance and SEO remain improvement opportunities; these runs occurred on
  the loaded QA workstation and do not establish production performance.
  Lighthouse did not authenticate into protected workspaces. Later chat-only
  fixes do not change this sign-in target.
- Coverage limits: physical OPPO was absent, so the approved Android emulator
  fallback was used; no physical-device/WebAPK/all-language-IME claim is made.
  Hosted activation and hosted membership revocation remain untested in this
  local scope. Persistent offline chat history/queue is intentionally excluded.

## Cleanup and handoff

- Removed all fixture-owned projects before courses, then tasks, exact shared
  notice IDs, six fictional Auth accounts and their dependent rows. Confirmed
  zero owned projects/courses/chat rooms/accounts remain. The pre-existing
  unrelated QA Rehearsal Student Broadcast was preserved. Local email remained
  disabled and admission enforcement returned to its original disabled setting.
- Removed the owned emulator Home Screen entry (launcher confirmed Item removed),
  cleared only the local4177 origin's storage/service worker, and closed the six
  owned Android tabs and browser role contexts. Removed reverse4177/55421 and
  forward9225 mappings; Mobile MCP's own transport remains available. No
  production app/package or other origin was targeted. Emulator remains usable.
- Screenshots and setup notes remain only in ignored local QA storage. No test
  credentials, research paths or runtime databases are included in commits.
- Final automatic approval review blocked recursive deletion of the ignored
  execution-evidence folder with "blocked by policy". The disposable credential
  file was removed with a narrow file operation; ignored test/review logs remain.
  The owned preview server was stopped. This housekeeping limitation does not
  change the verified database/device cleanup above.
- Main local DevSched source receives the verified commits by fast-forward,
  preserving unrelated files. The feature branch/worktree remain available.
  No push, PR, master merge, hosted migration or deployment occurred. Follow
  [operations](course-collaboration-operations.md) for separately authorized rollout.

## Execution decisions

These record the inline executor's rulings in order, including their practical
cost if wrong. No review findings are deferred as Minor.

1. Use the native managed worktree and existing dependency junction/local-only
   QA override. Cost: tooling-path coupling; isolated from the product checkout.
2. Use installed Git Bash for skill scripts because PowerShell's `bash` resolved
   to WSL. Cost: a Windows-specific local execution path, no product dependency.
3. Keep category panels mounted and hidden/inert, test URL/link boundaries, hide
   narrow-view decorative icons, expose Chat only when functional, retain Comments.
   Cost: additional mounted UI; mitigated by inactive read/body-fetch guards.
4. Share the creation-context identity guard and return the accepted notice record
   on refresh failure. Cost: more creation state; prevents cross-account reveal
   and duplicate shared notices without another auth observer.
5. Preserve client IDs and confirm ambiguous creates through authorized reads;
   add migration55000 receipts for server-generated project IDs. Cost: an extra
   hosted prerequisite and retained receipt metadata.
6. Pending project tasks block Submit but allow authorized Unsubmit; comments and
   other projects do not block. Cost: explicit retry/discard remains necessary.
7. Include admin oversight in submission-status summaries despite its omission
   from the proposed file list. Cost: one additional admin view/test, no new
   admin submission authority.
8. Fix mobile footer clearance in the shared shell after installed-app proof.
   Cost: additional bottom spacing on mobile pages; desktop stays scoped out.
9. Hosted behavior remains outside this local review. Cost: rollout still needs
   separate authorization and hosted acceptance before deployment.
10. Physical OPPO/all-language IME remain unverified. Cost: emulator results cannot
    certify every phone/keyboard combination.
11. Do not persist private offline chat history or queue sends. Cost: drafts exist
    only in the mounted session, and history requires reconnection.
