# Hosted coursework and collaboration rollout

The user authorized production prerequisites, hourly cleanup, PR publication and
merge on 2026-10-26. This record covers backend preparation before frontend
publication; GitHub PR/check/deployment results identify the subsequent revision.

## Backup and migrations

- Saved a restricted-access, checksum-verified snapshot outside the repository.
  It contains affected academic rows, Storage bucket configuration, policies,
  function definitions, columns, constraints and triggers. It is a scoped
  rollback aid, not a full database/PITR backup or a copy of Storage objects.
- Pre/post row counts matched:21 tasks,2 assignment submissions,8 projects,
  12 memberships,66 activity rows and15 project comments.
- Applied all eight reviewed migrations through Supabase MCP, in source order:
  coursework editing, assignment attachments, submission revision, points,
  file retention, creation retries, project submission and workspace chat.
  Hosted migration history confirms all eight names. Supabase MCP assigns
  hosted execution timestamps; source migration filenames retain their original
  versions. Match the recorded names when reconciling histories; do not reapply
  the same migration merely because its hosted timestamp differs.
- Confirmed `assignment-files` is private,10MiB, with the six expected MIME types.
  All eight new public tables have RLS enabled. Authenticated direct chat inserts
  and submission updates are denied; anonymous submit execution is denied.
- Realtime includes chat messages, opaque-key read state, project submission
  events and existing project/membership/enrollment/course tables. Reports and
  report events are excluded from the publication.

## Hosted checks

- Used rollback-only synthetic course/project/task/chat rows and existing active
  role identities inside one bounded SQL transaction. Verified student leader
  submit/unsubmit, submitted-task write rejection, instructor submit denial,
  member room read and denial immediately after synthetic membership removal.
  Rolled back everything; zero synthetic courses/projects remain. No real
  academic row was edited and no notification transaction was committed.
- This is hosted database/RPC authority evidence, not a hosted browser or live
  WebSocket certification. Isolated local HTTP/WebSocket race and revocation
  evidence remains in the prior QA report. Physical OPPO and all-language IME
  coverage remain unavailable.

## Hourly upload cleanup

- Added `.github/workflows/assignment-upload-cleanup.yml`: hourly at minute17
  UTC, plus manual dispatch, Node24, read-only repository access, ten-minute
  timeout and serialized runs. No pull-request trigger receives credentials.
- Stored the existing server credential as the encrypted GitHub Actions secret
  `SUPABASE_SERVICE_ROLE_KEY`. It is scoped to the cleanup step and never a Vite
  variable. The URL uses the existing `VITE_SUPABASE_URL` secret.
- Dependencies install from the lockfile with lifecycle scripts disabled. The
  cleanup step runs the previously tested bounded Storage-first cleanup script.
  A hosted invocation succeeded and processed0 expired candidates. The scheduled
  workflow becomes active on master; dispatch it after merge to verify GitHub's
  execution environment before relying on the hourly schedule.
- YAML/invariants, repository validation (18 skills and installer integration)
  and `codex review --uncommitted` passed for this additional workflow. Reused
  unchanged application evidence:732 tests/120 files, full local gate and
  independent whole-branch review plus verified fixes.

Frontend rollback restores a compatible prior build while preserving new data
and server guards. Do not drop the schema or bulk-delete academic work. Keep
the backup private; it contains academic records. See the coursework and
collaboration operations documents for runtime/recovery details.
