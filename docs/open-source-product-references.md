# Open Source Product References

This note records legal, open-source reference projects for DevSched's native classroom and project-tracking modules. These repositories are for product-flow and UI-pattern study only. Do not copy code into DevSched without reviewing license obligations.

## Classroom Reference: ClassroomIO

- Repository: https://github.com/classroomio/classroomio
- License: AGPL-3.0
- Stack: SvelteKit, Hono, PostgreSQL, Better Auth, TailwindCSS
- Relevant paths inspected:
  - `apps/dashboard/src/lib/features/course/components/course-progress-card.svelte`
  - `apps/dashboard/src/lib/features/cohort/components/goals/my-goals-widget.svelte`
  - `apps/dashboard/src/routes/(app)/courses/[id]/people/[personId]/+page.svelte`

Useful ideas for DevSched:

- Per-course progress cards with compact percent, completed/total counts, and a small progress bar.
- Goal/workload widgets that show due labels such as overdue, due today, due tomorrow, and due in N days.
- Instructor-facing learner analytics per course/person: assignment completion, course progress, and average grade.
- Cohort-style grouping concept, but DevSched should keep the thesis language as course sections/year/block instead of adopting company-training terminology.
- Student dashboard as a central place for courses, assignments, and progress.

Already covered in DevSched:

- Course Workspace with posts, materials, assignments, submissions, grading/feedback, roster, and class code enrollment.
- Student dashboard workload attention card.
- Instructor course-scoped priority matrix and project progress summaries.

Possible future improvements:

- Add a small instructor `Student Progress` panel inside Course Workspace using existing assignment submissions and project tasks.
- Add completion summaries per student: submitted assignments, missing assignments, active project tasks, and overdue work.
- Add a course-level progress ring/card for students that summarizes assignments plus course projects.

Avoid for DevSched:

- AI course builder/tutor unless thesis scope changes.
- Company/partner/compliance training terminology.
- Multi-organization SaaS complexity.
- External API/webhook integrations unless explicitly approved.

## Project Tracking Reference: Plane

- Repository: https://github.com/makeplane/plane
- License: AGPL-3.0
- Stack: React Router, Django, Node.js
- Relevant paths inspected:
  - `apps/web/core/components/analytics/tabs.tsx`
  - `apps/web/core/components/onboarding/tour/root.tsx`
  - `apps/web/core/components/issues/header.tsx`
  - `apps/web/core/services/analytics.service.ts`

Useful ideas for DevSched:

- Treat tasks as `work items`: one central item model with status, priority, assignee, due date, comments, and activity.
- Simple analytics split: `Overview` and `Work Items` tabs. DevSched can mirror this with course/project progress and task workload views.
- Saved/custom views are useful, but only after core workflows are stable.
- Product tour pattern is useful for onboarding: explain course workspace, assignments, project board, priority matrix, and class code join flow.
- Cycles/modules are good conceptual references, but DevSched should map them to academic milestones, deadlines, and course projects.

Already covered in DevSched:

- Project Workspace with board tasks, assignees, comments, activity feed, archive/restore/delete, realtime updates, and owner/Group Leader rules.
- Student-only project task assignees enforced in UI and database.
- Individual vs group course projects.
- Instructor/admin monitoring of course-scoped projects.

Possible future improvements:

- Add saved filters/views for Project Workspace after real usage reveals repeated filters.
- Add simple project analytics: completed/open/overdue task counts by member and by status.
- Add first-use onboarding tips for students/instructors.
- Add milestone labels for course projects if the thesis needs stronger project-tracking evidence.

Avoid for DevSched:

- Enterprise workspace complexity.
- Full sprint/cycle system unless mapped clearly to academic deadlines.
- Large state-management architecture from Plane; DevSched should keep the smaller Supabase + React approach.
- Copying AGPL code into the project.

## DevSched Direction

Use these repos as product references, not architecture replacements. DevSched should remain a standalone Supabase-backed PWA for BISU Calape with native classroom and project-collaboration modules.

Priority ideas worth implementing later:

1. Course Workspace student progress panel for instructors.
2. Simple project analytics per course.
3. First-use onboarding tips for course/project workflows.
4. Optional saved project filters after the current board gets more data.
