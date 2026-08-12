# DevSched Data-Gathering Readiness Checklist

Use this before every user-testing session from August 3-6, 2026.

## Goal

DevSched is ready for data gathering when a student, instructor, and administrator can complete their assigned workflows without broken pages, failed Supabase requests, browser console errors, permission leaks, confusing dead ends, or missing feedback.

## Freeze Rule

- Do not add new features unless a workflow is blocked.
- Fix only correctness, security, data, UX clarity, accessibility, visual, and demo-readiness issues.
- After every fix, rerun the affected role workflow and the standard gates.

## Standard Gates

Run these before every formal rehearsal:

- `npm run lint`
- `npx vitest run`
- `npx tsc --noEmit`
- `npm run build`
- Browser smoke with the omp browser relay across Student, Instructor, and Admin demo accounts
- Supabase failed request check: must be `0`
- Browser console error check: must be `0`
- Realtime smoke for Project Workspace and Course Workspace
- Production PWA artifact check: `manifest.webmanifest` and `sw.js` (service worker registers client-side via `useRegisterSW`; no `registerSW.js` file is generated)

## Demo Accounts

- Student: `visual.student@bisu.edu.ph` / `VisualTest123!`
- Instructor: `visual.instructor@bisu.edu.ph` / `VisualTest123!`
- Admin: `visual.admin@bisu.edu.ph` / `VisualTest123!`

## Critical Pass Criteria

- Users can sign in and reach the correct portal.
- Students and instructors cannot open the admin dashboard.
- Admin can open all oversight pages.
- Course, year level, and section labels are clear and separate.
- Course class codes are visible only to authorized instructor/admin views.
- Student-facing pages do not expose raw database labels such as `manager`.
- All major buttons have visible results, disabled/loading states, or feedback.
- No visible mock/sample data appears unless it exists in Supabase.
- Realtime updates work for active Course and Project workspaces.
- Encrypted profile display names/emails render correctly through RPC-backed reads.

## Student Workflow Script

Test as Student Demo.

- Sign in from `/auth` using the Student Demo button.
- Open Dashboard and confirm `What Needs Attention`, Recent Alerts, tasks, courses, and project progress render.
- Open My Courses.
- Join a course by class code using a temporary test code when needed.
- Readiness rehearsal course: `Readiness Demo Course` (`RDC-101`, `4th Year`, `Block A`) is enrolled for Student Demo.
- Open a Course Workspace.
- Read course posts/materials.
- Find assignments and submit assignment work.
- Confirm submitted/graded/feedback states render clearly.
- Confirm Group Projects/Individual Projects appear under the course.
- Open a Project Workspace.
- Create a project task if allowed by role.
- Add/update task status.
- Add a comment.
- Confirm activity feed updates.
- For group projects, request leadership transfer when applicable.
- Open My Tasks and confirm filters use task context: Course Assignment, Project Task, Personal Task.
- Create, edit, complete, and delete a personal task.
- Open Priority Matrix and confirm no stale hardcoded course filters appear.
- Open Progress and confirm workload breakdown renders.
- Open Calendar and confirm events/deadlines render.
- Open Resources, Profile, Preferences, Help.
- Attempt `/admin-dashboard`; confirm access is blocked.

## Instructor Workflow Script

Test as Instructor Demo.

- Sign in from `/auth` using the Instructor Demo button.
- Open Instructor Dashboard and confirm handled-course metrics render.
- Open Courses.
- Create an instructor Course Workspace when needed.
- Share/view class code for handled courses.
- Open Course Workspace.
- Create a course post.
- Create course material.
- Create an assignment.
- Create a group project inside the course.
- Create individual projects for course students when needed.
- Review Student Progress inside Course Workspace.
- Review course-scoped Priority Matrix.
- Review assignment submissions, grade, and add feedback.
- Open a student/project workspace from course context.
- Confirm instructor can monitor but is not shown as Group Leader.
- Open My Students, Calendar, Course Schedule, Profile, Preferences, Help.
- Attempt `/admin-dashboard`; confirm access is blocked.

## Admin Workflow Script

Test as Admin Demo.

- Sign in from `/auth` using the Admin Demo button.
- Open Overview.
- Open Institutional Calendar and create/edit/delete a test event.
- Open Class Schedules and verify schedule management surfaces load.
- Open Announcements and create a test announcement when needed.
- Open Course Oversight.
- Create an official course section with Block A or Block B.
- Assign/change instructor.
- Enroll/remove a student.
- Confirm class code display works for admin.
- Open the resulting Course Workspace.
- Delete the temporary official section and confirm cleanup.
- Open Project Oversight.
- Confirm course/year/section/project type/progress/member/task context render.
- Open Users and confirm decrypted profile names/emails render.
- Open Audit Log and confirm entries render.
- Open Profile, Preferences, Help.

## Backend/Security Checks

- `profiles.role` cannot be self-updated by a student.
- `course_sections.class_code` cannot be selected directly by authenticated users.
- `get_course_class_code` works only through authorized instructor/admin paths.
- Profile PII raw columns stay cleared; decrypted display uses RPC helpers.
- Anon cannot execute decrypted profile RPCs.
- Project task assignees must be student project members.
- Student leader transfer requires replacement acceptance.
- Archived projects cannot accept leader-transfer requests.
- Instructor project management is limited to handled course sections.
- Project task inserts require project access, not just a known `project_id`.

## Realtime Checks

- Notifications appear without page reload.
- Open Project Workspace updates after direct project/task/member/comment/activity changes.
- Open Course Workspace updates after direct post/material/assignment/submission/enrollment changes.
- Failed background realtime refresh must not blank the current workspace.

## Visual/UX Checks

- Desktop and mobile layouts remain usable.
- Light and dark modes have readable contrast.
- Forms have labels and clear required fields.
- Empty states explain the next action.
- Success/error feedback is visible.
- Dangerous actions require confirmation.
- User-facing labels use academic language: Student, Instructor, Administrator, Group Leader, Owner, Assignment, Submission.

## Initial Readiness Result

Last checked: 2026-07-29

Passed:

- Static gates passed: lint, tests, typecheck, build.
- Fresh gate run passed: `npm run lint`, `npx vitest run` (`50/50`), `npx tsc --noEmit`, `npm run build`.
- Fresh Playwriter smoke passed: Auth, Student Dashboard, Instructor Dashboard, Admin Overview.
- Student and Instructor admin-dashboard access guards passed.
- Student full workflow pass started.
- Student index pages passed: Dashboard, Courses, Projects, Tasks, Priority Matrix, Progress, Calendar, Resources, Profile, Preferences, Help.
- Student Project Workspace loaded, comment creation rendered immediately and after reload, then test comment was cleaned.
- Student personal task creation initially failed with `403`; fixed by setting `created_by` from the local Supabase session in `useTasks.createTask` and using the correct `dueDate` option.
- Student personal task creation passed after fix; temporary personal task cleaned.
- Stable readiness course seeded in Supabase: `Readiness Demo Course` (`RDC-101`, class code `E66B25`) with one post, one material, one assignment, and Visual Student enrollment.
- Student Course Workspace passed: post, material, assignment, and assignment submission state rendered; temporary submission cleaned.
- Instructor workflow pass completed on `Readiness Demo Course`.
- Instructor Course Workspace passed: class code display, Student Progress panel, roster, materials, assignments, Priority Matrix, and Course Projects controls rendered.
- Instructor created a temporary post, material, assignment, group project, and project task assigned to Visual Student; each persisted and rendered after refresh/wait, then all temporary rows were cleaned.
- Project task assignee dropdown correctly listed `Unassigned` and `Visual Student`, not the instructor.
- Instructor Project Workspace opened for the temporary group project with board, comments, team workload, activity, course/year/section context, Group Leader label, and archive/delete actions.
- Instructor route smoke passed after cleanup: dashboard, courses, My Students, calendar, schedule, profile, preferences, help.
- Instructor admin-dashboard guard passed.
- Admin workflow pass completed.
- Admin Course Oversight passed: created a temporary official course section, assigned Visual Instructor, enrolled Visual Student, opened the linked Course Workspace as admin, and verified teaching controls, roster, class code, and workspace context.
- Admin Calendar passed: created a temporary institutional event and deleted it; database cleanup verified.
- Admin overview, calendar, schedule, announcements, courses, projects, users, audit, profile, preferences, and help tabs loaded without Supabase failures.
- Admin Announcements form opened and exposed type, title, message, audience, and schedule inputs; broadcast publishing was not executed during readiness to avoid dirty demo notifications.
- Temporary admin course/enrollment/event data cleaned.
- Admin section-removal native confirmation was rechecked after restarting OpenCode: dialog appeared, was accepted, the course disappeared from UI, no Supabase/browser errors occurred, and the row was gone from Supabase.
- Browser smoke passed across auth, student, instructor, admin, Course Workspace, and Project Workspace.
- Failed Supabase requests: `0`.
- Browser console errors: `0`.
- Student and instructor admin access guard passed.
- Project Workspace realtime passed.
- Course Workspace realtime passed.
- Production build generated PWA files.

Known risks to resolve or consciously accept:

- `npm audit` reports high-severity dependency advisories in transitive frontend dependencies.
- Supabase Advisor still reports broad insert policies on `audit_logs` and `notifications`.
- Supabase Advisor still reports intentional authenticated `SECURITY DEFINER` RPC warnings.
- Supabase Advisor still reports RLS performance optimization warnings.
- Supabase Auth leaked password protection is disabled in project settings.
- GitHub Actions cannot run until GitHub account billing lock is resolved; local gates are the active quality gate.

## Bug Severity Rules

- Critical: data leak, role bypass, login broken, submission/project/course creation broken, permanent data corruption.
- High: major workflow blocked, failed Supabase request on normal user path, console error during user testing, realtime broken in active workspaces.
- Medium: confusing label, missing feedback, visual overlap, weak empty state, mobile layout issue.
- Low: copy polish, minor spacing, non-blocking warning.

Only Critical and High issues can justify feature-freeze exceptions.
