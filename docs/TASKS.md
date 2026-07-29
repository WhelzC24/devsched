# DevSched Readiness Tasks

Current sprint: Aug 3-6, 2026 data-gathering readiness.

## Active Rules

- Use `docs/testing/data-gathering-readiness-checklist.md` for acceptance testing.
- Fix blockers, not wishlist features.
- Keep every change small, tested, and visually verified when user-facing.
- After any fix, rerun the affected workflow and static gates.

## Current Status

- Static gates: passing.
- Playwriter smoke: passing for auth, Student Dashboard, Instructor Dashboard, Admin Overview.
- Student workflow: initial pass found and fixed personal task creation RLS payload issue.
- Instructor workflow: pass completed on `Readiness Demo Course`; temporary post/material/assignment/group project/project task were created, verified, and cleaned.
- Admin workflow: pass completed; temporary official section/enrollment/event were created, verified, and cleaned.
- Stable Student Demo course data exists: `Readiness Demo Course` (`RDC-101`, class code `E66B25`).
- Known risks: dependency audit advisories, Supabase advisor backlog, GitHub Actions blocked by GitHub account billing.

## Next Workflow Passes

- [ ] Student full workflow rehearsal.
- [ ] Instructor full workflow rehearsal.
- [ ] Admin full workflow rehearsal.
- [ ] Mobile role smoke.
- [ ] Final data-gathering dress rehearsal.

## Fixed Blockers

- Student personal task creation returned `403` because `useTasks.createTask` did not set `created_by`; fixed in `src/hooks/useTasks.ts` and covered by source regression.

## Open Blockers

- None confirmed yet in the freeze checklist.

## Manual Recheck Items

- None currently open.

## Known Risks To Track

- `npm audit` reports high-severity transitive dependency advisories.
- Supabase Advisor reports broad insert policies on `audit_logs` and `notifications`.
- Supabase Advisor reports intentional authenticated `SECURITY DEFINER` RPC warnings.
- Supabase Advisor reports RLS performance optimization warnings.
- Supabase Auth leaked password protection is disabled in project settings.
- GitHub Actions cannot run until GitHub account billing lock is resolved.

## Definition Of Done For A Workflow

- User can complete the workflow without help.
- No failed Supabase requests.
- No browser console errors.
- Temporary data is cleaned up.
- Any confusing UI is either fixed or recorded as a Medium issue.
