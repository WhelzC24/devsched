# Gmail notification sender verification

Scope: local replacement of the notification worker's production Resend
transport with Gmail SMTP. Existing opt-in Preferences, role audiences, server
authorization and unsubscribe behavior remain shared across desktop and mobile.
The user added the two Gmail secret names to hosted Edge configuration; only
their names were checked. No values were retrieved or printed. The local phase below was followed by the separately authorized hosted rollout
and single-account canary documented at the end of this report.

## Implementation and failure behavior

- Pinned Nodemailer 10.2.1 uses Gmail's implicit TLS port 465, certificate
  validation and App Password authentication. The authenticated mailbox is
  also the From address. No DNS changes or mailbox password in frontend code.
- Before claiming jobs, verify configuration, SMTP connection and authentication.
  Disabled workers need no mail credentials and do not connect to Google.
- Atomic service-role-only reservation rechecks access/opt-in and changes a
  delivery to uncertain before SMTP. Crashes and lost acknowledgments cannot
  automatically replay a possibly accepted send. Stable Message-ID is only
  correlation, not provider deduplication. Explicit temporary rejection can retry.
- A shared rolling 24-hour ledger permits at most 450 SMTP attempt reservations.
  Notification deletion does not reset that budget. Google's account limits,
  other mailbox usage and anti-abuse rules can reduce actual available capacity.
- Gmail has no Resend-style delivered/bounced/complained webhook. Accepted is
  SMTP acceptance only. The sender mailbox and actual recipient inbox must be
  checked during the authorized canary. Historical Resend callbacks remain.

## Automated evidence

- Full `npm run gate` passed: 91 Vitest files / 560 tests, seven database suites,
  TypeScript, ESLint, production build, design/PWA/contrast checks. Existing
  design lint reports three warnings and zero errors. Node 26 also emitted its
  experimental localStorage warning; no test failed.
- The review reproduced a disable/re-enable regression during SMTP. New failing
  database assertions exposed the retry resurrection; durable cancellation
  triggers fixed global disable, unsubscribe, type disable, operator pause and
  allowlist removal. Actual in-flight acceptance can still be recorded.
- After that fix, all seven DB suites and all 51 focused email tests passed.
  Local PostgreSQL race checks passed again and removed synthetic accounts,
  notifications and attempt-ledger rows; sending is false and ledger count zero.
- `node scripts/test-gmail-edge.mjs` passed using Supabase Edge runtime v1.74.2
  and a local encrypted SMTP fixture. Actual pinned-library sends returned
  accepted and uncertain after a deliberately lost DATA acknowledgment.
  Fixture setup initially exposed a module-root/mount mistake and invalid or
  untrusted self-signed certificates. The final test copies the module graph
  inside its service root and explicitly trusts a valid fixture leaf with TLS
  validation enabled. Production certificate checks were never disabled.
- Deno 2.9.6 checking the real worker entrypoint initially exposed an existing
  generic ReturnType/Supabase RPC typing mismatch. Using the explicit
  SupabaseClient type fixed it; `deno check --node-modules-dir=none --no-lock
  supabase/functions/send-email-notifications/index.ts` passed. Targeted ESLint
  and whitespace checks also passed after that type-only correction.
- Repository `scripts/validate.sh` passed installer integration and 18 skills.
- Initial independent Codex review was blocked by quota, then completed after
  reset and reported the cancellation defect. Follow-up review reported no
  actionable regressions and independently passed targeted tests, database
  assertions and lint. It did not independently accept Edge or live delivery;
  the primary session supplied the Edge evidence above.
- Current npm audit reports ten dependency advisories; the added Nodemailer
  version is not flagged. Dependency remediation is outside this sender change.

## Mobile, browser and rollout limits

No frontend implementation changed. Earlier production role checks at 320, 390,
768 and 1440 px found circular Today markers, aligned Week labels, no page
overflow, and the email master control plus thirteen type controls for student,
instructor and admin. A touch browser context reached Preferences and selected
a Week date. The user reported an installed Chrome app missing the email section;
the normal connection-verification page worked on that phone. A returning test
browser reproduced worker-update HTTP 403, then normal verification/reopening
advanced index-BkVqL4PE.js to index-DkTYdlNv.js without clearing storage.

Lighthouse MCP on production `/auth` returned null scores in both mobile and
desktop mode; no Lighthouse pass is claimed. Mobile MCP had no connected device
or emulator. Responsive/touch browser checks do not establish installed-device
Gmail link behavior, which remains part of the live canary.

The temporary Edge container, sockets and generated certificate/key files were
removed. The subsequent authorized hosted rollout authenticated the configured Gmail
credentials successfully; see the controlled delivery evidence below.

## Authorized hosted rollout and Inbox confirmation

- Applied `20261023144756_gmail_notification_sender.sql` through Supabase MCP.
  The local filename matches the hosted migration version; SQL content is unchanged.
- Worker and unsubscribe endpoints are ACTIVE with reviewed deployment hashes
  `1808fe28a3b6f4b531ef032f315ba632053e8a4f4641604d193ee2d094286c32`
  and `39986e60400455c657ee049a41107fefcd07348f3b34093b2e91580da93ebb47`.
- Generated the worker credential in Vault, transferred it directly into Edge
  configuration in process memory, and configured the production site URL.
  No credential values were logged, passed as command arguments or committed.
- Active scheduler: drain every minute; retention daily at 01:00 UTC.
- Worker rejected unauthenticated invocation with HTTP 401. A disabled worker
  returned `disabled:true`; enabled preflight authenticated to Gmail successfully.
- Restricted the canary to the already opted-in sender account and inserted one
  authorized notification titled "DevSched Gmail notification test". The scheduled
  worker accepted it with exactly one attempt. The direct follow-up drain processed
  zero jobs because the scheduler had already claimed it; no resend was needed.
- User confirmed **Arrived in Inbox**. This verifies one real delivery; Gmail SMTP
  acceptance alone is not a delivery guarantee for future messages.
- Post-canary state rechecked: database sending disabled, Edge sending disabled, only
  the tested account allowlisted, and the user's original opt-in preserved.
  Wider activation and Git publication are not part of this authorization.
- Security advisors include intentional private RLS tables with no client policies
  and existing extension/auth warnings. No client access was granted to Gmail
  reservation RPCs or its private ledger; no clean-advisor claim is made.

No new frontend behavior was introduced. Existing responsive evidence and the
Lighthouse/mobile-device limitations above still apply.

## Separately authorized normal activation

After the user confirmed Inbox arrival, the user authorized normal email
sending. Enabled `EMAIL_SENDING_ENABLED`, verified authenticated worker HTTP 200
and Gmail preflight with zero processed/accepted jobs while the database was
still disabled, then enabled the database gate and set `recipient_allowlist`
to NULL. The scheduler remains active. No extra test notification was created.
There was one opted-in account and only the accepted canary in the queue before
activation; existing opt-in, per-type settings, access checks, expiry and quota
protections were preserved. Users who have not opted in receive no emails.
This supersedes the disabled post-canary state above. No frontend change or
additional device/Lighthouse evidence is claimed for this operational activation.
