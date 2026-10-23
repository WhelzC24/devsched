# Gmail notification sender verification

Scope: local replacement of the notification worker's production Resend
transport with Gmail SMTP. Existing opt-in Preferences, role audiences, server
authorization and unsubscribe behavior remain shared across desktop and mobile.
The user added the two Gmail secret names to hosted Edge configuration; only
their names were checked. No values were retrieved or printed. No hosted Gmail
migration, function deployment, provider activation or real email was performed.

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
removed. Live rollout still requires authorization: apply the additive migration,
deploy the worker with both sending gates off, configure worker secret/Vault,
restrict the canary recipient, then verify actual inbox delivery. The presence
of Gmail secret names does not establish that BISU permits App Password use or
that those credentials authenticate successfully.
