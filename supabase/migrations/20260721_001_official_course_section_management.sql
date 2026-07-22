alter table public.course_sections
  add column if not exists year_level text,
  add column if not exists section text;

create index if not exists course_sections_instructor_id_idx
  on public.course_sections (instructor_id);

create index if not exists enrollments_section_id_idx
  on public.enrollments (section_id);

create index if not exists enrollments_student_id_idx
  on public.enrollments (student_id);

drop policy if exists "Instructors can manage course sections" on public.course_sections;
drop policy if exists "Instructors manage sections" on public.course_sections;
drop policy if exists "Users read sections" on public.course_sections;
drop policy if exists admins_manage_course_sections on public.course_sections;

create policy admins_manage_course_sections
  on public.course_sections
  for all
  to authenticated
  using ((select role from public.profiles where id = (select auth.uid())) = 'admin')
  with check ((select role from public.profiles where id = (select auth.uid())) = 'admin');

drop policy if exists "Instructors can manage enrollments" on public.enrollments;
drop policy if exists admins_manage_enrollments on public.enrollments;

create policy admins_manage_enrollments
  on public.enrollments
  for all
  to authenticated
  using ((select role from public.profiles where id = (select auth.uid())) = 'admin')
  with check ((select role from public.profiles where id = (select auth.uid())) = 'admin');
