drop policy if exists admins_insert_course_sections on public.course_sections;
drop policy if exists instructors_insert_course_workspaces on public.course_sections;

create policy course_sections_insert_admin_or_instructor_workspace
  on public.course_sections
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
    or (
      instructor_id = (select auth.uid())
      and created_by = (select auth.uid())
      and source = 'instructor'
      and exists (
        select 1
        from public.profiles p
        where p.id = (select auth.uid())
          and p.role = 'instructor'
      )
    )
  );

drop index if exists public.course_sections_source_idx;
