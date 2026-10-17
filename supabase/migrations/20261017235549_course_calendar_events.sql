-- Course classes have a section audience; institutional_events remain campus-wide.
create table public.course_calendar_events (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.course_sections(id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  description text,
  event_date date not null,
  start_time time,
  end_time time,
  location text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_calendar_events_time_order check (
    start_time is null or end_time is null or end_time > start_time
  )
);

create index course_calendar_events_section_date_idx
  on public.course_calendar_events (section_id, event_date);
create index course_calendar_events_date_idx
  on public.course_calendar_events (event_date);

alter table public.course_calendar_events enable row level security;
revoke all on public.course_calendar_events from public, anon, authenticated;
grant select, insert, update, delete on public.course_calendar_events to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant all on public.course_calendar_events to service_role;
  end if;
end $$;

create policy course_calendar_events_read
  on public.course_calendar_events for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
    or exists (
      select 1 from public.course_sections cs
      join public.profiles p on p.id = cs.instructor_id
      where cs.id = section_id and cs.instructor_id = (select auth.uid())
        and p.role = 'instructor'
    )
    or (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.role = 'student'
      )
      and private.is_enrolled_in_section(section_id)
    )
  );

create policy course_calendar_events_insert
  on public.course_calendar_events for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.role = 'admin'
      )
      or exists (
        select 1 from public.course_sections cs
        join public.profiles p on p.id = cs.instructor_id
        where cs.id = section_id
          and cs.instructor_id = (select auth.uid())
          and p.role = 'instructor'
      )
    )
  );

create policy course_calendar_events_update
  on public.course_calendar_events for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
    or exists (
      select 1 from public.course_sections cs
      join public.profiles p on p.id = cs.instructor_id
      where cs.id = section_id and cs.instructor_id = (select auth.uid())
        and p.role = 'instructor'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
    or exists (
      select 1 from public.course_sections cs
      join public.profiles p on p.id = cs.instructor_id
      where cs.id = section_id and cs.instructor_id = (select auth.uid())
        and p.role = 'instructor'
    )
  );

create policy course_calendar_events_delete
  on public.course_calendar_events for delete to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
    or exists (
      select 1 from public.course_sections cs
      join public.profiles p on p.id = cs.instructor_id
      where cs.id = section_id and cs.instructor_id = (select auth.uid())
        and p.role = 'instructor'
    )
  );

create function private.keep_course_calendar_event_scope()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.section_id is distinct from old.section_id
    or new.created_by is distinct from old.created_by then
    raise exception 'A class event cannot change its section or creator';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function private.keep_course_calendar_event_scope() from public, anon, authenticated;

create trigger course_calendar_events_keep_scope
  before update on public.course_calendar_events
  for each row execute function private.keep_course_calendar_event_scope();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'course_calendar_events'
    ) then
    alter publication supabase_realtime add table public.course_calendar_events;
  end if;
end $$;
