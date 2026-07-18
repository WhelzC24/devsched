-- Add missing columns to tasks if they don't exist
alter table tasks add column if not exists assigned_to uuid references profiles(id) on delete set null;

-- Add missing columns to projects if they don't exist
alter table projects add column if not exists description text;

-- Make sure functions exist
create or replace function set_projects_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function set_tasks_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Create or replace triggers for updated_at
drop trigger if exists projects_updated_at on projects;
create trigger projects_updated_at before update on projects for each row execute function set_projects_updated_at();

drop trigger if exists tasks_updated_at on tasks;
create trigger tasks_updated_at before update on tasks for each row execute function set_tasks_updated_at();

-- Enable RLS
alter table projects enable row level security;
alter table tasks enable row level security;
alter table project_members enable row level security;

-- Drop existing policies to refresh them
drop policy if exists "users can view projects they created or are members of" on projects;
drop policy if exists "users can create projects" on projects;
drop policy if exists "users can update own projects" on projects;

drop policy if exists "users can view own tasks or assigned" on tasks;
drop policy if exists "users can view tasks they created, assigned to, or in their pro" on tasks;
drop policy if exists "users can create tasks" on tasks;
drop policy if exists "users can update own tasks" on tasks;

drop policy if exists "project members are viewable by project members" on project_members;
drop policy if exists "project owners can manage members" on project_members;
drop policy if exists "project owners can remove members" on project_members;

-- RLS Policies for projects
create policy "users can view projects they created or are members of"
on projects for select
to authenticated
using (
  created_by = auth.uid()
  or id in (select project_id from project_members where user_id = auth.uid())
);

create policy "users can create projects"
on projects for insert
to authenticated
with check (created_by = auth.uid());

create policy "users can update own projects"
on projects for update
to authenticated
using (created_by = auth.uid())
with check (created_by = auth.uid());

-- RLS Policies for tasks (shortened policy name to avoid truncation)
create policy "users can view own tasks or assigned"
on tasks for select
to authenticated
using (
  created_by = auth.uid()
  or assigned_to = auth.uid()
  or project_id in (select project_id from project_members where user_id = auth.uid())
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

-- RLS Policies for project_members
create policy "project members are viewable by project members"
on project_members for select
to authenticated
using (
  user_id = auth.uid()
  or project_id in (select project_id from project_members where user_id = auth.uid())
);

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

-- Grant access
grant all privileges on projects to authenticated;
grant all privileges on tasks to authenticated;
grant all privileges on project_members to authenticated;
