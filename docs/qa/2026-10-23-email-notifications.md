# Opt-in email notification verification

## Scope and target

The approved implementation adds an independent email channel for the existing
13 notification types. It defaults off and uses the verified Auth address.
No production migration, provider setup, outbound email or deployment was run.
See the [proposal](../superpowers/plans/2026-10-22-email-notification-proposal.md)
and [operations runbook](email-notification-operations.md).

Tests used the isolated `devsched-agent-qa` Docker stack (API port 55421), the
production preview at `http://127.0.0.1:4181`, synthetic accounts and a local-only
provider capture service. Auth's inbox is not a substitute for provider capture.

## Functional evidence

- Complete application gate: 86 test files / 512 tests passed, seven database
  suites, TypeScript, ESLint, production build, design tokens/lint, PWA and
  contrast checks. The separate repository validation also passed (18 skills).
- Strict standalone TypeScript validation passed for the pure server modules.
- Database assertions cover default opt-out, atomic per-type changes without
  modifying push, audience isolation, transaction rollback, deduplication,
  immutable retries, current access/address/deadline checks, opt-out, suppression,
  unsubscribe, retention and service-only worker privileges.
- Real PostgreSQL concurrent tests passed again after Docker restart on October
  23: claims/pacing, expired-lease recovery, stale completion rejection, pre-send
  opt-out, callback/acceptance serialization and installed recovery schedules.
- Local Edge runtime (Supabase runtime 1.74.2, Deno-compatible 2.1.4) exercised
  the worker and unsubscribe endpoints with the synthetic capture transport.
  Eleven deliveries across three roles included a second batch delivered by the
  installed cron job without another notification or manual wake-up. Repeated
  sends did not duplicate captures; GET unsubscribe did not change settings,
  while POST disabled only email.
  This passed again after the review corrections, with an additional opted-in
  account outside the fixture allowlist; that account received no capture.
- Fake-provider tests cover timeouts, 429/Retry-After, permanent errors, provider
  idempotency and signed duplicate/out-of-order callbacks. Provider acceptance
  is deliberately distinct from confirmed delivery.

## Preferences UI

Playwright MCP verified student, instructor and admin defaults, enabling email,
changing a type independently, persistence after reload and disabling email.
Desktop/responsive widths 1440, 1024, 768, 390 and 320 had no horizontal overflow.
Dark mode, long addresses, the final type above mobile navigation, offline
disabled controls and failed-save/retry feedback were inspected.

A keyboard defect found during QA was fixed: saving no longer natively disables
and blurs the focused switch. A regression test and a fresh built-app browser
check both confirmed repeated Space activation turns email on and off while
retaining focus. A busy guard prevents duplicate writes during saving.

The public `/email-unsubscribe` page was also checked anonymously in a fresh
browser context at 390 px. It required an explicit confirmation, removed the
fragment from history, saved successfully, and showed no horizontal overflow.

## Review corrections

The first independent Codex review found three actionable issues, all reproduced
or covered with targeted regression checks and corrected:

1. Generic `/tasks` links could hide lost project/course access. New assignment
   and completion producers retain source task identity; eligibility checks use
   the actual task scope and assignee before sending.
2. Queues needed a recurring recovery drain. The second migration installs
   minute-level worker recovery and daily retention; the actual cron path was
   tested with an additional queued batch.
3. Callback/acceptance transactions could miss each other's uncommitted work.
   Both paths now serialize on the same provider ID before taking job locks;
   the real concurrent regression passes.

The second review identified three further defects, now corrected with failing
regressions followed by passing checks: hosted HTML confirmation moved to the
application, reminder deliveries snapshot and compare their original deadline,
and the capture suite saves/restores a fixture-only recipient allowlist.
The third review reproduced loss of provider correlation when an opt-out,
unsubscribe or sending pause cancels a request already in flight. Final send
authorization now records its lease separately from retry eligibility. A later
acceptance can correlate that cancelled request and apply bounce/complaint
suppression, while retries stay rejected. Both isolated SQL and real local
PostgreSQL regressions pass; replaced/stale leases remain rejected.
The fourth review extended those cases: a signed stable delivery tag now
correlates callbacks after a lost provider response even if retry was cancelled.
Enrollment producers retain section/student identity, and enqueue/claim/final
authorization require the recipient to remain that section's instructor and the
enrollment to remain active. Regressions cover former instructors, removed
enrollments, response loss, early tagged callbacks and suppression after opt-in
is re-enabled.
The fifth review reproduced overlapping slow batches bypassing process-local
pacing. Final authorization now reserves an atomic shared database send slot.
Contention requeues the unsent job without consuming an attempt. Isolated SQL
and concurrent real PostgreSQL checks confirm only one simultaneous job obtains
the slot, while the other remains retryable. The budget row is separate from
the config/pause trigger to avoid reversing config/job lock order.
The sixth review found an existing claim/config lock inversion affecting the
pause trigger. Claims now lock configuration before delivery rows. A real
PostgreSQL test delays the claim's row update while a concurrent operator pause
runs; it failed before this change and passes afterward, with sending disabled.
The seventh review found only a QA-harness isolation issue: the concurrency
script now saves the configured recipient allowlist, enables only its synthetic
recipient and restores the original value. It was reproduced with an empty
allowlist, then passed with both empty and unrestricted starting lists; the
empty list was explicitly verified restored after cleanup.
All actionable findings were verified and corrected. The final follow-up review
reported no actionable defects in the remaining tooling/documentation diff.
Previously reviewed product code was committed separately as `450c13c` and
`62777cf`, preserving the whole-change review and passing gate evidence without
repeating review of unchanged product code. The final reviewer reran the email
database assertions, script syntax, targeted ESLint and whitespace checks; the
Docker concurrency/capture evidence above was run by the implementing session.

## Lighthouse and unavailable coverage

Lighthouse MCP requested `/preferences`, but its separate anonymous browser
redirected to `/auth`. These are sign-in scores, not authenticated Preferences
scores. Mobile on October 23: performance 81, accessibility 100, best practices
100, SEO 82; LCP 3.9 seconds and CLS 0. Earlier desktop evidence on the same
build: performance 63, accessibility 100, best practices 100, SEO 82; LCP 3.7
seconds and CLS 0. Performance and SEO remain existing follow-up opportunities.
Authenticated Preferences behavior was checked separately with Playwright.

The new public `/email-unsubscribe` route was audited directly in both modes:
mobile performance 86, desktop performance 65; accessibility 100, best practices
100 and SEO 82 in each mode. LCP was 3.4 seconds and CLS 0. This audit used the
missing-token screen; real-token confirmation was checked separately in the
anonymous browser to avoid exposing a capability to audit logs.

Mobile MCP connectivity was checked again: no local device or emulator was
available. Responsive browser coverage does not establish installed mobile PWA
or email-client link behavior. No paid remote device was allocated.

Real provider delivery, inbox placement, DNS/sender configuration, production
advisors/migrations and signed live callback acceptance remain unverified and
require the controlled rollout in the operations runbook. Neither tests nor API
acceptance guarantee inbox placement.

## Cleanup

Synthetic Auth/browser/capture accounts and messages were removed. The final
database checks found sending disabled, zero temporary worker Vault secrets and
zero synthetic email QA accounts. Only task-owned fixtures were deleted. The
user's local Docker stack remains available.
Temporary preview, capture and Edge serving processes were stopped after QA.

Local Supabase security advisors reported no issues after the final SQL fix.

## Local handoff

Backend/UI commits `450c13c` and `62777cf`, followed by tooling/evidence commit
`da8a066`, were fast-forwarded into the main local checkout. Git comparison
confirmed the tracked product and test sources match the reviewed feature
branch. Local environment files and secrets were not copied. No push, pull
request, hosted migration, deployment or real-provider email was performed.
