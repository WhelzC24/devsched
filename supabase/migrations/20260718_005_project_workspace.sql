-- Native Project Workspace: Monday-style board, comments, activity, and team access.

alter table public.projects
  add column if not exists due_date date;

alter table public.projects
  alter column status set default 'active';

alter table public.project_members
  alter column project_id set not null,
  alter column user_id set not null;

alter table public.project_members
  add constraint project_members_project_user_key unique (project_id, user_id);

create schema if not exists private;

create or replace function private.is_project_member(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = project_uuid
      and pm.user_id = auth.uid()
  );
$$;

create or replace function private.can_manage_project(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = project_uuid
      and p.created_by = auth.uid()
  )
  or exists (
    select 1
    from public.project_members pm
    where pm.project_id = project_uuid
      and pm.user_id = auth.uid()
      and coalesce(pm.role, 'member') in ('owner', 'manager')
  )
  or exists (
    select 1
    from public.profiles pr
    where pr.id = auth.uid()
      and pr.role in ('instructor', 'admin')
  );
$$;

create or replace function public.add_project_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is not null then
    insert into public.project_members(project_id, user_id, role)
    values (new.id, new.created_by, 'owner')
    on conflict (project_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists add_project_owner_membership_trigger on public.projects;
create trigger add_project_owner_membership_trigger
  after insert on public.projects
  for each row execute function public.add_project_owner_membership();

insert into public.project_members(project_id, user_id, role)
select p.id, p.created_by, 'owner'
from public.projects p
where p.created_by is not null
on conflict (project_id, user_id) do nothing;

create table if not exists public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_activity (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('created_project', 'added_task', 'updated_task', 'moved_task', 'commented', 'added_member', 'updated_project')),
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists project_comments_project_created_idx
  on public.project_comments(project_id, created_at desc);

create index if not exists project_activity_project_created_idx
  on public.project_activity(project_id, created_at desc);

alter table public.project_comments enable row level security;
alter table public.project_activity enable row level security;

grant select, insert, update, delete on public.project_comments to authenticated;
grant select, insert, update, delete on public.project_activity to authenticated;

drop policy if exists "Users can view own projects" on public.projects;
create policy "Users can view own projects"
on public.projects for select to authenticated
using (
  created_by = auth.uid()
  or private.is_project_member(id)
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('instructor', 'admin')
  )
);

drop policy if exists "Users can update own projects" on public.projects;
create policy "Users can update own projects"
on public.projects for update to authenticated
using (private.can_manage_project(id))
with check (private.can_manage_project(id));

drop policy if exists "Members can view own memberships" on public.project_members;
drop policy if exists "project members are viewable by project members" on public.project_members;
create policy "Project members can view team roster"
on public.project_members for select to authenticated
using (
  user_id = auth.uid()
  or private.is_project_member(project_id)
  or private.can_manage_project(project_id)
);

drop policy if exists "Project owners can add members" on public.project_members;
drop policy if exists "project owners can manage members" on public.project_members;
create policy "Project managers can add members"
on public.project_members for insert to authenticated
with check (private.can_manage_project(project_id));

drop policy if exists "Project owners can remove members" on public.project_members;
drop policy if exists "project owners can remove members" on public.project_members;
create policy "Project managers can remove members"
on public.project_members for delete to authenticated
using (private.can_manage_project(project_id));

drop policy if exists "Users can view own tasks" on public.tasks;
create policy "Users can view own tasks"
on public.tasks for select to authenticated
using (
  created_by = auth.uid()
  or assigned_to = auth.uid()
  or (project_id is not null and private.is_project_member(project_id))
  or (section_id is not null and private.is_enrolled_in_section(section_id))
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('instructor', 'admin')
  )
);

drop policy if exists "Users can update own tasks" on public.tasks;
create policy "Users can update own tasks"
on public.tasks for update to authenticated
using (
  created_by = auth.uid()
  or assigned_to = auth.uid()
  or (project_id is not null and private.is_project_member(project_id))
)
with check (
  created_by = auth.uid()
  or assigned_to = auth.uid()
  or (project_id is not null and private.is_project_member(project_id))
);

drop policy if exists "project_comments_workspace_select" on public.project_comments;
create policy "project_comments_workspace_select"
on public.project_comments for select to authenticated
using (private.is_project_member(project_id) or private.can_manage_project(project_id));

drop policy if exists "project_comments_members_insert" on public.project_comments;
create policy "project_comments_members_insert"
on public.project_comments for insert to authenticated
with check (author_id = auth.uid() and (private.is_project_member(project_id) or private.can_manage_project(project_id)));

drop policy if exists "project_comments_authors_update" on public.project_comments;
create policy "project_comments_authors_update"
on public.project_comments for update to authenticated
using (author_id = auth.uid())
with check (author_id = auth.uid());

drop policy if exists "project_comments_authors_delete" on public.project_comments;
create policy "project_comments_authors_delete"
on public.project_comments for delete to authenticated
using (author_id = auth.uid());

drop policy if exists "project_activity_workspace_select" on public.project_activity;
create policy "project_activity_workspace_select"
on public.project_activity for select to authenticated
using (private.is_project_member(project_id) or private.can_manage_project(project_id));

drop policy if exists "project_activity_members_insert" on public.project_activity;
create policy "project_activity_members_insert"
on public.project_activity for insert to authenticated
with check ((actor_id is null or actor_id = auth.uid()) and (private.is_project_member(project_id) or private.can_manage_project(project_id)));
