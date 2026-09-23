# Project Task Authority and Task-Scope Separation Design

## Purpose

DevSched must separate instructor oversight from student project execution. An
instructor may create and administer course projects, monitor their progress,
post course-wide or project-specific announcements, and participate in project
comments. The instructor must never become a project worker: instructors cannot
be project members, group leaders, project-task creators, project-task
assignees, or actors who move project tasks.

The design also separates an instructor's private personal tasks from course
assignments and student project tasks throughout the interface and database
authorization model.

## Domain definitions

The existing `tasks` table remains the shared storage table. A task has exactly
one scope, derived from its foreign keys:

| Scope | `project_id` | `section_id` | Meaning |
| --- | --- | --- | --- |
| Personal task | `null` | `null` | Private work owned by its creator |
| Course assignment | `null` | Set | Coursework created by the section instructor |
| Project task | Set | `null` | Work created and managed by a student project leader |

The database must reject a task with both `project_id` and `section_id` set.
Presentation code must use one shared task-scope helper instead of duplicating
nullable-field checks across screens.

"Course-wide announcement" means an announcement in one Course Workspace for
all students enrolled in that section. It does not mean an institution-wide
administrator broadcast.

## Authority model

### Instructor

An instructor can:

- create course assignments in a Course Workspace;
- create private personal tasks for themselves;
- create a course project and choose its initial enrolled students and initial
  student group leader;
- administer course-project membership from the parent Course Workspace;
- archive or delete a course project from the parent Course Workspace;
- view project boards, workload, activity, membership, and progress;
- post course-wide announcements;
- post announcements inside an instructor-created Project Workspace; and
- read and post Project Workspace comments.

An instructor cannot:

- be inserted into `project_members`;
- be selected or stored as a group leader;
- create, edit, assign, receive, delete, or move a project task; or
- use project membership or project creator status to obtain student work
  permissions.

Instructor access to an instructor-created project is oversight access derived
from the parent course assignment or, for a legacy instructor-created project,
from `projects.created_by`. It is not project membership.

### Student group leader

A group leader is a student `project_members` row whose role is `manager` or a
legacy student `owner`. The group leader can:

- create project tasks;
- leave a project task unassigned or assign it to themselves or another student
  member of the same project;
- update project-task details;
- delete project tasks they created;
- move tasks they created or that are assigned to them; and
- request transfer of leadership to another student member, who must accept.

The group leader cannot add or remove project members. Official group
composition remains under instructor control in the parent Course Workspace.

### Student member

A regular student member can view the project, comment, read project
announcements, and update the workflow status of a task assigned to them. They
cannot create project tasks, change assignees, manage membership, or become a
leader without accepting a valid student-to-student transfer.

### Individual course project owner

For an individual course project, the sole student owner has the project-work
permissions of a group leader, but may assign tasks only to themselves. There
is no group-leader transfer flow.

### Administrator

Administrators retain repair and oversight access. Administrative capabilities
must be explicit in policies and must not make an instructor eligible for
project membership, leadership, or assignment.

## Project membership and lifecycle

`project_members` represents student participants only. A database trigger must
reject any non-student member regardless of whether a client bypasses the UI.
The project-owner membership trigger must add an owner only when the project
creator is a student; it must not add an instructor creator.

Course-project membership changes use a narrowly scoped database operation that
validates all of the following:

- the caller is the section's assigned instructor or an administrator;
- the target user is a student enrolled in the same course section;
- the project belongs to that section; and
- removing a student cannot leave a group project without a student leader.

Removing a student unassigns that student's open project tasks and records the
change in project activity. It does not delete task history. The instructor can
select a replacement leader before removing the current leader.

Student-created projects keep their existing student-owner behavior. Future
instructor-created projects must be course-scoped. Legacy instructor-created
projects without a course remain visible to their creator for oversight,
announcements, and comments, but gain no instructor task permissions.

## Database authorization boundaries

The broad `private.can_manage_project` helper currently combines unrelated
capabilities. Replace its uses with capability-specific checks:

- project visibility and monitoring;
- project commenting;
- project announcements;
- course-project roster and lifecycle administration; and
- student project-work management.

Task row-level-security policies and validation triggers must independently
enforce each task scope:

### Personal tasks

- Any authenticated student or instructor may create a personal task only with
  `created_by = auth.uid()` and no assignee.
- Only the creator may select, update, or delete it.
- Personal tasks remain invisible to instructors, project members, and other
  users.

### Course assignments

- Only the section's assigned instructor or an administrator may create them.
- They are managed from the Course Workspace, including submission and grading
  flows.
- Creating an assignment does not make it part of the instructor's personal
  task workload.

### Project tasks

- Only the student group leader or individual student owner may insert them.
- `created_by` must equal the authenticated student leader or owner.
- `assigned_to` may be null or must reference a student member of the same
  project.
- Only the student task creator may edit task content or delete the task.
- Only the creator or assigned student may change status, with update-column
  validation preventing an assignee from changing task content or assignment.
- An instructor cannot gain mutation rights through `projects.created_by`, the
  parent course, or a stale membership row.

Because PostgreSQL row policies do not distinguish changed columns by
themselves, status-only updates need a trigger or a narrowly scoped RPC that
rejects unauthorized field changes.

## Announcements and comments

Course announcements continue to use `course_posts` with `post_type =
'announcement'` and remain visible to the section instructor, enrolled
students, and administrators.

Project announcements use a dedicated `project_announcements` table with:

- `id`, `project_id`, `author_id`, `title`, `body`, `created_at`, and
  `updated_at`;
- cascading deletion with the project;
- read access for student project members, the responsible instructor, and
  administrators;
- insert access for the responsible instructor and administrators;
- update and delete access for the original author, subject to the same
  instructor/project relationship; and
- realtime publication and indexes for project and creation time.

Publishing a project announcement creates notifications for student project
members only. Publishing a course announcement continues to notify enrolled
students across the course. The two audiences must not overlap accidentally or
notify the instructor who authored the announcement.

Project comments remain in `project_comments`. Student members, the responsible
instructor, and administrators can read and post comments. Authors may edit or
delete only their own comments. Comments and announcements appear as separate
sections in the Project Workspace.

## Interface behavior

### Instructor navigation and task surfaces

The instructor navigation exposes **My Tasks**. The instructor Task Board and
Priority Matrix show personal tasks only. They support creating, editing,
moving, and deleting the instructor's own personal tasks.

Course assignments remain in each Course Workspace and in teaching-oriented
monitoring summaries. Student project tasks appear only in project oversight
views and student workload summaries. Neither course assignments nor project
tasks are mixed into the instructor's personal Task Board or Priority Matrix.

### Student task surfaces

The student Task Board and Priority Matrix may show all work relevant to the
student, but must label and filter the three scopes distinctly: Personal Tasks,
Course Assignments, and Project Tasks. Project-task links open the exact task in
its Project Workspace; course assignments open the Course Workspace; personal
tasks remain on the Task Board.

### Project Workspace

For an instructor, the workspace is read-only for the board, team workload,
leader state, and activity. It exposes **Post announcement** and project comment
controls. Task creation, task dragging, assignee controls, member controls,
leader controls, archive, and delete actions are absent.

For a student leader, the workspace exposes project-task creation and a student
member-only assignee selector. It exposes the existing student-to-student leader
transfer flow. Regular members see view-only task cards except for status
movement on tasks assigned to them.

Membership and project lifecycle controls for course projects live in the
parent Course Workspace. Their labels must make clear that they change the
official project group.

## Existing-data migration

The migration must be deterministic and auditable:

1. Delete the task titled `Review final documentation` with its known task ID,
   after confirming it still belongs to the expected legacy demo project and
   was created by an instructor. The migration must not use the title alone as
   its delete predicate.
2. Remove all instructor rows from `project_members` after confirming that
   instructor oversight remains available through the project creator or course
   relationship.
3. Repair any non-student leader roles. Course projects must receive a selected
   enrolled student leader before enforcement; ambiguous records must be
   reported instead of assigning a leader arbitrarily.
4. Unassign any remaining project task whose assignee is not a student member
   of that project.
5. Preserve the other three existing instructor-created demo project tasks as
   historical records. Their assigned students may finish or retain completed
   history, but the instructor cannot mutate them after the new rules apply.
6. Install constraints, triggers, helper functions, and policies only after the
   data satisfies the new invariants.

## Activity and notification behavior

Project activity records must cover task creation, task movement, membership
changes, leader transfers, comments, and project announcements. Activity text
must identify the actor and action without implying that the instructor is a
project member.

Task assignment notifications go only to student assignees. Project
announcement notifications go to current student project members. Course
announcement notifications go to current course enrollees. Membership removal
must not generate future project notifications for the removed student.

## Error handling

The interface should hide unavailable actions, but the database remains the
source of truth. A rejected stale or forged request displays a specific message
such as "Only the student group leader can create project tasks" or "Project
tasks can only be assigned to student project members." Optimistic task moves
must roll back when authorization fails.

If membership removal would remove the current leader, the operation must stop
and instruct the instructor to select a replacement student first. If a realtime
update changes authority while a modal is open, submission must revalidate at
the database and the screen must refresh after rejection.

## Verification and acceptance criteria

Automated database tests must prove that:

- instructors can create personal tasks and course assignments in the correct
  scopes;
- instructors cannot create, assign, receive, edit, delete, or move project
  tasks, including through direct API calls;
- instructors cannot be inserted as project members or leaders;
- student leaders can create tasks and assign only student members or
  themselves;
- regular members cannot create tasks or change assignees;
- assigned students can change status without editing protected fields;
- individual project owners can assign only themselves;
- personal tasks are visible only to their creators;
- project announcements and comments have their intended audiences; and
- removing a member unassigns open work and preserves task records.

Component tests must cover role-specific controls, task-scope filtering, exact
task links, member-only assignee options, announcement/comment separation, and
authorization error rollback.

Chrome DevTools MCP verification in Helium must cover instructor, student
leader, regular student member, and a second student account. It must verify
desktop and mobile layouts, direct URL access, realtime delivery of course and
project announcements, comments, membership changes, leader transfer, task
creation and assignment, and the absence of forbidden controls. Network and
console output must be clean. Temporary test data must be removed after the
test.

Final repository validation includes tests, lint, production build, Graphify
update, migration/advisor inspection through Supabase MCP, and
`codex review --uncommitted`. Existing unrelated worktree findings remain
outside this change.

## Out of scope

- Institution-wide administrator announcement redesign
- A new messaging or chat system
- Student requests to change official project membership
- Moving course assignments into separate physical storage tables
- Rewriting unrelated task, project, or notification history
