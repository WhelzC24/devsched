# Email notification operations

Email is an optional channel for existing notifications. It is separate from
Web Push and Supabase Auth confirmation/recovery email. Both email sending
switches default off. Local completion does not configure production delivery.

The current worker uses Gmail SMTP on port 465 (implicit TLS). A personal or
Google Workspace mailbox must authorize this use with an App Password; managed
school accounts may prohibit App Passwords. No DNS change is required because
mail is submitted through Google's own server. This does not increase Google's
sending quota. Supabase Auth confirmation/reset SMTP is a separate configuration.

## Server configuration

| Server secret/config | Purpose |
| --- | --- |
| `EMAIL_SENDING_ENABLED` | `true` only after approved canary setup; absent/false disables the worker. |
| `EMAIL_WORKER_SECRET` | At least 32 random characters; authenticates scheduler/wake-up calls. |
| `GMAIL_SMTP_USER` | Authorized Google mailbox. Both authentication and the From address use this mailbox. |
| `GMAIL_SMTP_APP_PASSWORD` | Google-generated 16-character App Password; spaces between groups are accepted. Never use the account's normal password. |
| `EMAIL_FROM` | Local HTTP capture only; production From is bound to `GMAIL_SMTP_USER`. |
| `RESEND_WEBHOOK_SECRET` | Historical Resend callback signing secret only; Gmail has no equivalent callback endpoint. |
| `SITE_URL` | `https://devsched.dcsbisu.com`; local tests permit loopback HTTP. |
| `EMAIL_UNSUBSCRIBE_URL` | Optional reachable Edge unsubscribe endpoint override; normally derived from `SUPABASE_URL`. |
| `EMAIL_CAPTURE_URL` | Local tests only: HTTP localhost/loopback/host.docker.internal capture service. Omit in production. |

Never put these secrets in `VITE_*`, tracked `.env` files, SQL literals, logs or
browser code. Use server secrets and Supabase Vault. The runtime uses its
platform-provided `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for service-only
RPCs. Mailbox authorization and available sending quota are launch prerequisites.
Enable 2-Step Verification and create the App Password at
`https://myaccount.google.com/apppasswords`. Revocation or changing the Google
account password may require replacing the server secret. The worker verifies
the SMTP connection before claiming jobs; it never logs credentials or SMTP
message bodies. Production SMTP always validates the Gmail TLS certificate.

## Local tests

- `npm test`: includes dependency-injected worker, transport, signature,
  unsubscribe, UI and hook tests. These make no provider calls.
- `npm run test:db`: includes isolated PGlite email policy/outbox assertions.
- `node scripts/test-gmail-notifications-local.mjs`: targets only the named QA
  Docker database, applies the additive Gmail migration locally if absent, tests
  concurrent reservations and the shared budget, then removes synthetic fixtures.
  It refuses enabled sending or unrelated queued work and never sends mail.
- `node scripts/test-gmail-edge.mjs`: runs the pinned Supabase Edge runtime in
  a temporary Docker container with a synthetic local TLS SMTP server. It imports
  the actual Gmail worker modules and verifies acceptance/lost-ack behavior with
  certificate validation enabled against an explicitly trusted fixture leaf.
  Requires Docker and OpenSSL (Git for Windows provides the Windows executable).
- `gmailSmtp.test.ts`: exercises the pinned SMTP library against an ephemeral
  local TLS server, including a lost acknowledgment after DATA. Generated
  self-signed keys are temporary and removed; test-only certificate relaxation
  never appears in production options.
- `npm run test:email:local`: explicitly targets the `devsched-agent-qa` Docker
  database. Refuses an enabled stack or unrelated pending jobs. Creates/removes
  only synthetic fixtures and tests actual concurrent PostgreSQL transactions.
- `npm run test:email:capture`: requires `SUPABASE_LOCAL_WORKDIR` and
  `EMAIL_WORKER_ENV_FILE`, a running local Edge server, and a synthetic-only capture
  service at port 55991. The worker environment must specify local capture and
  must not contain `RESEND_API_KEY`. This tests real local Auth, RPCs, Edge runtime,
  provider acceptance, a second batch via cron, and unsubscribe. It temporarily
  installs its own Vault wake-up wiring only when none exists, then removes it.
  The capture sink must accept Resend-shaped POST `/capture`, deduplicate by
  `Idempotency-Key`, return `{id}`, and expose GET/DELETE `/messages` plus GET
  `/counts` for this fixture test. Never point it at real mail delivery.

Verify the Docker target before applying either new migration. The second
migration requires pg_cron; the local QA Postgres image already preloads it.
Auth's captured inbox does not intercept provider HTTP calls, so a local capture
transport is mandatory for this test. Local Edge serving uses `--no-verify-jwt`
because these endpoints use a worker secret, signed provider callback or scoped
unsubscribe capability instead of a user's JWT.

When the QA stack uses a custom Docker network, serve with its actual network:
`supabase functions serve --workdir <local-backend> --network-id <qa-network> --env-file <ignored-server-env> --no-verify-jwt`.
This avoids a runtime that is unreachable from the API gateway after a reload.
Keep machine-specific backend/env paths in ignored local references.

## Controlled production rollout (requires separate authorization)

1. Authorize a Google mailbox and configure the two Gmail server secrets. Check
   managed-account App Password policy and the mailbox's sending quota. Keep both
   sending switches off and verify that no other enabled worker uses this queue.
2. Apply the reviewed data, recovery-schedule and additive Gmail migrations through
   the project's Supabase workflow. Verify RLS/function grants and advisors.
   Database sending remains false; neither migration sends email.
3. Set server secrets with worker sending still disabled. Deploy the Gmail worker
   and unsubscribe endpoint without gateway JWT checks; their own authorization
   is required:

   ```text
   supabase functions deploy send-email-notifications unsubscribe-email-notifications --project-ref <project-ref> --no-verify-jwt
   ```

   The previous Resend rollout command is retained for historical callback
   compatibility; Gmail does not use or require its webhook:

   ```text
   supabase functions deploy send-email-notifications email-notification-webhook unsubscribe-email-notifications --project-ref <project-ref> --no-verify-jwt
   ```

4. In Vault create `devsched_email_worker_url`, pointing to the project's HTTPS
   `/functions/v1/send-email-notifications`, and `devsched_email_worker_secret`,
   matching `EMAIL_WORKER_SECRET`. Do not expose decrypted values in a check.
5. Gmail SMTP acceptance records `accepted`, not inbox delivery. Gmail provides
   no Resend-style delivered/bounced/complained webhook. Monitor the sender's
   mailbox for returned mail; suppress problem addresses deliberately. Historical
   signed Resend callbacks can still update their original delivery records.
6. Verify the public unsubscribe URL and its GET redirect/POST behavior. GET
   redirects to the application's public `/email-unsubscribe` confirmation with
   the capability in a fragment. The app removes it from history and submits
   only after an explicit click. Hosted Supabase does not serve usable HTML
   without a custom domain, so the Edge endpoint does not host this screen.
   POST remains the provider's one-click endpoint and returns plain text.
   Deploy the Preferences UI. Existing accounts remain opted out.
7. Approve a dedicated canary recipient and a controlled test window. Set the
   private config's `recipient_allowlist` to that account's UUID before enabling
   either sending switch. The database gate applies at enqueue, claim and final
   send authorization, so unrelated opted-in users are excluded. An empty array
   permits nobody; NULL permits all otherwise eligible recipients. Do not clear
   the canary allowlist until broader delivery is separately approved.
8. Verify actual provider/inbox delivery, audience isolation, scheduler recovery,
   unsubscribe and mobile email links. SMTP acceptance is not evidence
   of inbox placement. Expand only after the canary passes.

The migration installs these recurring jobs:

```sql
select jobname, schedule, active from cron.job
where jobname in ('devsched-email-drain','devsched-email-retention');
```

The drain runs every minute; insertion wake-ups reduce normal latency. Private
delivery grants permit only service-role workers. Recipients cannot claim jobs,
forge outcomes, read other email addresses, or clear suppressions.

## Monitoring and recovery

```sql
select status, count(*) from private.email_deliveries group by status;
select min(created_at) as oldest_waiting from private.email_deliveries
where status in ('pending','retry','processing');
select enabled, recipient_allowlist from private.email_delivery_config where id;
```

Use counts/opaque IDs for diagnostics; do not dump destination addresses,
unsubscribe capabilities, message bodies or secrets. Claiming is limited to ten
jobs and one batch per ten seconds, with sequential transport pacing and provider
Retry-After support. Final authorization also enforces a shared 600 ms send slot
across overlapping workers. Contention returns unsent jobs to retry without
consuming an attempt. Leases expire after five minutes. Automatic attempts stop at
eight tries or the 24-hour expiry, whichever comes first. Due reminders can expire
sooner or be cancelled by completion, reassignment or a changed deadline.

Gmail uses a stable Message-ID, which is a correlation identifier, not an
idempotency guarantee. Its atomic reservation changes a job to `uncertain`
before SMTP. A worker crash, lost acknowledgment or failed persistence cannot
cause automatic reclaim/resend. Explicit temporary SMTP rejections may retry;
quota rejections wait a day. An uncertain outcome requires operator review in
the sender's Sent folder using the Message-ID before any separately authorized
manual resend. Some messages may remain unsent after a crash; duplicate avoidance
takes precedence over silently replaying an ambiguous SMTP send. Do not bulk reset
uncertain records. Opt-out/pause cannot recall an SMTP request already started.
Disabling/re-enabling email, disabling a type, unsubscribing or changing the
canary allowlist durably marks an in-flight reservation as cancelled. A later
temporary rejection cannot resurrect that old notification, while actual SMTP
acceptance remains recordable.

The database permits at most 450 SMTP attempt reservations in a rolling 24-hour
window across workers. This conservative budget does not account for emails sent
outside DevSched or guarantee that Google will accept all 450. Gmail personal
accounts document a 500-email daily limit; Google Workspace quotas and anti-abuse
restrictions differ. Old attempt metadata is pruned after 30 days during sending;
deleting a notification does not reset the current shared budget.

The retained Resend transport/local HTTP fixture reuses its payload/idempotency
key. Provider acceptance is separate
from delivery. Each send carries an opaque `devsched_delivery_id` provider tag;
the signed callback can correlate it even after a lost send response. Preserve
these tags when changing provider configuration. Enrollment email also rechecks
the original course instructor and enrollment before delivery.
Do not blindly reset accepted/expired jobs or reuse a fresh key
after an ambiguous provider response; reconcile with the provider before any
authorized manual resend. Resend's deduplication window is 24 hours.

Daily housekeeping clears terminal payloads and plaintext recipient addresses
after 30 days. Opaque delivery keys, provider event metadata and private hashed
address suppressions remain for dedupe and bounce protection. Orphan provider
events are removed after 30 days; deleting accounts removes their delivery and
suppression records. Hard-bounced or complained addresses
stay suppressed even if a user toggles email on again.

## Stop or roll back

```sql
update private.email_delivery_config set enabled=false where id;
```

This also cancels queued/leased email jobs. A provider-accepted message cannot be
recalled. Disable the worker environment switch as well. Retain acceptance
correlation for requests already in flight: cancellation prevents
retry but a later provider acceptance/callback must still record suppression.
Keep the additive schema
and suppression/dedupe records during frontend rollback. In-app notifications,
Web Push and Auth security email continue independently. Do not delete existing
user data or flush expired mail when re-enabling delivery.

## References

- [Google SMTP/TLS](https://developers.google.com/workspace/gmail/imap/imap-smtp)
- [Google App Passwords](https://support.google.com/accounts/answer/185833)
- [Gmail sending limits](https://support.google.com/mail/answer/22839)
- [Supabase Edge limits, including blocked SMTP ports](https://supabase.com/docs/guides/functions/limits)
- [Supabase scheduled functions and Vault](https://supabase.com/docs/guides/functions/schedule-functions)
- [Resend idempotency window](https://resend.com/docs/dashboard/emails/idempotency-keys)
- [Resend event semantics](https://resend.com/docs/webhooks/event-types)
- [Resend tags and webhook correlation](https://resend.com/docs/dashboard/emails/tags)
- [Supabase hosted HTML restriction](https://supabase.com/docs/guides/functions/limits)
