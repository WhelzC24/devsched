# Coursework evaluation feedback design

Status: user approved the proposed scope on 2026-10-25; implementation pending.

## Intent

Address evaluator requests for activity file uploads, a simpler unified interface,
an assignment gradesheet, and editable published instructions. Extend the existing
course workspace. The user explicitly selected DevSched assignment scores only.
Private source photographs and their machine-specific locations stay outside Git.

## Approved approach

Extend existing assignments, submissions and instructor review rather than add a
separate learning-management portal. A standalone gradebook would duplicate score
entry; adding exams/quizzes and weighted final grades exceeds the selected scope.

- Responsible instructors edit assignment title, instructions, deadline and
  priority. Preserve submitted work and grades, show an Edited timestamp, and
  reject stale concurrent edits with a reload/reconcile action.
- Students submit written answers, private attachments, or both. Support PDF,
  DOCX, XLSX, PPTX, JPG and PNG, with a 10 MB per-file limit. Show selection,
  progress, cancellation and retry. Failed or abandoned uploads cannot become
  successful submissions or leave permanently orphaned files.
- Instructors view a course assignment gradesheet, search students, open a cell's
  existing submission review, and export CSV. Desktop uses students as rows and
  assignments as columns; mobile uses expandable student details. Students see
  only their own scores. Existing administrator oversight remains role-scoped.
- Distinguish not submitted, submitted, returned, graded and numeric zero.
  Preserve legacy grades. Record assignment maximum points before displaying
  percentages; do not calculate averages from incomparable raw score scales.
- Standardize assignment actions, cards, statuses and error feedback across the
  affected student/instructor/admin views. Preserve the current identity, global
  drawer, dark theme, reduced motion and keyboard access.
- Publication, editing, file submission and grading require connectivity. Do not
  extend offline queues or queue announcements as part of this work.

## Implementation defaults

These are engineering defaults, not additional evaluator requirements:

- Up to five files per submission, each at most 10 MiB (10,485,760 bytes), labeled
  consistently as 10 MB in the interface. Do not allow executable or HTML uploads.
- New assignments default to 100 maximum points, editable before grades exist.
  Legacy assignments retain an unknown maximum until the instructor supplies it.
  Existing numeric scores are never silently converted or clamped.
- Maximum points must be positive and support existing two-decimal scores.
  Once grades exist, changes require an explicit reviewed update and cannot make
  any stored score invalid. This release may simply lock that field after grading.
- CSV export is instructor/admin course oversight only; student results remain
  private. Export every authorized filtered row, with explicit labels for blanks
  and statuses, proper quoting and spreadsheet formula-injection protection.
- Attachment access is checked at request time. Signed downloads expire; do not
  persist signed URLs or expose private files through public bucket URLs.
- Ungraded submissions can be revised with a revision check. Returned work can
  be resubmitted. Graded work is read-only until the instructor explicitly returns
  it; returning clears the current score while retaining prior review history.
  Resubmission retains previous feedback as history, not as a review of new work.

## Boundaries and acceptance

No manual exam/quiz records, weighted final grades, transcript generation, bulk
grade entry, offline upload queue, or project/personal task redesign. Editing
course announcements is outside the assignment-instruction scope of this release.

Test database and Storage authorization, stale writes, upload lifecycle failures,
score arithmetic and CSV safety on isolated local Supabase in Docker. Verify
realtime changes between authorized student and instructor sessions. Verify
desktop and narrow mobile, real installed Android PWA, light/dark, keyboard,
touch, long text and offline failures. Include Lighthouse MCP with exact target,
device mode and limitations. Missing device/tool coverage remains a blocker to
claiming that acceptance item, not an assumed pass.

Local implementation and validation are separate from hosted migrations, external
publication, deployment and merge, which require explicit authorization.
