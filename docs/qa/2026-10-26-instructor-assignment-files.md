# Instructor assignment files acceptance

## Result

Assigned instructors and admins can publish private activity sheets/templates
on course assignments. Enrolled students can download them separately from
their own submission files. Five files, 10 MB each, use the existing supported
PDF/Office/image formats. Uploads require internet and explicit Save Files.

The assignment creation form explains that the assignment is saved and opened
before adding files. Failed/stale saves retain selections; lost-response retries
reuse the operation and do not overwrite newer server data. Archived courses
retain authorized downloads and preserve read-only file drafts.

## Verification

- 759 Vitest tests in 124 files passed after the final guidance correction.
- All 16 isolated database suites passed, including instruction purpose,
  authority/reassignment, revision/retry, publication/cleanup and archive cases.
- Typecheck, ESLint, production build, design checks, PWA verification and
  contrast audit passed. Repository validation passed for 18 skills. Design
  checks retain three pre-existing orphan-token warnings.
- Local Docker HTTP/Storage checks used fictional accounts with outbound email
  disabled: instructor publication reached the student in realtime; private
  download bytes and original filename matched; unauthorized instructor reads,
  upload reservation and student publication were denied. Student submission
  uploads still reached the instructor separately. Cancellation retained the
  draft and existing published file.
- Desktop and 390 px dark/reduced-motion layouts were inspected. Android 15
  DevSched_QA Chrome selected a PDF using the native Downloads picker and
  published it using touch Save Files. The new download appeared successfully.
  No physical device was available; this does not establish installed-PWA
  coverage on the user's phone. Mobile MCP element references were unstable
  across native transitions; screenshots and verified coordinates completed
  the touch checks.
- Lighthouse MCP targeted local /courses in desktop and mobile modes; the
  unauthenticated audit redirected to /auth and scored 100 accessibility and
  100 best practices. It did not audit protected assignment controls or establish
  performance scores for this feature.
- Codex review found no actionable defects. Independent whole-feature review
  identified misplaced creation guidance; it was moved from Course Stream to
  Assignments and regression tested. Follow-up Codex review also found no
  actionable defects. No other actionable findings were reported. Owned local
  test accounts, academic fixtures, uploaded blobs and detached cleanup rows
  were removed; temporary emulator file and port mappings were removed too.

## Deployment boundary

Backend commit e1784f1 contains migration
20261026090000_assignment_instruction_files.sql. Hosted Supabase applied it as
journal version `20261026162047`; the instruction columns and both RPCs were
verified. PR #62 merged as `8931f47`; CI `40358823627` and FTP deployment
`40358823609` passed. No production academic records or real recipients were
used for these tests.
