alter table public.projects
  add column if not exists section_id uuid references public.course_sections(id) on delete set null;

create index if not exists projects_section_id_idx on public.projects(section_id);

drop policy if exists "Users can create projects" on public.projects;

create policy "Users can create course-scoped projects"
on public.projects
for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and (
    section_id is null
    or private.is_enrolled_in_section(section_id)
    or exists (
      select 1
      from public.course_sections cs
      where cs.id = projects.section_id
        and cs.instructor_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
);
