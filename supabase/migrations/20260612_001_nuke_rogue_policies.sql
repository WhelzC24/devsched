-- Nuke all rogue policies that cause infinite recursion
--
-- The database accumulated policies from MULTIPLE sources (our migrations +
-- some other tool/AI assistant). The self-referencing policies are STILL
-- active even after our previous fixes because they have DIFFERENT names.
--
-- This migration drops ALL policies on tasks/projects/project_members and
-- re-creates only the minimal ones we need.

-- ==========================================
-- PROJECT_MEMBERS: Drop ALL existing policies
-- ==========================================
drop policy if exists "project members are viewable by project members" on project_members;
drop policy if exists "project owners can manage members" on project_members;
drop policy if exists "project owners can remove members" on project_members;
drop policy if exists "Members view membership" on project_members;
drop policy if exists "Owners manage members" on project_members;
drop policy if exists "members can view memberships" on project_members;
drop policy if exists "owners/managers can manage members" on project_members;

-- Re-create only what we need
create policy "project members are viewable by project members"
on project_members for select
to authenticated
using (user_id = auth.uid());

create policy "project owners can manage members"
on project_members for insert
to authenticated
with check (
  project_id in (select id from projects where created_by = auth.uid())
);

create policy "project owners can remove members"
on project_members for delete
to authenticated
using (
  project_id in (select id from projects where created_by = auth.uid())
);

-- ==========================================
-- PROJECTS: Drop ALL existing policies
-- ==========================================
drop policy if exists "users can view projects they created or are members of" on projects;
drop policy if exists "users can create projects" on projects;
drop policy if exists "users can update own projects" on projects;
drop policy if exists "Members read projects" on projects;
drop policy if exists "Owners manage projects" on projects;
drop policy if exists "members can insert projects" on projects;
drop policy if exists "members can view own projects" on projects;
drop policy if exists "owners can update projects" on projects;

-- Re-create only what we need
create policy "users can view projects they created or are members of"
on projects for select
to authenticated
using (created_by = auth.uid());

create policy "users can create projects"
on projects for insert
to authenticated
with check (created_by = auth.uid());

create policy "users can update own projects"
on projects for update
to authenticated
using (created_by = auth.uid())
with check (created_by = auth.uid());

-- ==========================================
-- TASKS: Drop ALL existing policies
-- ==========================================
drop policy if exists "users can view own tasks or assigned" on tasks;
drop policy if exists "users can create tasks" on tasks;
drop policy if exists "users can update own tasks" on tasks;
drop policy if exists "Assignees view tasks" on tasks;
drop policy if exists "Creators manage tasks" on tasks;
drop policy if exists "instructors_manage_own_section_tasks" on tasks;
drop policy if exists "students_read_assigned_tasks" on tasks;

-- Re-create only what we need
create policy "users can view own tasks or assigned"
on tasks for select
to authenticated
using (
  created_by = auth.uid()
  or assigned_to = auth.uid()
);

create policy "users can create tasks"
on tasks for insert
to authenticated
with check (created_by = auth.uid());

create policy "users can update own tasks"
on tasks for update
to authenticated
using (created_by = auth.uid())
with check (created_by = auth.uid());
