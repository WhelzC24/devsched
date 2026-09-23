# Project Task Authority and Task-Scope Separation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Separate instructor oversight, course assignments, student project work, and private personal tasks while enforcing every role boundary in Supabase and exposing course-wide and project-specific announcements.

**Architecture:** Keep the shared `tasks` table and make its existing foreign keys the task-scope discriminator. Replace the broad project-management authorization helper with capability-specific database functions and policies, keep instructors outside `project_members`, and add a dedicated `project_announcements` resource. React surfaces consume shared scope and permission helpers so hidden controls match the database rules.

**Tech Stack:** React 19, TypeScript 6, React Router 7, Supabase/PostgreSQL RLS and triggers, Vitest and Testing Library, PGlite database tests, Chrome DevTools MCP with Helium.

**Spec:** `docs/superpowers/specs/2026-09-20-project-task-authority-design.md`

## Global Constraints

- Preserve unrelated working-tree changes and the existing demo accounts.
- Never expose credentials or read secret values from `.env`.
- Use Supabase MCP for live schema inspection and migration application.
- `project_members` contains students only; instructors obtain oversight through the course or project creator relationship.
- Instructors may create personal tasks and course assignments but may never mutate project tasks.
- Project task assignees may be null or must be student members of the same project.
- Course-project membership and lifecycle changes occur from the parent Course Workspace.
- Project comments and project announcements remain separate resources and interface sections.
- Delete only the verified `Review final documentation` demo task; preserve the other three historical instructor-created project tasks.
- Do not commit, push, or publish unless the user explicitly authorizes that operation.
- After code changes, run `graphify update .`; after the full local gate, run `codex review --uncommitted` until no actionable finding from this change remains.

## Review Focus

- A stale instructor browser submits a task mutation after the UI removes its controls: PostgreSQL rejects it without changing the row.
- A member is removed while owning open work: open tasks become unassigned, completed history remains, and the removed student stops receiving project notifications.
- The current group leader is selected for removal: the operation fails until another enrolled student becomes leader.
- An assignee updates `status` while also forging `title`, `assigned_to`, or `project_id`: the whole update is rejected.
- A course or project announcement is published while rosters overlap: each intended student receives one notification and the author receives none.

---

## File Structure

### Database and database tests

- Create `supabase/migrations/20260920_002_enforce_project_task_authority.sql`: data repair, capability helpers, membership invariants, task-scope constraint, task policies, protected-field trigger, and course-project roster RPC.
- Create `supabase/migrations/20260920_003_project_announcements.sql`: announcement table, RLS, realtime, activity, and recipient-deduplicated notifications.
- Create `supabase/tests/fixtures/project_authority_schema.sql`: disposable roles, auth context, profiles, courses, projects, memberships, tasks, and notification fixtures.
- Create `supabase/tests/project_authority.sql`: SQL assertions for all role and task-scope rules.
- Create `scripts/test-project-authority.mjs`: PGlite harness loading the fixture, migrations, and assertions.
- Modify `package.json`: add the database authorization test to `test:db` without dropping the existing movement test.

### Shared task and permission model

- Create `src/features/tasks/taskScope.ts`: `TaskScope`, `taskScope`, `taskScopeLabel`, and role-aware workload filtering.
- Create `src/features/projects/projectPermissions.ts`: pure project capability predicates used by the UI.
- Create corresponding Vitest files beside both modules.
- Modify `src/features/academic/taskContext.ts`: delegate labels to the shared scope model.
- Modify `src/hooks/useTasks.ts`: request only the workload appropriate to the signed-in role and keep project oversight out of instructor personal workload.

### Instructor and student task surfaces

- Modify `src/pages/Tasks.tsx`: fixed scope filters and instructor-personal-only behavior.
- Modify `src/pages/PriorityMatrix.tsx`: apply the same role-aware workload and labels.
- Modify `src/pages/PriorityMatrix.test.tsx` and `src/hooks/useTasks.test.tsx`: pin instructor/student visibility and routing.
- Modify `src/features/app-shell/navigationConfig.ts` and `src/components/BottomNav.tsx`: ensure My Tasks is reachable for instructors on desktop and mobile.

### Project and course workspaces

- Modify `src/features/projects/projectWorkspaceTypes.ts`: add project announcement types and remove instructor-as-member assumptions.
- Create `src/features/projects/ProjectAnnouncements.tsx` and its test.
- Modify `src/features/projects/ProjectWorkspaceScreen.tsx`: instructor oversight mode, leader-only task management, member-only assignment, announcements, comments, and no instructor task/lifecycle controls.
- Modify `src/features/courses/CourseWorkspaceScreen.tsx`: roster/lifecycle administration from the parent course and explicit course-assignment wording.
- Add focused workspace tests rather than expanding one monolithic test file.

### Notifications and documentation

- Modify `src/hooks/useNotifications.ts` only if the new notification type needs client grouping behavior.
- Modify `src/pages/Notifications.tsx` and notification metadata tests to display project-announcement links and labels.
- Modify `src/pages/Help.tsx` to describe the final authority and task-scope model.

---

### Task 1: Shared task-scope and project-capability model

**Files:**
- Create: `src/features/tasks/taskScope.ts`
- Create: `src/features/tasks/taskScope.test.ts`
- Create: `src/features/projects/projectPermissions.ts`
- Create: `src/features/projects/projectPermissions.test.ts`
- Modify: `src/features/academic/taskContext.ts:1-11`

**Interfaces:**
- Produces: `type TaskScope = 'personal' | 'course_assignment' | 'project'`
- Produces: `taskScope(task): TaskScope`, `taskScopeLabel(task): string`
- Produces: `isTaskInRoleWorkload(task, actor): boolean`
- Produces: `projectCapabilities(input): ProjectCapabilities`
- Consumes: the existing nullable `project_id` and `section_id` fields and authenticated role.

- [ ] **Step 1: Write failing task-scope tests**

```ts
import { describe, expect, it } from 'vitest'
import { isTaskInRoleWorkload, taskScope, taskScopeLabel } from './taskScope'

const personal = { project_id: null, section_id: null, created_by: 'instructor-1', assigned_to: null }
const assignment = { project_id: null, section_id: 'section-1', created_by: 'instructor-1', assigned_to: null }
const project = { project_id: 'project-1', section_id: null, created_by: 'leader-1', assigned_to: 'student-1' }

describe('taskScope', () => {
  it.each([
    [personal, 'personal', 'Personal Task'],
    [assignment, 'course_assignment', 'Course Assignment'],
    [project, 'project', 'Project Task'],
  ] as const)('classifies one scope', (task, scope, label) => {
    expect(taskScope(task)).toBe(scope)
    expect(taskScopeLabel(task)).toBe(label)
  })

  it('keeps an instructor personal workload private and personal-only', () => {
    const actor = { id: 'instructor-1', role: 'instructor' as const }
    expect(isTaskInRoleWorkload(personal, actor)).toBe(true)
    expect(isTaskInRoleWorkload(assignment, actor)).toBe(false)
    expect(isTaskInRoleWorkload(project, actor)).toBe(false)
  })

  it('includes student work only when owned or assigned', () => {
    const actor = { id: 'student-1', role: 'student' as const }
    expect(isTaskInRoleWorkload({ ...personal, created_by: 'student-1' }, actor)).toBe(true)
    expect(isTaskInRoleWorkload(assignment, actor)).toBe(true)
    expect(isTaskInRoleWorkload(project, actor)).toBe(true)
    expect(isTaskInRoleWorkload({ ...project, assigned_to: 'student-2' }, actor)).toBe(false)
  })
})
```

- [ ] **Step 2: Write failing capability tests**

```ts
import { expect, it } from 'vitest'
import { projectCapabilities } from './projectPermissions'

it('gives an instructor oversight without project-work authority', () => {
  expect(projectCapabilities({ actorRole: 'instructor', isResponsibleInstructor: true, isStudentLeader: false, isStudentMember: false, isIndividualOwner: false, archived: false })).toEqual(expect.objectContaining({
    canView: true,
    canComment: true,
    canAnnounce: true,
    canCreateTask: false,
    canAssignTask: false,
    canMoveAnyTask: false,
    canManageMembersInWorkspace: false,
    canTransferLeadership: false,
  }))
})

it('lets a student leader manage project work but not the official roster', () => {
  expect(projectCapabilities({ actorRole: 'student', isResponsibleInstructor: false, isStudentLeader: true, isStudentMember: true, isIndividualOwner: false, archived: false })).toEqual(expect.objectContaining({
    canCreateTask: true,
    canAssignTask: true,
    canManageMembersInWorkspace: false,
    canTransferLeadership: true,
    canAnnounce: false,
  }))
})
```

- [ ] **Step 3: Run the focused tests and verify failure**

Run: `npx vitest run src/features/tasks/taskScope.test.ts src/features/projects/projectPermissions.test.ts`

Expected: FAIL because both modules are missing.

- [ ] **Step 4: Implement the shared modules**

```ts
// src/features/tasks/taskScope.ts
export type TaskScope = 'personal' | 'course_assignment' | 'project'
export type TaskScopeInput = { project_id: string | null; section_id: string | null }
export type WorkloadTask = TaskScopeInput & { created_by: string | null; assigned_to: string | null }
export type WorkloadActor = { id: string; role: 'student' | 'instructor' | 'admin' }

export function taskScope(task: TaskScopeInput): TaskScope {
  if (task.project_id) return 'project'
  if (task.section_id) return 'course_assignment'
  return 'personal'
}

export function taskScopeLabel(task: TaskScopeInput) {
  return { personal: 'Personal Task', course_assignment: 'Course Assignment', project: 'Project Task' }[taskScope(task)]
}

export function isTaskInRoleWorkload(task: WorkloadTask, actor: WorkloadActor) {
  const scope = taskScope(task)
  if (actor.role === 'instructor') return scope === 'personal' && task.created_by === actor.id
  if (actor.role === 'admin') return scope === 'personal' && task.created_by === actor.id
  if (scope === 'personal') return task.created_by === actor.id
  if (scope === 'course_assignment') return true
  return task.created_by === actor.id || task.assigned_to === actor.id
}
```

Implement `projectCapabilities` as a pure function returning named booleans. Archived projects keep view/comment access but disable task creation, assignment, movement, and leader transfer.

- [ ] **Step 5: Delegate the old context label and pass focused tests**

Replace `taskContextLabel` with an exported alias/wrapper around `taskScopeLabel`, then run the Step 3 command.

Expected: PASS.

- [ ] **Step 6: Create a commit checkpoint only if commit authorization exists**

```powershell
git add src/features/tasks/taskScope.ts src/features/tasks/taskScope.test.ts src/features/projects/projectPermissions.ts src/features/projects/projectPermissions.test.ts src/features/academic/taskContext.ts
git commit -m "refactor: define task scopes and project capabilities"
```

If commit authorization does not exist, leave the files uncommitted and continue while preserving this task boundary in the final change summary.

---

### Task 2: Enforce project authority and repair legacy data in PostgreSQL

**Files:**
- Create: `supabase/migrations/20260920_002_enforce_project_task_authority.sql`
- Create: `supabase/tests/fixtures/project_authority_schema.sql`
- Create: `supabase/tests/project_authority.sql`
- Create: `scripts/test-project-authority.mjs`
- Modify: `package.json:6-17`

**Interfaces:**
- Consumes: task scopes from nullable keys; student roles from `profiles`; course ownership from `course_sections.instructor_id`.
- Produces: `private.can_view_project(uuid)`, `private.can_manage_project_work(uuid)`, `private.can_administer_course_project(uuid)`, `private.can_announce_project(uuid)`.
- Produces: `public.update_course_project_roster(uuid, uuid[], uuid)` for atomic course-project membership and leader changes.
- Produces: database constraints and policies that every later UI task relies on.

- [ ] **Step 1: Build a disposable role fixture**

Create identities for one instructor, one student leader, two student members, one outsider, and one admin. Seed one course group project, one individual project, personal tasks, a course assignment, and project tasks. Define `auth.uid()` through `request.jwt.claim.sub`, matching the existing movement fixture pattern.

- [ ] **Step 2: Write failing SQL authorization assertions**

The SQL test must use savepoints and exception blocks to assert:

```sql
-- Instructor project-task insert is rejected.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);
do $$ begin
  begin
    insert into public.tasks(project_id, created_by, title)
    values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'Forbidden instructor task');
    raise exception 'expected instructor project-task insert to fail';
  exception when insufficient_privilege or raise_exception or check_violation then null;
  end;
end $$;

-- Student leader can assign a same-project student member.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000020', true);
insert into public.tasks(project_id, created_by, assigned_to, title)
values (
  '10000000-0000-0000-0000-000000000001',
  auth.uid(),
  '00000000-0000-0000-0000-000000000021',
  'Allowed member task'
);

-- Outsider/instructor assignment, instructor membership, and instructor leader
-- rows are each rejected in separate exception assertions.
```

Also test all five Review Focus cases owned by the database: stale instructor mutation, protected-field forgery, member removal unassignment, current-leader removal rejection, and assignment to a nonmember.

- [ ] **Step 3: Add the PGlite harness and prove the tests fail**

```js
import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const db = new PGlite()
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(await read('supabase/migrations/20260920_002_enforce_project_task_authority.sql'))
  await db.exec(await read('supabase/tests/project_authority.sql'))
  console.log('PASS: project authority, task scopes, roster transitions, protected fields')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await db.close()
}
```

Run: `node scripts/test-project-authority.mjs`

Expected: FAIL until the migration exists and satisfies every assertion.

- [ ] **Step 4: Implement deterministic data repair first in the migration**

Use the known task UUID and defensive predicates:

```sql
delete from public.tasks t
using public.projects project, public.profiles creator
where t.id = '269a8116-415c-4615-95b1-b59e0193d860'::uuid
  and t.title = 'Review final documentation'
  and t.project_id = project.id
  and project.id = '1fe5b45e-cc0a-44e9-860a-f008ca210724'::uuid
  and creator.id = t.created_by
  and creator.role = 'instructor';

delete from public.project_members member
using public.profiles profile
where profile.id = member.user_id
  and profile.role <> 'student';

update public.tasks task
set assigned_to = null
where task.project_id is not null
  and task.assigned_to is not null
  and not exists (
    select 1
    from public.project_members member
    join public.profiles profile on profile.id = member.user_id
    where member.project_id = task.project_id
      and member.user_id = task.assigned_to
      and profile.role = 'student'
  );
```

Before applying locally or remotely, add a preflight query that lists any group project with zero or multiple student leaders. Stop migration application and report those rows if the result is nonempty; do not choose leaders arbitrarily.

- [ ] **Step 5: Add task-scope and student-membership invariants**

Add `tasks_one_scope`:

```sql
alter table public.tasks
  add constraint tasks_one_scope
  check (not (project_id is not null and section_id is not null));
```

Replace the owner-membership trigger so only student creators become members. Add a `before insert or update` trigger on `project_members` that rejects non-students and rejects `manager`/`owner` for non-students with a clear exception.

- [ ] **Step 6: Replace the broad capability helper**

Create stable `security definer` functions in `private`, set `search_path = public`, use `(select auth.uid())`, revoke execution from `public`, `anon`, and `authenticated`, and grant no direct execution because RLS calls them internally.

`can_manage_project_work` returns true only for a student member with `owner` or `manager`. `can_administer_course_project` returns true only for an admin or the instructor assigned to the project's section. A legacy instructor creator is view/comment/announce eligible but not task- or roster-management eligible.

- [ ] **Step 7: Replace task policies and protect update columns**

Create separate insert branches for personal tasks, course assignments, and project tasks. Keep one select policy but preserve personal privacy. Delete policy permits personal-task owners, course-assignment instructors/admins, and student project-task creators in their managed project.

Replace direct `project_members` insert/update/delete policies so course-project roster changes are allowed only through the validated instructor/admin RPC; student leaders receive no direct membership mutation policy. Replace the `projects` update/delete policies so course-project lifecycle changes require the responsible instructor/admin, while student-created projects retain their student-owner lifecycle rule. Replace the project insert policy so an instructor must supply a section they teach; an instructor cannot create a new standalone project.

Add a `before update` trigger equivalent to:

```sql
if old.project_id is not null then
  if not private.can_manage_project_work(old.project_id)
     and new.status is distinct from old.status then
    if old.assigned_to is distinct from (select auth.uid()) then
      raise exception 'Only the task creator or assignee can update project task status';
    end if;
  end if;

  if old.assigned_to = (select auth.uid())
     and not private.can_manage_project_work(old.project_id)
     and row(new.title, new.description, new.priority, new.due_date,
             new.project_id, new.section_id, new.assigned_to, new.created_by)
         is distinct from
         row(old.title, old.description, old.priority, old.due_date,
             old.project_id, old.section_id, old.assigned_to, old.created_by) then
    raise exception 'Assigned students may update project task status only';
  end if;
end if;
```

Ensure project-work managers remain students through the helper and assignees remain same-project students through the existing assignee trigger.

- [ ] **Step 8: Add the atomic course-project roster RPC**

`update_course_project_roster(p_project_id uuid, p_member_ids uuid[], p_leader_id uuid)` must validate the caller, project/course relationship, enrollment of every requested student, exactly one group leader, and individual-project ownership. Lock the project and current membership rows. Before deleting a removed member, reject removal of the current leader unless `p_leader_id` names a retained replacement. Unassign that member's noncompleted tasks, replace student memberships, assign the leader, and insert project activity in the same transaction.

Grant execution only to `authenticated`. Revoke from `public` and `anon`.

- [ ] **Step 9: Run both database suites**

Update `package.json`:

```json
"test:db": "node scripts/test-project-movements.mjs && node scripts/test-project-authority.mjs"
```

Run: `npm run test:db`

Expected: both movement and authority suites PASS.

- [ ] **Step 10: Create a commit checkpoint only if commit authorization exists**

```powershell
git add supabase/migrations/20260920_002_enforce_project_task_authority.sql supabase/tests/fixtures/project_authority_schema.sql supabase/tests/project_authority.sql scripts/test-project-authority.mjs package.json
git commit -m "fix: enforce student project task authority"
```

---

### Task 3: Separate instructor and student task workloads

**Files:**
- Modify: `src/hooks/useTasks.ts:79-168`
- Modify: `src/hooks/useTasks.test.tsx`
- Modify: `src/pages/Tasks.tsx:139-455`
- Create: `src/pages/Tasks.test.tsx`
- Modify: `src/pages/PriorityMatrix.tsx:186-259`
- Modify: `src/pages/PriorityMatrix.test.tsx`
- Modify: `src/features/app-shell/navigationConfig.ts:43-52`
- Modify: `src/components/BottomNav.tsx:21-28`

**Interfaces:**
- Consumes: `isTaskInRoleWorkload` and `taskScopeLabel` from Task 1.
- Produces: instructor My Tasks and Priority Matrix containing personal tasks only; student surfaces retain distinct task scopes.

- [ ] **Step 1: Add failing hook tests**

Seed the Supabase mock with one instructor personal task, one instructor-created course assignment, one visible student project task, and another user's personal task. Assert an instructor receives only their personal task. In the student case, assert the hook retains the student's personal task, course assignment, and owned/assigned project task while excluding another student's project task.

- [ ] **Step 2: Add failing page tests**

In `PriorityMatrix.test.tsx`, render as instructor and assert only `Personal Task` is available in the context selector and no course/project task cards render. Render as student and assert all three context labels render and retain their exact links.

Add a `Tasks` test that asserts the instructor's Add Task flow creates `{ projectId: null, sectionId: null, assignedTo: null }` and the board exposes edit/delete only on the instructor's personal task.

- [ ] **Step 3: Run focused tests and verify failure**

Run: `npx vitest run src/hooks/useTasks.test.tsx src/pages/PriorityMatrix.test.tsx src/pages/Tasks.test.tsx`

Expected: instructor assertions fail because current queries include teaching and oversight records.

- [ ] **Step 4: Filter role workloads at the hook boundary**

After Supabase returns RLS-visible rows, apply `isTaskInRoleWorkload(task, { id: userId, role })`. Fetch submissions only for student-visible course assignments. Continue enriching project tasks with assignee names and project section IDs for student routing, but do not fetch those enrichments for an instructor's personal-only result.

- [ ] **Step 5: Make scope filters explicit**

Use fixed ordered filters rather than sorting labels from returned data:

```ts
const scopeOptions = user?.role === 'instructor'
  ? ['All Tasks', 'Personal Task']
  : ['All Tasks', 'Personal Task', 'Course Assignment', 'Project Task']
```

Keep project/task links unchanged for students. Update instructor helper copy from teaching workload to private personal workload.

- [ ] **Step 6: Ensure mobile instructor navigation exposes My Tasks**

Add `{ to: '/tasks', label: 'Tasks', icon: CheckSquare, badgeKey: 'tasks' }` to the instructor bottom links. Keep the existing desktop `INSTRUCTOR_LINKS` My Tasks entry.

- [ ] **Step 7: Pass focused and existing task tests**

Run: `npx vitest run src/hooks/useTasks.test.tsx src/pages/PriorityMatrix.test.tsx src/pages/Tasks.test.tsx src/features/tasks/PersonalTaskEditor.test.tsx`

Expected: PASS.

- [ ] **Step 8: Create a commit checkpoint only if commit authorization exists**

```powershell
git add src/hooks/useTasks.ts src/hooks/useTasks.test.tsx src/pages/Tasks.tsx src/pages/Tasks.test.tsx src/pages/PriorityMatrix.tsx src/pages/PriorityMatrix.test.tsx src/features/app-shell/navigationConfig.ts src/components/BottomNav.tsx
git commit -m "feat: separate personal and academic task workloads"
```

---

### Task 4: Make the Project Workspace honor instructor oversight and student leadership

**Files:**
- Modify: `src/features/projects/projectWorkspaceTypes.ts`
- Modify: `src/features/projects/ProjectWorkspaceScreen.tsx:68-870`
- Create: `src/features/projects/ProjectWorkspaceScreen.test.tsx`
- Reuse: `src/features/projects/projectPermissions.ts`

**Interfaces:**
- Consumes: `projectCapabilities`, database policies, and roster RPC from Tasks 1-2.
- Produces: role-specific project controls with no instructor task or leader mutation path.

- [ ] **Step 1: Write failing instructor oversight tests**

Mock an instructor-created group project where the signed-in instructor is the project creator and responsible course instructor. Assert:

```ts
expect(screen.getByRole('heading', { name: 'Project Board' })).toBeInTheDocument()
expect(screen.queryByRole('button', { name: 'Add Task' })).not.toBeInTheDocument()
expect(screen.queryByRole('button', { name: /make group leader/i })).not.toBeInTheDocument()
expect(screen.queryByRole('button', { name: /invite member/i })).not.toBeInTheDocument()
expect(screen.queryByRole('button', { name: /archive project/i })).not.toBeInTheDocument()
expect(screen.queryByRole('button', { name: /delete project/i })).not.toBeInTheDocument()
expect(screen.getByRole('textbox', { name: /project comment/i })).toBeEnabled()
```

Also assert task cards are view-only and no drag listeners are attached.

- [ ] **Step 2: Write failing student-leader and member tests**

For a student leader, assert Add Task, Edit task, Delete task, and leadership transfer appear for a task created by that leader; the assignee options contain only the leader and student members; and membership controls do not appear. For a historical task created by an instructor, assert the leader cannot rewrite its author or content. For a regular member, assert Add Task and assignment controls are absent while an assigned task remains movable. For an individual owner, assert only the owner appears as an assignee and leadership transfer is absent. Add focused `ProjectTaskEditor` tests proving title, description, priority, due date, and student-member assignment updates are submitted together and instructor/noncreator renders have no editor.

- [ ] **Step 3: Run the workspace tests and verify failure**

Run: `npx vitest run src/features/projects/ProjectWorkspaceScreen.test.tsx src/features/projects/projectPermissions.test.ts`

Expected: instructor controls currently remain visible because `canManage` includes instructor/creator status.

- [ ] **Step 4: Replace `canManage` with explicit capabilities**

Calculate `isStudentLeader`, `isIndividualOwner`, `isResponsibleInstructor`, and `isStudentMember`, then call `projectCapabilities`. Use individual capability names at every render and handler boundary. Add early returns to task, leader-transfer, archive/delete, and member handlers so stale UI state cannot call forbidden mutations.

Remove the instructor from `visibleMembers`, workload counts, assignee options, and leader labels. Keep the instructor identity as project metadata, labelled `Instructor`, rather than a team role.

- [ ] **Step 5: Enforce task ownership in handlers**

Task creation requires `capabilities.canCreateTask`. Assignee options are derived only from student project members; individual projects expose only their owner. Task status movement uses a helper that allows the student leader for tasks they created and regular members only for tasks assigned to them. Database rejection restores the optimistic board snapshot and refreshes the workspace.

- [ ] **Step 6: Add leader-owned task editing and deletion**

Render `ProjectTaskEditor` only when the authenticated student created the project task and still manages project work. Reuse the student-member-only assignee list. Save only editable task fields; never submit `created_by`, `project_id`, or `section_id`. Confirm deletion in the editor and refresh the board after success. Historical instructor-created tasks remain readable and movable by their assigned student but have no edit/delete control.

- [ ] **Step 7: Keep project comments separate and author-managed**

Extract the existing comment list/form into `ProjectComments`. Permit every authorized viewer to post. Show Edit and Delete only for `comment.author_id === user.id`; update only `body`, delete only the selected comment ID, and refresh after each mutation. Add tests proving an instructor can comment, a student member can comment, and neither can edit or delete another author's comment.

- [ ] **Step 8: Remove course-project roster/lifecycle controls from the workspace**

Delete the instructor invite/direct-leader/archive/delete render paths from Project Workspace. Student leadership transfer remains student-to-student. Standalone student-created project ownership behavior remains intact where the current product supports it.

- [ ] **Step 9: Pass workspace tests**

Run: `npx vitest run src/features/projects/ProjectWorkspaceScreen.test.tsx src/features/projects/projectPermissions.test.ts`

Expected: PASS for instructor, leader, member, and individual-owner cases.

- [ ] **Step 10: Create a commit checkpoint only if commit authorization exists**

```powershell
git add src/features/projects/projectWorkspaceTypes.ts src/features/projects/ProjectWorkspaceScreen.tsx src/features/projects/ProjectWorkspaceScreen.test.tsx src/features/projects/ProjectTaskEditor.tsx src/features/projects/ProjectTaskEditor.test.tsx src/features/projects/ProjectComments.tsx src/features/projects/ProjectComments.test.tsx
git commit -m "fix: separate project oversight from student work"
```

---

### Task 5: Move official course-project membership and lifecycle controls to Course Workspace

**Files:**
- Modify: `src/features/courses/CourseWorkspaceScreen.tsx:61-1150`
- Create: `src/features/courses/CourseProjectAdministration.test.tsx`

**Interfaces:**
- Consumes: `public.update_course_project_roster(project_id, member_ids, leader_id)` from Task 2.
- Produces: instructor-only group membership, leader selection, archive, and delete controls in the parent course.

- [ ] **Step 1: Write failing course administration tests**

Render as the assigned instructor. Open an existing group project's administration panel and assert only enrolled students appear, exactly one retained member is selected as leader, and Save invokes:

```ts
supabase.rpc('update_course_project_roster', {
  p_project_id: project.id,
  p_member_ids: selectedStudentIds,
  p_leader_id: selectedLeaderId,
})
```

Test the current-leader removal response and assert the UI keeps selections, shows `Select a replacement Group Leader before removing the current leader.`, and does not claim success.

- [ ] **Step 2: Verify the focused test fails**

Run: `npx vitest run src/features/courses/CourseProjectAdministration.test.tsx`

Expected: FAIL because existing project cards have no administration panel.

- [ ] **Step 3: Add a per-project administration panel**

For `canTeach`, add Manage Group, Archive/Restore, and Delete actions on course project cards. Manage Group uses the enrolled roster, member checkboxes, and a leader select restricted to checked students. Individual projects expose their single enrolled owner and no leader transfer.

Keep project creation behavior: instructor selects initial students and a student leader, but the instructor is never submitted as a project member. Refresh course summaries after successful RPC, archive, or delete operations.

- [ ] **Step 4: Clarify assignment and project copy**

Use `Course Assignments` for instructor-authored section tasks and `Student Project Work` for project progress. Remove phrases such as `assigned to me` from instructor project summaries; replace them with student completion, open task, and overdue counts.

- [ ] **Step 5: Pass the course test and relevant existing tests**

Run: `npx vitest run src/features/courses/CourseProjectAdministration.test.tsx src/features/tasks/taskScope.test.ts`

Expected: PASS.

- [ ] **Step 6: Create a commit checkpoint only if commit authorization exists**

```powershell
git add src/features/courses/CourseWorkspaceScreen.tsx src/features/courses/CourseProjectAdministration.test.tsx
git commit -m "feat: administer project groups from courses"
```

---

### Task 6: Add project announcements with scoped notifications

**Files:**
- Create: `supabase/migrations/20260920_003_project_announcements.sql`
- Extend: `supabase/tests/fixtures/project_authority_schema.sql`
- Extend: `supabase/tests/project_authority.sql`
- Modify: `src/features/projects/projectWorkspaceTypes.ts`
- Create: `src/features/projects/ProjectAnnouncements.tsx`
- Create: `src/features/projects/ProjectAnnouncements.test.tsx`
- Modify: `src/features/projects/ProjectWorkspaceScreen.tsx`
- Modify: `src/hooks/useNotifications.ts` (extend `NotificationType` with `project_announcement`)
- Modify: `src/lib/notificationTypeMeta.ts`
- Create: `src/lib/notificationTypeMeta.test.ts`
- Modify: `src/pages/Notifications.tsx` (classify `project_announcement` as Collaborative)

**Interfaces:**
- Produces: `project_announcements` table and `project_announcement` notification type.
- Consumes: `private.can_view_project` and `private.can_announce_project` from Task 2.
- Produces: `<ProjectAnnouncements projectId announcements canPublish onRefresh />`.

- [ ] **Step 1: Add failing SQL announcement tests**

Assert the responsible instructor can insert, a student member can select but cannot insert, an outsider cannot select, and the instructor author may update/delete. Seed a student who is both enrolled and a member, publish one project announcement, and assert exactly one notification for that student and none for the instructor.

- [ ] **Step 2: Add failing component tests**

Instructor render: title/body form and Publish button appear. Student render: announcement list appears without publishing controls. Verify comments are absent from the announcement component so both sections remain distinct. Verify a successful insert uses `{ project_id, author_id, title, body }` and refreshes. Verify Edit and Delete appear only when `announcement.author_id === user.id`, update only title/body, and delete only the selected announcement ID.

- [ ] **Step 3: Run the focused tests and verify failure**

Run: `npm run test:db && npx vitest run src/features/projects/ProjectAnnouncements.test.tsx`

Expected: FAIL because the table and component do not exist.

- [ ] **Step 4: Create the announcement table and policies**

```sql
create table public.project_announcements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 160),
  body text not null default '' check (length(body) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index project_announcements_project_created_idx
  on public.project_announcements(project_id, created_at desc);
alter table public.project_announcements enable row level security;
```

Add select, insert, update, and delete policies using the capability helpers. Author checks use `(select auth.uid())`. Add the table to `supabase_realtime` only if it is not already published.

- [ ] **Step 5: Add activity and notification triggers**

On insert, record `posted_announcement` in `project_activity`. Insert one `project_announcement` notification per current student project member, excluding the author and deduplicating by user ID. Use link `/projects/<project_id>` and include the announcement title without exposing comment bodies or private profile data.

Extend the `project_activity.action` check constraint to include `posted_announcement` before installing the trigger.

- [ ] **Step 6: Implement and integrate the announcement component**

Fetch announcements with author profiles alongside comments. Subscribe to `project_announcements` by project ID. Place the Announcements card above Project Comments. Instructor `canPublish` comes from `projectCapabilities`; students receive read-only props. Allow the responsible instructor to edit or delete only announcements they authored, surface database errors without optimistic data loss, and keep comment creation unchanged.

- [ ] **Step 7: Add notification presentation metadata**

Map `project_announcement` to the announcement group/icon and retain its `/projects/:id` link. Add a focused metadata test so it does not fall into an unknown notification category.

- [ ] **Step 8: Pass database and component tests**

Run: `npm run test:db && npx vitest run src/features/projects/ProjectAnnouncements.test.tsx src/hooks/useNotifications.test.tsx src/lib/notificationTypeMeta.test.ts`

Expected: PASS, including recipient deduplication.

- [ ] **Step 9: Create a commit checkpoint only if commit authorization exists**

```powershell
git add supabase/migrations/20260920_003_project_announcements.sql supabase/tests/fixtures/project_authority_schema.sql supabase/tests/project_authority.sql src/features/projects/projectWorkspaceTypes.ts src/features/projects/ProjectAnnouncements.tsx src/features/projects/ProjectAnnouncements.test.tsx src/features/projects/ProjectWorkspaceScreen.tsx src/hooks/useNotifications.ts src/lib/notificationTypeMeta.ts src/lib/notificationTypeMeta.test.ts src/pages/Notifications.tsx
git commit -m "feat: add project-scoped announcements"
```

---

### Task 7: Apply migrations, verify live invariants, and complete role-based QA

**Files:**
- Modify: `src/pages/Help.tsx`
- Update generated graph files through `graphify update .`
- Do not add screenshots containing account data to the repository.

**Interfaces:**
- Consumes: all prior tasks.
- Produces: applied Supabase migrations, acceptance evidence, cleaned temporary QA data, and a review-ready working tree.

- [ ] **Step 1: Update user-facing help**

Document that instructor My Tasks are private, course assignments live in Course Workspaces, project tasks are created by student leaders, instructors monitor/comment/announce, and membership changes occur from the parent course.

- [ ] **Step 2: Run the complete local automated gate before remote changes**

Run:

```powershell
npm run test:db
npm test -- --reporter=dot
npm run lint
npm run build
git diff --check
```

Expected: all commands pass. If the existing PWA screenshot deletions still break `npm run gate`, report that unrelated existing blocker separately and do not claim the complete repository gate passed.

- [ ] **Step 3: Run live preflight through Supabase MCP**

Query and save counts for:

- group projects with zero or multiple student leaders;
- non-student project members;
- project tasks assigned to nonmembers or nonstudents;
- tasks with both `project_id` and `section_id`;
- the exact `Review final documentation` row; and
- the three historical instructor-created project tasks that must remain.

Stop before migration application if leader repair is ambiguous. Resolve the data choice with the user rather than selecting a student automatically.

- [ ] **Step 4: Apply migrations through Supabase MCP in order**

Apply `enforce_project_task_authority`, verify live invariants, then apply `project_announcements`. Do not use the Supabase CLI as a substitute. Confirm both entries with the MCP migration list.

- [ ] **Step 5: Run post-migration SQL probes through Supabase MCP**

In rollback-only transactions or exception blocks, prove that an instructor cannot insert/update/delete a project task or become a member/leader, a leader can assign a student member, a regular member can change assigned-task status only, and announcement recipient counts are correct. Verify the named task is gone and the three preserved historical tasks remain.

Run Supabase security and performance advisors. Fix findings introduced by these migrations; report pre-existing advisor findings separately.

- [ ] **Step 6: Run Helium desktop and mobile acceptance tests with Chrome DevTools MCP**

Use the existing visual instructor, visual student leader, regular visual student, and Visual Student 2 accounts. Verify:

1. Instructor My Tasks contains only private personal tasks and supports create/edit/move/delete.
2. Instructor Course Workspace creates a course assignment separately from personal tasks.
3. Instructor Project Workspace has no task/member/leader/lifecycle mutation controls and can post an announcement and comment.
4. Student leader creates an unassigned task, assigns it to self, then assigns a second task to a student member; no instructor appears in the selector.
5. Regular member changes only their assigned task's status and cannot modify protected fields.
6. Leader transfers only to another student and the recipient can accept/decline.
7. Course and project announcements arrive realtime only for their intended audiences.
8. Membership removal unassigns open tasks and removes future project notifications.
9. Desktop and mobile layouts remain readable, keyboard reachable, and free of horizontal clipping.
10. Console errors, warnings, page issues, and failed network requests are absent.

- [ ] **Step 7: Remove temporary QA records**

Delete temporary tasks, comments, announcements, notifications, memberships, and projects created by the acceptance test. Requery by the exact QA prefix and confirm zero temporary rows remain. Preserve permanent demo accounts and baseline demo data.

- [ ] **Step 8: Refresh the knowledge graph and rerun affected checks**

Run: `graphify update .`

Then rerun any test, lint, or build command affected by graph generation hooks. Run `git diff --check` again.

- [ ] **Step 9: Run the required Codex review loop**

Run: `codex review --uncommitted`

Verify each finding against the current diff. Fix actionable defects from this implementation, rerun the affected validation, and repeat the review until none remain. Keep unrelated existing findings separate and do not change unrelated user work.

- [ ] **Step 10: Create the final commit only if commit authorization exists**

```powershell
git add src/pages/Help.tsx graphify-out docs/superpowers/specs/2026-09-20-project-task-authority-design.md docs/superpowers/plans/2026-09-20-project-task-authority.md
git commit -m "docs: explain project task authority"
```

Do not push, open a pull request, or deploy unless the user explicitly authorizes that action.

---

## Completion Evidence

The implementation is complete only when all of the following are available:

- focused unit and component test output for task scopes, role capabilities, task surfaces, course administration, and project announcements;
- both PGlite database suites passing;
- full Vitest, lint, build, and diff checks passing, with unrelated gate blockers identified precisely;
- Supabase MCP migration, invariant-query, and advisor evidence;
- Helium screenshots for instructor, leader, regular member, and mobile views;
- realtime notification evidence for both announcement scopes;
- proof that temporary QA records were removed;
- updated Graphify output; and
- a Codex review with no actionable finding introduced by this implementation.






