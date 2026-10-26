# Coursework uploads and gradesheet operations

This release is implemented and tested locally. Hosted rollout requires separate
authorization. Do not deploy the new frontend before its backend prerequisites.

The user authorized hosted rollout on 2026-10-26. The eight combined coursework
and collaboration migrations and cleanup command passed hosted checks; see
[the rollout record](2026-10-26-hosted-collaboration-rollout.md). Frontend
publication and GitHub scheduler execution are verified against their exact runs.

## Backend prerequisites

Back up affected tasks, submissions, review history and Storage configuration.
Apply these additive migrations in order through the authorized Supabase workflow:

1. `20261025010000_coursework_editing.sql`
2. `20261025020000_assignment_attachments.sql`
3. `20261025030000_assignment_submission_revision.sql`
4. `20261025040000_assignment_points.sql`
5. `20261025050000_assignment_file_retention.sql`

Confirm the `assignment-files` bucket is private with a 10 MiB limit and its MIME
allowlist. Verify active student ownership and current instructor/admin authority
before frontend activation. Existing text/link submissions and legacy numeric
grades remain intact. Legacy assignments have an unknown maximum until set by
the instructor; new course assignments default to 100 points.

After any grading at a known scale, maximum points remain locked even when all
work is returned or removed. Historical reviews record their original maximum;
legacy history whose maximum was never recorded remains explicitly unknown.

## Required abandoned-file cleanup

Configure an hourly trusted Node 24 scheduler to run from the repository root:

```sh
node scripts/cleanup-assignment-uploads.mjs
```

Provide `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` through server-side secret
storage. Never prefix the service key with `VITE_`, include it in a build, put it
in a URL, or commit it. The frontend FTP account does not need this key. A trusted
external runner can execute this job; no Hostinger panel change is required.
The local implementation does not install a hosted scheduler automatically.
Configure and verify it before enabling hosted uploads.

Each invocation claims at most 100 expired, unattached candidates. Candidates
expire after 24 hours; cleanup waits another 2 hours 5 minutes to outlast signed
upload tokens. Claims have a five-minute retry lease. Committed objects are never
selected. Assignment, submission or account removal retains object cleanup
metadata instead of losing the object path. Deletion uses the Storage API first;
metadata is removed only after the object is absent. Do not delete directly from
`storage.objects`.

Monitor job failures and oldest expired candidates. If a backlog exceeds 100,
run another bounded invocation. Do not clear candidate metadata to hide errors.
Failed cleanup retains it for a later retry. Download links expire after 60
seconds; access revocation blocks new links but cannot recall an already issued
link during its short lifetime.

## Local verification

Set `SUPABASE_LOCAL_WORKDIR` to the isolated Docker stack, then run:

```sh
npm run gate
node scripts/test-coursework-local.mjs
```

The integration script refuses endpoints other than its explicit loopback QA
stack and requires local email delivery disabled. It creates confirmed disposable
accounts without sending email and removes its records/files afterward. The
optional `--keep` mode retains a fixture for browser/device checks only after
verifying its credential file is Git-ignored; it refuses to overwrite an existing
retained fixture. Clean up retained fixtures after browser acceptance.

Verify instruction conflicts, submission retries, real private uploads/downloads,
grade privacy, enrollment/instructor revocation, cleanup, realtime and all three
role views. Use Playwright, mobile-mcp and Lighthouse MCP; record which checks
actually ran. Ordinary unit tests do not establish installed-device acceptance.

## Rollback

If activation fails, restore the previous frontend or disable the new entry
points while preserving submitted objects, metadata and grades. Keep cleanup
limited to expired unattached files. Avoid destructive schema rollback or bulk
object deletion. Reconcile failures before retrying publication.
