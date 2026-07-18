-- Keep the Course Workspace RLS helper out of the exposed public RPC schema.

create schema if not exists private;

create or replace function private.is_enrolled_in_section(section_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.enrollments e
    where e.section_id = section_uuid
      and e.student_id = auth.uid()
  );
$$;

drop policy if exists "students_view_enrolled_section_tasks" on public.tasks;
create policy "students_view_enrolled_section_tasks"
on public.tasks for select to authenticated
using (
  section_id is not null and private.is_enrolled_in_section(section_id)
);

drop policy if exists "students_view_classmate_enrollments" on public.enrollments;
create policy "students_view_classmate_enrollments"
on public.enrollments for select to authenticated
using (
  private.is_enrolled_in_section(section_id)
);

drop policy if exists "course_posts_workspace_select" on public.course_posts;
create policy "course_posts_workspace_select"
on public.course_posts for select to authenticated
using (
  exists (
    select 1 from public.course_sections cs
    where cs.id = course_posts.section_id
      and cs.instructor_id = auth.uid()
  )
  or private.is_enrolled_in_section(section_id)
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  )
);

drop policy if exists "course_materials_workspace_select" on public.course_materials;
create policy "course_materials_workspace_select"
on public.course_materials for select to authenticated
using (
  exists (
    select 1 from public.course_sections cs
    where cs.id = course_materials.section_id
      and cs.instructor_id = auth.uid()
  )
  or private.is_enrolled_in_section(section_id)
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  )
);

drop policy if exists "assignment_submissions_students_upsert" on public.assignment_submissions;
create policy "assignment_submissions_students_upsert"
on public.assignment_submissions for insert to authenticated
with check (
  student_id = auth.uid()
  and exists (
    select 1
    from public.tasks t
    where t.id = task_id
      and private.is_enrolled_in_section(t.section_id)
  )
);

drop function if exists public.is_enrolled_in_section(uuid);
