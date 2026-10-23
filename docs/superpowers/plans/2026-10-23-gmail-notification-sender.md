# Gmail notification sender implementation plan

**Goal:** Send existing opted-in notification emails through an authorized Google mailbox without changing DNS or frontend role behavior.

**Architecture:** Gmail SMTP over implicit TLS on port 465, using server-only App Password credentials. Retain the private outbox, access checks, unsubscribe endpoint and disabled-by-default rollout. Before a non-idempotent SMTP attempt, atomically reserve the delivery as uncertain; crashes and ambiguous acknowledgments must never cause automatic duplicate sends. Explicit temporary rejections may retry. Existing Resend support remains available for historical callbacks/local capture, but Gmail is the production worker transport.

**Spec:** User request to use Gmail; existing opt-in notification proposal and account/role boundaries in SPEC.md. School-managed accounts must permit App Passwords. No normal Google password, DNS changes, automatic opt-in, live user email, provider activation or publication is authorized by this local implementation.

## Tasks

- [x] Add failing SMTP transport tests for single-recipient MIME content, sender binding, TLS settings, rejection classification, ambiguous outcomes and secret redaction. Implement a narrow injectable Gmail transport and pinned Nodemailer runtime adapter; preserve local HTTP capture.
- [x] Add failing queue tests and an additive migration for atomic Gmail send reservations, non-reclaimable uncertain outcomes, bounded rolling-day sending budget, stale leases, opt-out and service-role-only access. Wire Gmail reservation/finalization into the worker without altering existing Resend operations.
- [x] Test real SMTP against an isolated local capture server and actual local Docker database concurrency. Keep credentials and synthetic inboxes out of Git; confirm no real Gmail or school mailbox receives test messages.
- [x] Update operations instructions, README and task status with required secrets, Gmail limits, uncertain-send reconciliation and absent delivery/bounce callbacks. Run the full gate, repository validation where applicable, Deno runtime checks and independent Codex review; fix actionable findings and commit local batches.
- [x] Separately authorized hosted rollout completed: migration/endpoints deployed, worker secret/Vault and schedules configured, Gmail authenticated, and one approved canary accepted with one attempt. User confirmed arrival in Inbox.
- [x] User separately authorized normal delivery after Inbox confirmation. Both gates are enabled and the canary allowlist is cleared; recipient opt-in/type/access checks remain enforced. No Git push, PR or merge in this rollout.

## Review focus

- Process dies or database write fails after Gmail accepts: retain uncertain state instead of replaying SMTP.
- Lost connection during DATA versus an explicit 4xx rejection: only known non-acceptance is retryable.
- Two workers target one lease or many recipients: atomic reservation and shared daily budget prevent duplicates and quota races.
- Opt-out, address changes, expired tasks or wrong audience: existing final authorization remains mandatory.
- Sender credentials unavailable or school policy forbids App Passwords: fail closed, keep sending off and explain the exact remaining setup.

## Verification boundaries

No frontend change is planned. Reuse the completed all-role mobile/desktop Preferences evidence and tests for unchanged UI; npm tests are not installed-device evidence. Local mobile MCP has no connected device. Production Lighthouse mobile/desktop returned null scores during the preceding CDN investigation; no audit pass is claimed. Gmail delivery and Google mailbox quota behavior require a separately controlled live canary.

Ruling: all socket/CONN failures without an explicit SMTP rejection remain
uncertain, because a library command label cannot prove DATA was not accepted.
Connection/authentication verification happens before the queue is claimed.
Ruling: preserve cancellation across re-enabling with a durable marker on the
reserved delivery. A later known rejection must not resurrect the old message.
