# DevSched Readiness Roadmap

This roadmap covers the Aug 3-6, 2026 data-gathering readiness sprint.

## Phase 1: Freeze And Baseline

Goal: stop feature sprawl and confirm the current system baseline.

Exit criteria:

- Feature freeze is active.
- `docs/testing/data-gathering-readiness-checklist.md` is the source of truth.
- Static gates pass: lint, tests, typecheck, build.
- Auth, Student, Instructor, and Admin demo accounts load their portals.
- Known risks are documented instead of hidden.

## Phase 2: Student Workflow Rehearsal

Goal: verify the complete student journey before user interviews.

Exit criteria:

- Student can sign in.
- Student can view dashboard, courses, projects, tasks, priority matrix, progress, calendar, resources, profile, preferences, and help.
- Student can complete the core workflow: course workspace, assignment/submission visibility, project workspace, personal task flow.
- Student cannot access admin pages.
- Failed Supabase requests: `0`.
- Browser console errors: `0`.

## Phase 3: Instructor Workflow Rehearsal

Goal: verify course handling, assignments, projects, grading, and monitoring.

Exit criteria:

- Instructor can sign in.
- Instructor can manage handled Course Workspaces.
- Instructor can create posts, materials, assignments, and course projects.
- Instructor can review submissions and monitor Student Progress.
- Instructor cannot access admin pages.
- Failed Supabase requests: `0`.
- Browser console errors: `0`.

## Phase 4: Admin Workflow Rehearsal

Goal: verify institutional and oversight workflows.

Exit criteria:

- Admin can sign in.
- Admin can manage course sections, enrollments, events, schedules, announcements, users, projects, and audit logs.
- Admin can open course and project workspaces from oversight pages.
- Temporary verification data is cleaned up.
- Failed Supabase requests: `0`.
- Browser console errors: `0`.

## Phase 5: Final Dress Rehearsal

Goal: run the system exactly like the data-gathering session.

Exit criteria:

- Student, Instructor, and Admin scripts pass back-to-back.
- Desktop and mobile smoke pass.
- Realtime proof passes for Course Workspace and Project Workspace.
- PWA production artifacts exist.
- Security proof is ready: RLS, encrypted profile PII, restricted class codes, role guards.
- No Critical or High blockers remain.

## Change Policy

- Critical and High blockers can be fixed immediately.
- Medium issues should be fixed only if they affect user satisfaction or task completion.
- Low issues are deferred until after data gathering unless they are trivial and risk-free.
- No new feature ideas until after Aug 6 unless the readiness checklist proves a required process is missing.
