alter table public.course_sections
  add column if not exists created_by uuid references public.profiles(id) on delete set null,
  add column if not exists source text not null default 'admin';

alter table public.course_sections
  drop constraint if exists course_sections_source_check;

alter table public.course_sections
  add constraint course_sections_source_check check (source in ('admin', 'instructor'));

update public.course_sections
set source = 'admin'
where source is null;

create index if not exists course_sections_created_by_idx on public.course_sections(created_by);
create index if not exists course_sections_source_idx on public.course_sections(source);

grant select (id, name, code, instructor_id, created_at, year_level, section, created_by, source) on public.course_sections to authenticated;
grant insert, update, delete on public.course_sections to authenticated;

drop policy if exists instructors_insert_course_workspaces on public.course_sections;
create policy instructors_insert_course_workspaces
  on public.course_sections
  for insert
  to authenticated
  with check (
    instructor_id = (select auth.uid())
    and created_by = (select auth.uid())
    and source = 'instructor'
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'instructor'
    )
  );
