# Email Notifications Implementation Plan

> For agentic workers: implement the approved proposal task by task with failing
> tests first, coherent local commits, and one whole-change Codex review at the end.

Goal: optional email delivery of existing notifications for all roles.
Architecture: private transactional outbox, leased server worker, independently
saved email preferences, Resend adapter and local capture transport.
Tech stack: PostgreSQL, Supabase Edge Functions, TypeScript, React, Vitest.
Spec: [Approved proposal](2026-10-22-email-notification-proposal.md).

## Constraints and decisions

- Email defaults off. Existing notification producers and push delivery remain intact.
- Never send production email during development. Server and database sending
  switches default off; no hosted migrations or function deployment in this task.
- No history replay or offline announcement publication.
- Provider secrets are server-only. Local capture is a separate transport, not
  the assumption that Auth's inbox intercepts provider API calls.
- Native managed worktree creation failed to resolve the MSYS repository root;
  use the native Windows Git worktree at `devsched-email-notifications` instead.
- Execute the approved sequence without another planning approval round. UI and
  provider code have independent file ownership and can run in parallel after
  these RPC contracts are fixed.

## Database/worker contract

- `get_email_notification_settings()` returns JSON
  `{ enabled, prefs, email, verified, suppressed }` for auth.uid() only.
- `set_email_notification_preference(p_enabled boolean, p_type text default null)`
  atomically sets the master switch or one known type; returns the same JSON.
  Master enable requires a verified Auth address. Never overwrites push fields.
- `claim_email_deliveries(p_limit integer default 10)` is service-role-only and
  returns JSON jobs `{ id, lease_token, attempts, payload }`; payload contains
  `{ to, title, message, link, created_at, unsubscribe_token }`. Claim validates
  current recipient access/preferences/address and persists the first payload.
- `finish_email_delivery(p_id uuid, p_lease uuid, p_result text,
  p_provider_id text default null, p_retry_seconds integer default null)` is
  service-role-only. Results are accepted/retry/failed; update requires live lease.
- `record_email_provider_event(p_event_id text, p_provider_id text, p_kind text,
  p_delivery_id uuid default null)`
  stores deduplicated delivered/bounced/complained/failed events. Events arriving
  before the accepted response are reconciled when that response is persisted.
  A signed provider delivery tag also correlates callbacks when that response
  was lost and opt-out cancelled retry.
- `unsubscribe_notification_email(p_token uuid)` is a scoped anonymous capability;
  it disables only email, is idempotent, and never exposes the account identity.

## Review focus

- Role-specific broadcasts must not email admins merely because admins can read history.
- Address/preference changes while a job waits or retries cancel the old delivery.
- A timeout after provider acceptance must retry the same immutable payload/key.
- Failed saves and account switches must never display another account's settings.
- Provider callbacks can duplicate, reorder or arrive before worker completion.

## Task 1: Data, preferences RPC and private outbox

Files: generated `supabase/migrations/20261023091542_email_notification_delivery.sql`,
`scripts/test-email-notifications.mjs`, package.json test:db.

- [x] Write failing database assertions for defaults/own-row permissions, atomic
  channel/type updates, audience snapshot, uniqueness, rollback, leases, expiry,
  opt-out/address/access changes, callbacks and unsubscribe.
- [x] Run the test, observe missing RPC/outbox failure, implement the migration,
  then run the database suite to green.
- [x] Apply only to the verified local QA stack; validate grants/RLS and actual
  Postgres concurrency in disposable transaction/fixture records. Commit.

## Task 2: Server mail transport, worker and endpoints

Files: `supabase/functions/notification-email/` modules and tests;
`supabase/functions/send-email-notifications/index.ts`,
`supabase/functions/email-notification-webhook/index.ts`,
`supabase/functions/unsubscribe-email-notifications/index.ts`.

- [x] Write failing tests for HTML/text escaping, canonical safe links, provider
  idempotency, retry classification, rate limiting, worker authentication and
  disabled sending, signed callback validation, GET confirmation/POST unsubscribe.
- [x] Implement small dependency-injected handlers, pinned runtime adapter and
  localhost-only capture adapter. Never use browser-supplied mail recipients.
- [x] Test timeouts, 429, permanent failure, malformed responses and duplicate
  callbacks against fake provider/capture. Commit verified server code.

## Task 3: Independent email preferences UI

Files: `src/hooks/useEmailNotifications.ts`,
`src/features/notifications/EmailNotificationSettings.tsx`, corresponding tests,
and `src/pages/Preferences.tsx` integration.

- [x] Write failing tests for opt-in, independent type settings, verified email,
  unsupported push browser, offline/failed save, account change and retry.
- [x] Implement the two preference RPC calls above, account-isolated state and
  accessible save/error feedback. Keep network access inside the hook.
- [x] Add the component independently of push support to every role's existing
  Preferences route. Run affected tests/typecheck. Commit.

## Task 4: Integration, readiness and operations

Files: docs/qa/email verification and server setup/runbook; package.json gates
include database/email tests. Preserve the proposal as the requirements record.

- [x] Verify local worker/capture end to end for each role and representative
  direct/course/project/broadcast types without live outbound mail.
- [x] Verify preference UI via Playwright desktop/mobile/dark/keyboard. Include
  Lighthouse MCP; mobile-mcp currently has no device, report that limitation.
- [x] Run full app/repository gates and `codex review` covering all new commits
  plus any remaining working changes; fix actionable findings and revalidate.
- [x] Document provider/DNS/secrets/scheduler, retention and kill-switch rollout,
  rollback, test evidence and remaining live delivery acceptance. Sync verified
  task changes to the main local folder. No push, PR, merge or deployment.
