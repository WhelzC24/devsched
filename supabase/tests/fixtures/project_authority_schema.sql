-- Minimal isolated PostgreSQL fixture; never run against an existing database.
create role authenticated;
create role anon;
create schema auth;
create schema private;

create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

grant usage on schema auth, private to authenticated;

create table public.profiles (
  id uuid primary key,
  role text not null check (role in ('student', 'instructor', 'admin'))
);

create table public.course_sections (
  id uuid primary key,
  instructor_id uuid not null references public.profiles(id)
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.course_sections(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  unique (section_id, student_id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references public.profiles(id),
  section_id uuid references public.course_sections(id) on delete set null,
  project_type text not null default 'group' check (project_type in ('individual', 'group')),
  status text not null default 'active',
  archived_at timestamptz,
  due_date date
);

create table public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text default 'member',
  unique (project_id, user_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  section_id uuid references public.course_sections(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'todo',
  priority text not null default 'medium',
  due_date timestamptz,
  created_by uuid references public.profiles(id),
  assigned_to uuid references public.profiles(id),
  course text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.project_activity (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  summary text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.notification_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  push_enabled boolean not null default false,
  prefs jsonb not null default '{}'::jsonb
);

create function private.is_project_member(project_uuid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.project_members
    where project_id = project_uuid and user_id = (select auth.uid())
  )
$$;

create function private.is_enrolled_in_section(section_uuid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.enrollments
    where section_id = section_uuid and student_id = (select auth.uid())
  )
$$;

create function private.set_course_section_class_code()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  return new;
end
$$;

create function private.can_manage_project(project_uuid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.projects where id = project_uuid and created_by = (select auth.uid())
  )
$$;

create function private.add_project_owner_membership()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.project_members(project_id, user_id, role)
  values (new.id, new.created_by, 'owner') on conflict do nothing;
  return new;
end
$$;

create trigger add_project_owner_membership_trigger
after insert on public.projects
for each row execute function private.add_project_owner_membership();

alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.tasks enable row level security;
alter table public.project_activity enable row level security;

grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.project_members to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select on public.profiles, public.course_sections, public.enrollments to authenticated;
grant select, insert on public.project_activity to authenticated;

create policy "Users can view own projects" on public.projects for select to authenticated using (true);
create policy "Users can update own projects" on public.projects for update to authenticated using (private.can_manage_project(id)) with check (private.can_manage_project(id));
create policy "Creators and admins can delete projects" on public.projects for delete to authenticated using (created_by = auth.uid());
create policy "Users can create course-scoped projects" on public.projects for insert to authenticated with check (created_by = auth.uid());
create policy "Project members can view team roster" on public.project_members for select to authenticated using (true);
create policy "Project managers can add members" on public.project_members for insert to authenticated with check (private.can_manage_project(project_id));
create policy "Project managers can remove members" on public.project_members for delete to authenticated using (private.can_manage_project(project_id));
create policy "Instructors and admins can update member roles" on public.project_members for update to authenticated using (private.can_manage_project(project_id));
create policy "Users can view own tasks" on public.tasks for select to authenticated using (true);
create policy "Users can create tasks" on public.tasks for insert to authenticated with check (created_by = auth.uid());
create policy "Users can update own tasks" on public.tasks for update to authenticated using (created_by = auth.uid() or assigned_to = auth.uid()) with check (created_by = auth.uid() or assigned_to = auth.uid());
create policy "Users can delete own tasks" on public.tasks for delete to authenticated using (created_by = auth.uid());
create policy activity_read on public.project_activity for select to authenticated using (true);

insert into public.profiles(id, role) values
  ('00000000-0000-0000-0000-000000000010', 'instructor'),
  ('00000000-0000-0000-0000-000000000020', 'student'),
  ('00000000-0000-0000-0000-000000000021', 'student'),
  ('00000000-0000-0000-0000-000000000022', 'student'),
  ('00000000-0000-0000-0000-000000000030', 'student'),
  ('00000000-0000-0000-0000-000000000040', 'admin');

insert into public.course_sections(id, instructor_id) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010');

insert into public.enrollments(section_id, student_id) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000020'),
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000021'),
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000022');

insert into public.projects(id, name, created_by, section_id, project_type) values
  ('10000000-0000-0000-0000-000000000001', 'Course group', '00000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000001', 'group'),
  ('10000000-0000-0000-0000-000000000002', 'Individual', '00000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000001', 'individual'),
  ('10000000-0000-0000-0000-000000000003', 'Student project', '00000000-0000-0000-0000-000000000020', null, 'group'),
  ('1fe5b45e-cc0a-44e9-860a-f008ca210724', 'DevSched Capstone Board', '00000000-0000-0000-0000-000000000010', null, 'group');

insert into public.project_members(project_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000020', 'manager'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000021', 'member'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000022', 'member'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000022', 'owner'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000020', 'owner'),
  ('1fe5b45e-cc0a-44e9-860a-f008ca210724', '00000000-0000-0000-0000-000000000010', 'owner'),
  ('1fe5b45e-cc0a-44e9-860a-f008ca210724', '00000000-0000-0000-0000-000000000020', 'manager')
on conflict (project_id, user_id) do nothing;

insert into public.tasks(id, project_id, section_id, title, status, created_by, assigned_to) values
  ('20000000-0000-0000-0000-000000000001', null, null, 'Instructor personal', 'todo', '00000000-0000-0000-0000-000000000010', null),
  ('20000000-0000-0000-0000-000000000002', null, '30000000-0000-0000-0000-000000000001', 'Course assignment', 'todo', '00000000-0000-0000-0000-000000000010', null),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', null, 'Member work', 'todo', '00000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000021'),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', null, 'Completed member work', 'completed', '00000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000022'),
  ('269a8116-415c-4615-95b1-b59e0193d860', '1fe5b45e-cc0a-44e9-860a-f008ca210724', null, 'Review final documentation', 'completed', '00000000-0000-0000-0000-000000000010', null),
  ('20000000-0000-0000-0000-000000000005', '1fe5b45e-cc0a-44e9-860a-f008ca210724', null, 'Historical instructor task', 'completed', '00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000020');
