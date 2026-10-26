# Course collaboration operations

Implementation and schema checks are local. This document does not authorize
hosted migrations, publication or deployment. Merging master automatically
deploys the frontend, so do not merge before separately authorized prerequisites.

Hosted prerequisites were authorized and applied on 2026-10-26; see
[the scoped verification record](2026-10-26-hosted-collaboration-rollout.md).
The authorization requirement above describes future rollouts, not an outstanding
permission request for this approved release.

## Prerequisites and activation

1. Record the deployed frontend revision, hosted migration inventory and backup
   of affected projects, tasks, memberships and activity. Confirm existing
   admission/authority helpers and the coursework prerequisites in
   [coursework operations](coursework-operations.md). The local Docker schema
   is not evidence that hosted Supabase has these changes.
2. Apply the reviewed additive migrations in order through the authorized
   Supabase workflow:
   - `20261025055000_creation_retries.sql`
   - `20261025060000_project_submission.sql`
   - `20261025070000_workspace_chat.sql`
3. Confirm authenticated RPC grants, revoked direct write bypasses and RLS.
   Browser builds receive only the public project URL/anon key. Service-role
   credentials remain server-side; no new chat sending provider is required.
4. Verify `supabase_realtime` includes `project_submission_events`,
   `chat_messages` and `chat_room_reads`, together with the existing project,
   membership and enrollment publications. Reports and report events must not
   join the publication. Message updates use default replica identity; removed
   text is cleared. Read-state DELETE exposes only its opaque UUID primary key.
5. In separately authorized hosted test accounts, verify current student leader
   and individual-owner submit/unsubmit, stale revisions, old-client task-write
   rejection while submitted, enrollment removal and instructor reassignment.
   Confirm course/group isolation, revocation on existing realtime channels,
   private own-report visibility and moderator-only resolution.
6. Only then activate the frontend. Check legacy course/assignment/task links,
   desktop/mobile categories, exact created-record navigation and the genuine
   waiting-worker update path. Confirm the installed app loads the expected
   revision; use the existing recovery page only if CDN verification is required.

Legacy health/completed task status does not imply a submitted project. The
new submission state starts separately; do not bulk submit legacy records.
Server guards remain effective for old clients even if they lack the new UI.
Course/project comments and announcements retain their separate roles.

## Runtime expectations

- Submit/unsubmit use expected revisions and stable operation IDs. A replay
  confirms the original outcome and current state without repeating transitions.
  Rejected queued task edits stay visible for explicit retry/discard; unsubmit
  permits the authorized student to reopen work before retrying.
- Chat rooms are lazy and unique. Successful send retries do not consume new
  quota; the account-wide limit is 30 new sends/minute. Rooms serialize committed
  sequences, and history/report lists use bounded keyset pages.
- Chat is in-app only: no task/announcement notification, push or email job is
  generated. No persistent offline message queue/history is introduced. A draft
  is lost when its mounted account/scope is destroyed or the app is closed.
- Deletion clears message bodies and leaves tombstones. Reports contain reason
  and metadata without a copied body. Moderators resolve cases explicitly;
  reporters can inspect only their own statuses. No purge scheduler is added.
- Monitor RPC failures, revision conflicts, quota denials and realtime health
  without logging private message bodies, tokens or report reasons.

## Local verification

Use the dedicated isolated Docker stack with outbound email disabled:

```sh
npm run gate
node scripts/test-creation-retries.mjs
node scripts/test-project-submission-local.mjs
node scripts/test-workspace-chat-local.mjs
```

The two `-local` scripts require `SUPABASE_LOCAL_WORKDIR` pointing to the isolated
stack and refuse unknown/hosted targets. Inspect each script's prerequisites
before running; do not substitute production credentials. Browser/device checks
use separate fictional accounts, with cleanup recorded in the dated QA report.
Use Playwright, Mobile MCP and Lighthouse MCP; report unavailable device coverage.

## Recovery

Restore the previous compatible frontend or disable new entry points first.
Preserve submission histories, chat tombstones, reports and retry receipts.
Do not drop schema or delete academic records as a rollback. Keep server locks
protecting submitted projects; if work must reopen, use the authorized unsubmit
workflow rather than updating protected fields directly. Reconcile the failure
and test compatibility before reactivating the frontend.
