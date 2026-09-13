-- Minimal isolated PostgreSQL fixture; never run against an existing database.
create role authenticated;
create role anon;
create schema auth;
create schema private;
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, private to authenticated;
create table public.profiles (id uuid primary key);
create table public.projects (id uuid primary key, created_by uuid references public.profiles);
create table public.tasks (
  id uuid primary key, project_id uuid references public.projects,
  title text not null, status text not null,
  created_by uuid references public.profiles, assigned_to uuid references public.profiles
);
create table public.project_activity (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  actor_id uuid references public.profiles on delete set null,
  action text not null, summary text not null,
  metadata jsonb not null default '{}', created_at timestamptz default now()
);
create table public.notifications (user_id uuid, type text, title text, message text, link text);
alter table public.tasks enable row level security;
alter table public.project_activity enable row level security;
grant select, update on public.tasks to authenticated;
grant select, insert on public.project_activity to authenticated;
grant select on public.notifications to authenticated;
create policy task_read on public.tasks for select to authenticated using (true);
create policy activity_read on public.project_activity for select to authenticated using (true);
-- No activity INSERT policy: an authorized task assignee must still be logged.
-- The harness loads the real owner/assignee UPDATE policy and completion trigger.
insert into public.profiles values
 ('00000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-000000000002'),
 ('00000000-0000-0000-0000-000000000003');
insert into public.projects values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003');
insert into public.tasks values
 ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'QA task', 'todo', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'),
 ('20000000-0000-0000-0000-000000000002', null, 'Personal', 'todo', '00000000-0000-0000-0000-000000000001', null);
