drop policy if exists "Users can create tasks" on public.tasks;

create policy "Users can create tasks"
  on public.tasks
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      section_id is null
      or exists (
        select 1
        from public.course_sections cs
        where cs.id = tasks.section_id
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
