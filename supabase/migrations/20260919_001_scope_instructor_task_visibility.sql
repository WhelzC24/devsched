-- Keep personal tasks private while allowing instructors to work with tasks
-- belonging to their own course sections and course-linked projects.
drop policy if exists "Users can view own tasks" on public.tasks;

create policy "Users can view own tasks"
  on public.tasks
  for select
  to authenticated
  using (
    created_by = (select auth.uid())
    or assigned_to = (select auth.uid())
    or (
      project_id is not null
      and (
        private.is_project_member(project_id)
        or private.can_manage_project(project_id)
      )
    )
    or (
      section_id is not null
      and (
        private.is_enrolled_in_section(section_id)
        or exists (
          select 1
          from public.course_sections cs
          where cs.id = tasks.section_id
            and cs.instructor_id = (select auth.uid())
        )
      )
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );
