# Assigned-course lifecycle verification

Implemented current-assigned-instructor/admin metadata editing, Active/Archived
Courses, archive/restore, exact-name permanent deletion and class-code copying.
Course origin does not grant continuing management after reassignment. Archive
locks academic writes while retaining authorized history, downloads, staff
metadata editing and safety moderation. Personal work remains separate.

## Automated evidence

- Missing lifecycle RPC and missing shared controls were observed failing before
  implementation. The PostgreSQL suite covers role/inactive/reassignment denial,
  immutable archive attribution, revisions, operation retries/payload mismatch,
  direct academic/activity write denial, retained reads, moderation, >1000-row
  counts, explicit course-project deletion and detached upload metadata.
- Shared UI regressions cover stale edit drafts/revisions, exact server-preview
  names/counts, offline controls and clipboard success/failure. Admin realtime
  refresh has a failing-then-passing regression.
- Full initial gate: 748 tests/122 files and all DB/build/design/PWA/contrast
  checks passed. After the admin regression was added, an unrestricted run hit
  three existing 5-second timeouts under emulator load. The final run used
  `npx vitest run --maxWorkers=2`: 749 tests/123 files passed, without increasing
  timeouts or weakening assertions. Typecheck, full ESLint, all 15 DB suites,
  production build, design lint/tokens, PWA and contrast checks also passed.
- Repository validation passed (18 skills and installer integration).

## Runtime evidence

Only the isolated Docker project `devsched-agent-qa`, API 127.0.0.1:55421, was
modified. Outbound email remained disabled. All temporary users were fictional.

- Actual HTTP checks: assigned instructor manages an admin-origin course;
  archive retries confirm the same result; students cannot manage the course or
  write project tasks after archival; restore succeeds.
- Two actual PostgreSQL transaction races: an already accepted task write
  completes before archive, and an archive holding the parent lock rejects the
  subsequent task write. No archived task write was accepted.
- Desktop 1440px instructor, 1100px admin and 390px student browser checks:
  metadata edits arrive in the student list without reload; students have no
  management controls; archived course/project reads remain; task creation stops;
  an unsent chat draft survives the read-only transition. Clipboard toast and
  edit/archive/restore/delete dialogs were exercised. Delete focus stayed inside
  the native modal across 16 Tab presses; exact typed confirmation was required.
- A real admin UI permanent deletion removed the course and its project, not a
  detached personal project. A pending signed upload token still uploaded after
  academic deletion, while retained metadata prevented premature cleanup. After
  simulating the documented expiry window for this owned test row, Storage-first
  cleanup removed the object and metadata. An independent Resources object
  survived course deletion and was removed separately during fixture cleanup.
- Mobile MCP found no physical phone. The existing Android 15 emulator was used:
  native touch opened and confirmed Restore Course, returned to Active Courses,
  and showed no horizontal overflow at 412px. Native screenshots confirmed the
  card/dialog layout. Chrome CDP supported fixture setup and assertions; it does
  not replace the recorded native touch check. The emulator and task-owned ADB
  mappings were stopped/removed afterward.
- Lighthouse MCP desktop/mobile requested local `/courses` and redirected to
  `/auth`: accessibility 100, best practices 100 in both modes. These scores cover
  the public authentication surface, not authenticated course controls.
- Owned courses, projects, temporary accounts, test Storage objects and credential
  fixtures were removed. Physical installed-PWA and all-language keyboard
  certification remain outside this bounded acceptance.

## Review disposition

The fresh independent review found two actionable defects: direct clearing of
archive attribution and hidden archived Student Progress. Both were reproduced
before correction; the attribution regression and runtime progress display pass
after correction. The full suite was rerun afterward.

The first Codex review proposed rejecting all archived metadata edits. That is
not actionable: the design explicitly retains staff Edit, Restore and reassignment
in archives. A regression now confirms metadata edits preserve archived state.
Changing this would remove an approved staff capability. The final `codex review --uncommitted` completed successfully with no actionable
findings after the fixes.

## Publication boundary

The user separately authorized hosted activation. Supabase MCP applied
`20261026080000_course_lifecycle.sql` as hosted migration name `course_lifecycle`,
journal version `20261026150407`. Compare names when reconciling the MCP-generated
journal version with the source filename. A restricted scoped pre-rollout backup
of affected academic data and function definitions is stored outside Git
(SHA256 `21A7F32FAA295F51B49B337A500067F2F15EA51947FF7A3B532854778B53B2C7`).

Hosted checks confirmed all 10 courses remain active, 16 lifecycle triggers are
installed, authenticated management RPC access is granted, anonymous execution is
denied, and clients cannot insert private management permits. No existing course
was archived or deleted as part of activation.

PR #61 merged as `1d22378a77f26eb6c8992a5cbe6d5c19b04af7e8` after successful
PR CI. Production CI run 40346553902 and FTP deployment run 40346554037 passed.
A fresh public browser check confirmed the current deployed main bundle and the
new Courses asset (HTTP 200, archive controls present). Production academic
mutations were not used for smoke testing; functional mutation evidence above
comes from isolated Docker fixtures.

The earlier independent frontend fixes are already deployed through PR #60,
merge `0fe6dce6756714e9c56cdd55bffbaaffdbcd7c7f`. CI run 40341250385 and FTP run
40341250625 passed. A fresh production browser check at 1440/390px confirmed the
bare URL reaches `/auth?view=intro` with the introduction heading and no overflow.
