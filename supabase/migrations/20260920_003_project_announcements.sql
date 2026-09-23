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
grant select, insert, update, delete on public.project_announcements to authenticated;

create or replace function public.enforce_project_announcement_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.project_id is distinct from old.project_id
     or new.author_id is distinct from old.author_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Announcement ownership and project scope cannot be changed';
  end if;
  return new;
end
$$;

create trigger enforce_project_announcement_update
before update on public.project_announcements
for each row execute function public.enforce_project_announcement_update();

revoke all on function public.enforce_project_announcement_update() from public, anon, authenticated;

create policy "Project viewers can read announcements"
  on public.project_announcements for select to authenticated
  using (private.can_view_project(project_id));

create policy "Project instructors can publish announcements"
  on public.project_announcements for insert to authenticated
  with check (author_id = (select auth.uid()) and private.can_announce_project(project_id));

create policy "Announcement authors can update announcements"
  on public.project_announcements for update to authenticated
  using (author_id = (select auth.uid()) and private.can_announce_project(project_id))
  with check (author_id = (select auth.uid()) and private.can_announce_project(project_id));

create policy "Announcement authors can delete announcements"
  on public.project_announcements for delete to authenticated
  using (author_id = (select auth.uid()) and private.can_announce_project(project_id));

alter table public.project_activity drop constraint if exists project_activity_action_check;
alter table public.project_activity add constraint project_activity_action_check
  check (action in ('created_project', 'added_task', 'updated_task', 'moved_task', 'commented', 'added_member', 'updated_project', 'changed_leader', 'posted_announcement'));

create or replace function public.publish_project_announcement_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.project_activity(project_id, actor_id, action, summary, metadata)
  values (new.project_id, new.author_id, 'posted_announcement', 'posted project announcement "' || new.title || '"', jsonb_build_object('announcement_id', new.id));

  insert into public.notifications(user_id, type, title, message, link)
  select distinct member.user_id,
    'project_announcement',
    new.title,
    'A new announcement was posted in your project workspace.',
    '/projects/' || new.project_id::text
  from public.project_members member
  join public.profiles profile on profile.id = member.user_id and profile.role = 'student'
  where member.project_id = new.project_id
    and member.user_id <> new.author_id;

  return new;
end
$$;

create trigger publish_project_announcement_events
after insert on public.project_announcements
for each row execute function public.publish_project_announcement_events();

create or replace function public.touch_project_announcement_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end
$$;

create trigger touch_project_announcement_updated_at
before update on public.project_announcements
for each row execute function public.touch_project_announcement_updated_at();

alter table public.notification_settings alter column prefs set default '{
  "task_assigned": true,
  "task_completed": true,
  "task_due_soon": true,
  "project_update": true,
  "project_announcement": true,
  "new_enrollment": true,
  "new_event": true,
  "system_alert": true,
  "urgent_admin": true,
  "info": true,
  "announcement": true,
  "emergency": true,
  "holiday": true
}'::jsonb;

update public.notification_settings
set prefs = jsonb_set(prefs, '{project_announcement}', 'true'::jsonb, true)
where not (prefs ? 'project_announcement');

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_announcements'
    ) then
    alter publication supabase_realtime add table public.project_announcements;
  end if;
end
$$;
