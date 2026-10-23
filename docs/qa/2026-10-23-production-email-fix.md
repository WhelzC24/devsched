# Production email backend correction

Date: 2026-10-23. Project: `iklqdixtskocmvvqfxnb`.
Site: https://devsched.dcsbisu.com.

The user authorized fixing the two blockers in the
[production smoke test](2026-10-23-production-email-smoke.md).
Email sending remains disabled. No provider/domain configuration, live message,
hosting security change, push or PR is included in this correction.

## Applied backend

Supabase MCP confirmed the project URL and the absence of both the settings
RPC and private delivery configuration. The existing reviewed SQL was applied
without changing its contents:

- `20261023091542_email_notification_delivery.sql`
- `20261023091554_email_notification_recovery_schedule.sql`

MCP assigned these hosted migration versions. The local files were renamed to
match the recorded versions, and the isolated database test and implementation
plan references were updated. This avoids treating the same SQL as two pending
migrations in later CLI workflows. Do not reapply the old filenames.

The following reviewed Edge entrypoints were deployed through Supabase MCP as
active version 1 functions:

- `send-email-notifications`
- `email-notification-webhook`
- `unsubscribe-email-notifications`

They perform their own worker-secret, signed-webhook or scoped-capability
authorization, so gateway JWT verification is off as specified by the runbook.
Existing push and Classroom functions were not changed.

## Verified production behavior

- Student, instructor and admin demo accounts load email preferences with no
  error. Their email switches are available and initially off.
- The student preference save returned HTTP 200, persisted across reload and was
  restored to its original off state. No message was sent during that test.
- Mobile Preferences had no horizontal overflow at 390 px. The successful
  admin state was captured locally; demo accounts were signed out afterward.
- Database sending configuration is false; opted-in account count and delivery
  row count were both zero after the browser test. No worker Vault wiring was
  added. The drain/retention cron jobs are installed and active.
- Settings RPC access is granted to authenticated accounts, denied to anonymous
  callers. Worker delivery/authorization/completion/provider-event RPCs are
  denied to both anonymous and ordinary authenticated callers.
- All private email tables have RLS enabled. Direct client access remains
  revoked; no permissive policy was added to silence advisor output.
- Deployed endpoints reject unconfigured or invalid requests: worker POST 503
  "Worker unavailable", webhook POST 503 "Webhook unavailable", unsubscribe
  POST without a token 400 "Invalid unsubscribe link". These are deliberate
  guards, not proof that live provider delivery is configured.

## Validation

- `node scripts/test-email-notifications.mjs`: PASS before hosted application
  and again after aligning the local migration filenames.
- `npm run test:email:local`: PASS against healthy Docker `devsched-agent-qa`,
  including real PostgreSQL concurrency/recovery; fixture removed and previous
  sending state restored.
- Focused Vitest: 4 files / 46 tests passed for settings hooks/UI, unsubscribe
  and pure worker/transport/endpoint logic.
- `./scripts/validate.sh` through Git Bash: PASS, including installer integration
  and 18 checked skills.
- `npm run gate`: PASS, 86 files / 512 tests, all seven database suites,
  TypeScript, ESLint, production build, design lint/tokens, PWA and contrast.
  Design lint retained its three existing orphan-token warnings (zero errors).
- `codex review --uncommitted`: completed with no actionable regressions.
  Reviewer confirmed unchanged migration SQL/order, updated references and a
  passing isolated database test/whitespace check. Production claims above were
  verified by the implementing session, not independently by that local review.

Hosted security advisors include existing pg_net-in-public and leaked-password
protection notices. The new private email tables are flagged for RLS without
policies intentionally: they are inaccessible to clients. The new own-account
RPCs and capability-scoped unsubscribe RPC are intentionally executable security
definers; their guards and revoked worker access were checked. These advisory
categories are not represented as a clean, warning-free production report.

## Remaining blocker and delivery prerequisites

The existing browser initially continued receiving HTTP 403 for `/sw.js` from Hostinger CDN.
The user confirmed only the instructor/server administrator has hPanel/CDN
access. A [ready-to-forward support request](hostinger-service-worker-support-request.md)
contains the exact request ID, time, reproduction and acceptance steps. It was
not sent to anyone. No global CDN protection or application cache was disabled.

Subsequent foreground recovery succeeded in that same browser: navigating to
`/api/pwa-refresh` reached the network using the old worker's `/api` navigation
cache exclusion, completed the normal challenge, and allowed `update()` to
install the new worker. Releasing all site documents and reopening loaded the
current bundle with an active controlling worker, no waiting worker and HTTP
200 JavaScript for `/sw.js`. No storage clearing, unregister, token fabrication,
hosting setting or application-code change was used. The handoff now includes
this temporary workaround. The CDN may challenge again after verification
expires; a permanent exception remains an administrator/support dependency.

Post-fix Lighthouse MCP against production `/auth` in desktop mode again
returned null scores. Earlier desktop/mobile audit failures on this unchanged
frontend remain recorded in the smoke test; no Lighthouse pass is claimed.
Mobile MCP again reported no connected device/emulator. Installed-device and
email-client link acceptance remain unavailable.

Provider sender/domain/DNS, secrets, signed live callbacks and an approved
recipient canary are still required before actual notification email can send.
The [operations runbook](email-notification-operations.md) remains the controlled
activation procedure. Fixing preferences does not imply email delivery is live.
