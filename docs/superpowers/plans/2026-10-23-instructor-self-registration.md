# Instructor self-registration implementation plan

> For agentic workers: use superpowers:executing-plans to implement this plan task by task after approval. Steps use checkboxes for tracking.

**Status:** Approved for local implementation, 2026-10-23. Manual workflow implemented, verified and reviewed locally (600 tests/eight DB suites). Hosted rollout was separately authorized and completed through PR #58 on 2026-10-24. User selected manual approval only on 2026-10-24; Google automation is not scheduled.

**Goal:** Let instructors register their own accounts without giving unverified applicants instructor or student portal access.

**Architecture:** Keep the three portal roles, but separate server-owned account admission from role selection. Use verified-email requests and manual administrator approval. Google sign-in remains identity authentication; Google Classroom verification and automatic approval are outside the active plan.

**Tech stack:** Existing React/TypeScript, Supabase Auth/Postgres/Edge Functions, IndexedDB and PWA shell. No new identity provider or learning-management synchronization.

**Spec:** [Current product requirements](../../../SPEC.md), [verification research](../../research/2026-10-23-google-classroom-verification.md), and the proposed behavior below. This is a proposed extension, not an assertion that the current SPEC already permits it.

## Proposed design and boundaries

The current SPEC restricts public registration to students. After approval, replace that rule with: "Students and instructors may register themselves. Student access requires completed student setup. Instructor access requires trusted institutional verification or administrator approval. Administrator provisioning remains restricted." Clarify that an identity-only Classroom profile lookup is permitted; coursework, rosters and courses remain native to DevSched.

Approaches considered:

| Approach | Benefit | Limitation |
| --- | --- | --- |
| Infer instructor from email domain or a Teacher button | Simple registration | Unsafe: students also have institutional accounts; self-selection proves no role |
| Google-only verified teachers | Low administrator workload when institution supports it | Depends on BISU-maintained teacher verification and allowed API access; can reject legitimate instructors |
| Hybrid, manual approval first (recommended) | Self-registration works without an external dependency; trusted automation can follow | Requires an approval queue and careful account admission controls |

### Registration and access

1. Preserve the auth introduction and flip card. Offer Student and Instructor account setup; never offer public Admin registration. Selection describes intent and grants no permissions.
2. Students complete the existing Student ID setup. Instructors verify account email, provide full name and department, and submit an instructor request. Do not force instructors to supply a Student ID or upload identity documents.
3. For this release, instructor requests require a confirmed `@bisu.edu.ph` address, checked on the server. Do not broaden or tighten the existing student email policy as a side effect. Another faculty domain requires an explicit future policy change, not a browser override.
4. A new instructor applicant sees an account-status screen until approved. Show submission time, clear status, retry/check-status, withdraw and sign out. Rejection includes a private reason; a fresh request can follow correction. Duplicate clicks do not create duplicate requests.
5. Existing active students may request instructor access without losing student access while waiting. Existing instructors/admins retain access and are not reclassified by a Google error. The status entry is available through Preferences; no extra global sidebar item.
6. Admin > Users gains an Instructor requests section. Show applicant details, evidence source/date, approval conflicts and decision history. Approve/reject with confirmation; rejection requires a reason. Existing course assignment remains an administrator action after approval.
7. Approval updates the same Auth identity. It never creates another account, exposes a password, or sends credentials. Retain personal tasks and files.

### Server-owned account admission

Use a private account-admission record keyed by Auth user ID with `setup_required`, `instructor_pending` or `active`. Keep the existing `student | instructor | admin` role type. Any legacy student role placeholder on a pending profile confers no authorization and is never presented as student classification.

Instructor request status is independent: `pending`, `approved`, `rejected`, `withdrawn`. Maintain one current pending request per account plus immutable decision history. Rejected/withdrawn new applicants return to setup; an existing active student's admission remains active. Once a request has been submitted, withdrawal closes it but does not bypass review by choosing Student; switching the requested account type requires administrator resolution. Never trust client metadata, URL parameters or local storage for admission or role.

- Unknown/missing admission means unavailable/retry, not active or student. Only server operations may set admission, role or verification evidence. Student completion preserves the current exactly-six-digit Student ID validation and cannot change role to instructor.
- Add a central active-account predicate to every protected data path: RLS, storage policies, security-definer functions, realtime delivery and service-role endpoints. Admission/status/profile-minimum RPCs remain available to their own authenticated applicant. A route guard alone is insufficient.
- Pending applicants must be excluded from student/instructor counts, course invitations and general student notification audiences. Their private status changes are the exception.
- Extend the existing profile-role escalation protection rather than creating a user-callable bypass. Approval is one transaction: lock request and profile, recheck administrator authority and the current confirmed institutional email in trusted Auth data, validate conflicts, update role/admission, append one audit event, then complete the request. Keep applicant identity in the existing encrypted profile system; request/history rows reference its ID instead of duplicating plaintext email/name.
- A student with course enrollment, student project membership, leadership or student task assignments cannot be promoted automatically. Return actionable conflicts for an administrator to resolve using existing validated workflows; do not silently delete, transfer or reassign records. Recheck inside the approval transaction to catch races. In-flight offline student mutations must also be reconciled before the browser changes role; the server rejects stale student actions after promotion.
- Concurrent approve/reject/withdraw operations use request versions and row locks. One terminal decision wins; retries return its result without duplicate audits or notices. Resubmission creates a new request/version rather than changing history.
- Request submissions/resubmissions are server-rate-limited to one accepted submission per account per 60 seconds. Validation failures do not create requests. Administrative decisions require a fresh online check.

### Archived Google verification option (outside the active plan)

User decision, 2026-10-24: retain manual approval. The design below is historical reference and requires a new explicit request before implementation.

The existing `hd: 'bisu.edu.ph'` OAuth parameter is an account-picker hint. A validated hosted-domain claim proves organization membership, not an instructor role. The additional evidence is Classroom's `verifiedTeacher`, established by the institution's Workspace administrator.

Before building automatic approval, confirm with BISU MIS that teacher verification is maintained, DevSched may access the API, and the proposed OAuth scope is allowed. Until confirmed, release one remains fully functional through manual approval.

For release two:

- Use an explicit instructor verification action, not extra Classroom consent on every student sign-in. Explain the purpose before consent; offer manual review when consent is declined or blocked.
- Prototype and prove a server-mediated Google authorization-code exchange bound to the signed-in Supabase account, with one-use state, PKCE and exact redirect allowlisting. Validate Google ID token signature, issuer, audience, expiry, nonce, hosted domain and subject. Match the subject to that account's trusted linked Google identity; do not bind through mutable user metadata or email equality alone. Applicants without a matching linked identity continue to manual review in this release; do not add automatic account merging.
- Request `openid email profile` plus `https://www.googleapis.com/auth/classroom.profile.emails` for the profile lookup, subject to Google/MIS scope approval. This endpoint accepts that profile scope; roster/Directory admin access is unnecessary. Verify current docs before implementation.
- Fetch `userProfiles/me` server-side using the resulting token. Require `verifiedTeacher === true`, the allowed hosted domain and the same bound identity before issuing an internal approval command. Use the same conflict checks and audit transaction as manual approval.
- False/missing teacher status, permission denial, domain mismatch, cancellation, expiry and provider outages produce distinct understandable outcomes, never a silent role change. Failure does not prove Student status. Recheck consent and identity on retry.
- Store only minimal evidence (provider subject, verified domain, result, checked time and decision source) in private data. Do not persist provider access/refresh tokens or place them in logs, URLs, offline storage or audits. No background Google synchronization in this release.
- Disable automatic approval through server configuration by default. Existing instructors are never automatically demoted when verification later fails. Revocation remains a deliberate administrator action.

## Global constraints

- Preserve current task/leader authority, personal-task separation and administrator-only course assignment.
- Preserve password recovery, email confirmation, account linking protections, the single global auth observer and once-per-account/device welcome/tour behavior.
- Preserve dark theme, reduced motion, keyboard navigation and the flip card. Use accessible pending/error states, not color alone.
- Requests, approval and verification require connectivity. Cached status is explicitly last-known and cannot activate an account. Preserve existing active-account offline behavior; server-side revocation cannot erase already cached offline data until the device reconnects.
- Do not queue announcements, send test email to real users, publish automatically, or alter the unfinished hosted email rollout.

## Review focus

1. Existing PWA clients and cached profiles must not bypass admission after the rollout.
2. Student promotion must not leave an instructor as a student assignee/leader or discard personal/offline work.
3. A Google identity for a different person must never authorize the current account.
4. Two administrator tabs, retries or resubmission must not duplicate decisions or notifications.
5. Pending-account realtime and API access must expose only its own request status, including after logout/account switching.

## File map

Existing files to extend:

- `src/features/auth/AuthScreen.tsx`, `AuthIntro.tsx`, `useAuthFlow.ts`, `googleOAuth.ts`: registration copy, setup intent and state transitions; preserve sign-in/recovery behavior.
- `src/hooks/useAuth.ts`, `src/lib/profilePii.ts`: authoritative admission snapshot, account-bound cache version and refresh; remove student-as-error-fallback for authorization.
- `src/components/ProtectedRoute.tsx`, `src/App.tsx`: separate authenticated setup/status routes from active portals; keep recovery and public unsubscribe reachable.
- `src/pages/admin/UsersTab.tsx`: request queue/actions and honest load-error/retry presentation. `src/pages/Preferences.tsx`: existing-account request/status entry.
- `SPEC.md`, `TASKS.md`, `package.json`: approved requirements, progress and database test command.

Proposed new files (not existing implementations):

- `src/features/auth/accountAdmission.ts`: typed admission/request API contracts.
- `src/features/auth/AccountSetupScreen.tsx`, `InstructorRequestStatus.tsx`: role-appropriate setup and status.
- `src/features/auth/useInstructorRequest.ts`: own-request loading, refetch and account-scoped subscription cleanup.
- `src/features/instructor-requests/InstructorRequestsPanel.tsx`: admin request list and decisions.
- Two ordered Supabase migrations, named with execution-time timestamps: additive tables/RPCs/backfill first, admission enforcement/cutover second.
- `scripts/test-account-admission.mjs`: database authorization, race and migration coverage, following current script conventions.
- Release two only: `supabase/functions/verify-instructor/index.ts` and shared identity-verification helpers, with Deno tests.
- Colocated Vitest tests and `docs/qa/instructor-registration.md` for actual evidence and rollout instructions.

Task 1 must enumerate the exact existing SQL policies/functions/storage and server endpoints affected before implementation. Their final migration coverage is an execution deliverable; the file map is not permission to replace all policies wholesale.

## Implementation sequence

### Task 1: Admission contract and compatibility inventory

- [x] Read current effective policies, RPC grants, role guards, profile RPCs, storage and service endpoints. Record each affected path and pending/active behavior in the QA document before writing migrations.
- [x] Define `AccountAdmissionSnapshot = { state: 'setup_required' | 'instructor_pending' | 'active'; request: InstructorRequestSummary | null }`; `getAccountAdmission(): Promise<AccountAdmissionSnapshot>` throws on unavailable state, never returns an active default. Define `InstructorRequestSummary = { id: string; version: number; status: 'pending' | 'approved' | 'rejected' | 'withdrawn'; submittedAt: string; reason: string | null }`.
- [x] Define own-account RPCs for reading admission, completing student setup, submitting/withdrawing an instructor request; admin-only list/decision RPCs. No caller-supplied user ID for own-account mutation and no requested-role metadata as authority. Decision input is `{requestId, expectedVersion, decision, reason}`; response reports terminal state or explicit conflict, never false success.
- [x] Pin tests for every state/role transition and existing student/instructor/admin migration behavior, including anonymous and other-account denial. Run them failing before implementation, then commit the contract/tests with the following backend deliverable.

### Task 2: Backend enforcement and manual decisions

- [x] Write failing database tests for forged profile/admission changes, pending reads/writes/storage, direct RPC and service endpoint bypasses, rate limits, conflicting promotion, stale versions, simultaneous decisions and idempotent retries.
- [x] Implement additive admission/request/history tables, locked RPCs, administrator auditing, least-privilege grants and a validated backfill. Existing instructors/admins and completed students become active; incomplete students need setup. Expose only own status or authorized admin results, including a private realtime change signal containing no applicant data for other users.
- [x] Implement the inventoried admission guards and audience/count exclusions behind an explicit server cutover switch; both disabled and enabled states get tests. Explicitly deny missing admission after cutover. Student setup becomes an atomic server-validated Student ID/admission operation.
- [ ] Run the new DB suite plus existing authority, notification and email suites against isolated local Supabase. Inspect advisors/grants and prove no existing portal regression. Commit the tested backend batch; do not activate hosted enforcement.

### Task 3: Registration, status and role refresh

- [x] Add failing Vitest tests for email confirmation/resume, Student ID required only for students, instructor pending/rejected/withdrawn states, cancellation, offline retry, route-loop prevention and profile lookup failure without a student fallback.
- [x] Implement setup/status UI, private subscriptions and focus/reconnect refetch through the existing auth provider. Load authoritative admission before entering portals. Keep UI intent through confirmation/OAuth without using it for authorization. Redacted status errors must retain retry and sign-out access.
- [x] Version the account-bound profile cache; clear incompatible legacy authorization caches on upgrade. Approval re-fetches role/admission, reconciles pending offline work and routes correctly. Sign-out/account switching cancels listeners and discards another account's pending response. Preserve active-account offline reads without treating an unknown applicant as active.
- [x] Test public/recovery routes, existing users, no duplicate login audits and no accidental welcome/tour replay. Run affected auth, App, guidance, cache and offline tests, then commit this batch.

### Task 4: Administrator request handling

- [x] Add failing UI/integration tests for empty/load-error states, other-role denial, approve/reject, reasons, promotion blockers, repeat clicks and concurrent stale decisions.
- [x] Implement Users > Instructor requests and Preferences entry. Show loading/disabled states and actionable conflicts; require deliberate confirmation. Refresh applicant status promptly through the private signal, with focus/reconnect and a visible check-status fallback if realtime is unavailable.
- [x] Produce exactly one approval/rejection audit and one private in-app status notification per decision. Do not enable email/push preferences automatically; any email delivery uses the existing opt-in pipeline and only after its separately authorized rollout.
- [x] Run affected UI tests and the DB race suite; commit the tested admin batch. Release one is functionally complete at this point, subject to Task 6 verification/rollout.

### Task 5: Archived Google automation option (not scheduled)

- [ ] Obtain documented MIS answers on teacher verification, faculty domain and third-party API access. Confirm OAuth project/consent/redirect settings and current Supabase/Google docs. If unavailable, record the dependency and stop this task; do not block release one's manual workflow.
- [ ] Prove the signed-in-account/code-exchange identity binding locally before implementing the approval adapter. Test forged/replayed state, nonce/audience/subject/domain mismatch, wrong Google account and absent trusted identity. If the deployed Auth stack cannot establish that binding, keep automation disabled rather than substituting mutable metadata.
- [ ] Implement one-use verification and server-only approval using Task 2's transaction. Test true/false/missing teacher state, revoked/partial scope, 403/429/timeout, cancellation and promotion conflicts with injected local Google responses; no fake login control or production bypass.
- [ ] Verify real consent with an explicitly authorized faculty account before enabling hosted automation. Do not log tokens. Commit only after local tests pass; production enablement requires separate authorization and evidence.

### Task 6: Full acceptance, staged rollout and rollback

- [x] Extend `npm run test:db` with the admission suite. Run `npm run gate` with the verified local Supabase target; use the captured local inbox for confirmation and reset. Test all three existing roles plus new applicants with two browser sessions for decisions/account isolation.
- [ ] Use Playwright desktop/responsive checks at 360, 390, 768, 1024 and 1440 px; test keyboard, dark/reduced motion, long names, failed requests, old PWA upgrades and offline/reconnect. Use Lighthouse MCP desktop/mobile on auth and authorized status/admin targets, reporting redirect/tool limits. Verify mobile-mcp connectivity and run installed PWA checks on an available device; disclose unavailable coverage.
- [x] Run `codex review --uncommitted` after the full local gate, resolve actionable findings and rerun affected checks. Update SPEC only to approved behavior, and record local/hosted evidence separately. Commit verified batches, leaving optional Google work clearly distinct.
- [x] Rollout only with explicit publication/deployment authorization: expand schema/backfill first without changing access, deploy compatible frontend, verify existing users and cached clients, then atomically enable enforcement/new-signup admission. The backfill/cutover must also reconcile accounts created during the expansion window. Old clients receive a safe update/setup response; missing admission never inherits student access after cutover.
- [ ] Rehearse migration on a disposable copy, with counts and before/after role assertions. Keep a database backup. Prefer forward fixes. To stop a bad rollout, disable new instructor requests and automatic verification while preserving pending-account denials and existing active access; do not restore the old unrestricted student fallback or drop request/audit history. Keep the compatible frontend available until outstanding applicants are resolved.

Local acceptance evidence: [Instructor registration QA](../../qa/instructor-registration.md). Desktop/responsive, keyboard, dark/reduced motion and active offline/reconnect checks passed; mobile-mcp found no connected device. Physical installed-PWA/old-client upgrade checks, hosted advisors, backup and production rollout remain unverified and are not covered by the local completion claim.

## Completion criteria

Release one is ready when an instructor can self-register, confirm email, await review, be approved on the same account and reach the instructor portal; pending applicants cannot use student/instructor APIs; existing roles and PWA workflows pass regression checks. Google teacher verification and automatic approval are not part of the selected release. Reopening that option requires a new explicit request; the manual workflow has no Google Classroom dependency.

The Gmail notification rollout was separately authorized and enabled in a later task. This plan does not change its production gates or imply that instructor registration is live.
