# Email notifications proposal

Status: implementation approved and completed locally with Resend as the server
adapter and a separate local capture transport. Production sender/domain setup,
hosted migrations, deployment and real-recipient acceptance remain separate.
See the [implementation plan](2026-10-22-email-notification-implementation.md) and
[verification record](../../qa/2026-10-23-email-notifications.md).

## Intended outcome

Students, instructors and administrators can choose to receive their existing
DevSched notifications at their verified account email address, including when
the PWA is closed. In-app, Web Push and email are independent delivery channels.
Email does not require installing the PWA or granting browser push permission.

Confirmed choice: email is off for every account until that account enables it.
Proposed behavior: one email for each new eligible notification after opt-in,
with independent per-type email preferences. No history backfill, digest, extra
notification events or forced emergency-email override in the first version.
Reading an in-app notification does not cancel its opted-in email delivery.

## Existing integration points

- `src/hooks/useNotifications.ts` defines 13 notification types and the in-app
  notification flow. `src/lib/notificationTypeMeta.ts` supplies their labels.
- `public.notifications` is the canonical persisted source. Notifications can
  target a user directly or use shared all/student/instructor audiences.
- `supabase/functions/send-push/index.ts` resolves those recipients and applies
  push preferences. The migration-backed insert trigger invokes this function.
  Its current handler couples delivery to push subscription/VAPID availability;
  email must not depend on these gates or reuse its retry path.
- `public.notification_settings` already has own-row RLS, `push_enabled` and
  `prefs`. Preferences currently exposes push controls only.
- Existing notification producers remain the source of audience and content.
  A comment or leadership action gets email only if that workflow already
  creates an eligible notification; adding missing event producers is separate.
- A local Supabase Docker installation has been reported. This checkout has no
  tracked `supabase/config.toml`; locate and verify the isolated stack and inbox
  before integration tests. Do not assume the hosted project is a local target.

## Alternatives

1. Recommended: a durable database email outbox with a server worker and a
   transactional email provider. More setup, but independent retries, recipient
   isolation and durable delivery records fit the existing duplicate-notification
   concerns.
2. Extend `send-push` to send email immediately. Smaller initial diff, but mixes
   channel gates and failures, and requires durable retry/deduplication work
   anyway. Not recommended.
3. Reuse an existing SMTP provider through a server worker if one is available.
   Retains the same outbox design; provider delivery reporting and safe retry
   behavior must be established before substituting it.

Proposed provider: Resend through a Supabase Edge Function. Supabase documents
this integration. A verified sending domain and server API key are prerequisites;
neither is assumed to exist. No subscription or DNS change is authorized here.
Provider quotas and the expected recipient volume must be checked before launch.

## Delivery design

1. Insert the normal notification through its existing authorized workflow.
2. In that database transaction, enqueue one private email delivery per eligible
   recipient, using a unique `(notification_id, user_id)` constraint. Snapshot
   recipient IDs so later new accounts or role changes do not expand an old
   broadcast. Do not make provider HTTP requests inside this transaction.
3. A protected worker claims bounded batches using leases/row locks so concurrent
   invocations cannot process the same delivery. Invoke after commit for low
   latency and use a periodic drain as recovery for missed wake-ups. Target
   normal handoff within one minute, subject to provider limits; email arrival
   is not a realtime or inbox-placement guarantee.
4. Before the first send, recheck opt-in/type preference, current verified Auth
   email, account status, relevant workspace access and suppression status.
   Bind an immutable payload/address to that attempt. A changed address or lost
   permission cancels a pending/retry delivery rather than rerouting old content.
5. Send separately to each recipient with a stable provider idempotency key tied
   to that delivery. Never expose recipient lists in To/CC or send from a client.
6. Record provider acceptance separately from confirmed delivery. Verify provider
   webhook signatures, deduplicate webhook event IDs and handle out-of-order
   callbacks. Hard bounces and spam complaints suppress subsequent email to the
   affected address without disabling in-app or push delivery.

Email worker/provider failures must not retry the original user action, insert a
second in-app notification, rerun Web Push, or mark in-app records read. Email
queue insertion is transactional with the notification; external delivery is not.

Retry transient timeouts, 429 and server failures with bounded exponential
backoff/jitter and provider Retry-After guidance. Permanent validation failures
are terminal. Resend retains idempotency keys for 24 hours: keep automatic retries
within that window. If acceptance remains ambiguous beyond it, stop automatic
resending and reconcile manually; do not promise exactly-once inbox delivery.
Apply provider-wide concurrency/rate limits to large broadcasts. Expire unsent
deliveries at 24 hours, or sooner when an associated deadline is already past.

## Audience and content rules

- Personal notifications go only to their named account.
- Student/instructor broadcasts go only to that intended role; admin access to
  broadcast history does not make admins email recipients of student-only mail.
- An all-audience notification follows the existing all-audience definition.
- Preserve course/project recipients and existing actor-exclusion behavior.
  Do not infer new recipients from an email address supplied by the browser.
- Send all 13 existing supported types when selected: task assigned, task
  completed, task due soon, project update, project announcement, new enrollment,
  new event, system alert, urgent admin, info, announcement, emergency and holiday.
  Unknown future types need an explicit mapping before email is enabled for them.
- Each message includes the same title and message in escaped HTML and plain
  text, readable timing, a DevSched identity and an "Open in DevSched" button.
  Validate links against `https://devsched.dcsbisu.com`; never include session
  tokens or bypass login/role checks. Unavailable records show a safe fallback.
- No attachments, automatic email replies, read/open tracking, grading details
  beyond existing notification content, or marketing mail in this first release.

Announcements remain online-only to publish. A durable server email outbox for
an already published announcement is distinct from queuing an offline post.

## Preferences and unsubscribe

- Add `email_enabled` default false and independent `email_prefs` to the existing
  own-row settings. Keep `prefs` and `push_enabled` compatible with existing push.
  All supported email types initially selected behind the disabled master switch.
- Add an Email notifications section for every role showing the verified account
  destination, enable switch, type controls, saving/error/retry feedback and a
  verification explanation where necessary. Do not add a separate arbitrary
  destination address. No repeated permission popup.
- Persist settings server-side across devices. Apply channel/type updates
  atomically so concurrent email and push saves cannot overwrite each other.
  Existing push toggles must preserve email settings, and vice versa.
- Keep email controls available even when Web Push is unsupported or blocked.
  Save failures must not show success. Offline changes must not pretend to have
  reached the server; disable saving with a clear connection explanation.
- Include a Preferences link and a scoped, revocable unsubscribe capability.
  Support one-click POST unsubscribe without login; GET renders confirmation
  rather than changing preferences, avoiding link-scanner side effects.
  Unsubscribe stops unsent email; it cannot recall provider-accepted messages.
- Disabling event email never disables signup confirmation, password reset or
  account security mail. Supabase Auth email configuration remains separate.

## Private data and operations

Keep delivery jobs, destination snapshots, provider event IDs and suppressions
in a private server-only schema with appropriate grants/RLS. Ordinary accounts
cannot enqueue mail, inspect other users' destinations, forge send results or
clear provider suppressions. Public settings expose only the owner's choices.
Authenticate worker calls; read canonical records rather than trusting webhook
content or client-provided recipient fields. Validate provider callbacks.

Keep credentials in server secrets/Vault, never in `VITE_*`, tracked environment
files, SQL literals or logs. Redact email addresses and message bodies in routine
logs. Retain detailed terminal job records for 30 days, with compact delivery
deduplication/suppression records retained while their notification/account
requires them. Replays must not bypass dedupe or re-enable suppressed addresses.
Provide a server-side sending switch, counts for pending/failed/suppressed jobs,
and a way to diagnose failures without exposing private content to students.
Do not add a broad admin messaging dashboard in the first release.

## Proposed implementation sequence and acceptance

| Stage | Work | Exit evidence |
| --- | --- | --- |
| 1. Contract and setup | Finalize provider/sender, enumerate producer-to-recipient fixtures, verify local Docker services and captured inbox. | No outbound production mail; baseline in-app/push fixtures documented. |
| 2. Data and worker | Add settings, private outbox, recipient snapshot, leases, idempotent worker, bounded retries, suppression/webhook handling and kill switch. | Own-row/RLS denial, rollback, concurrent workers, replay, 429/timeout/crash and audience-isolation tests pass locally. |
| 3. Email and preferences | Add escaped HTML/plain text, safe links, unsubscribe, independent role-neutral email controls and atomic preference writes. | All roles can opt in/out; push-disabled browser works; failed/offline saves are honest; login/security mail unaffected. |
| 4. Integration QA | Exercise all supported types, direct/broadcast/course/project audiences, account changes, deletion, lost access and large batches. | One expected email per opted-in eligible recipient; no historical mail, cross-role leak, duplicate notification or push regression. |
| 5. Readiness and controlled rollout | Full app/repository gates, Codex review, provider/domain setup, migrations/function/frontend rollout with sending disabled, then allowlisted canary. | Separate authorized publication and canary acceptance; only then consider enabling normal opted-in delivery. |

Testing uses local Supabase Docker and fake accounts. Auth's captured inbox alone
does not intercept an Edge Function's Resend HTTP calls: inject a local mail
transport/capture endpoint for notification email, plus a fake provider for
idempotency, errors and webhook tests. Never use a live provider key for the local
test suite. Use an explicitly approved test recipient for final real-provider
delivery, bounce/reporting and mobile email-link acceptance.

Use Playwright for role/desktop/responsive tests and mobile-mcp for installed PWA
and email-link behavior when a device and suitable test mail client are available.
Verify device connectivity first and report unavailable coverage. Include
Lighthouse MCP for changed preferences pages, clearly separating authenticated
coverage from any sign-in redirect. Inspect light/dark, keyboard, narrow widths,
long addresses and reduced motion. Run `npm run gate`, relevant Edge Function and
database tests, repository checks where applicable, and required Codex review.

## Rollback and launch dependencies

Disable sending first and stop workers; leave in-app/push running. Cancel or
quarantine pending deliveries so re-enabling cannot flush stale mail. Retain
compatible additive settings/schema until rollback is verified. No destructive
queue cleanup or hosted migration is authorized by this plan.

Before production: select provider, verify sender/domain ownership and required
DNS records, set server secrets and canonical site URL, establish sending limits,
deploy worker/callback schedules, test capture/recovery, and approve a real test
recipient. Actual inbox delivery and spam placement are separate from API
acceptance and cannot be guaranteed by local tests.

## References

- [Supabase: Sending emails from Edge Functions](https://supabase.com/docs/guides/functions/examples/send-emails)
- [Supabase: Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)
- [Resend: Idempotency keys and their 24-hour window](https://resend.com/docs/dashboard/emails/idempotency-keys)
- [Resend: Delivery, failure, bounce and complaint events](https://resend.com/docs/webhooks/event-types)
