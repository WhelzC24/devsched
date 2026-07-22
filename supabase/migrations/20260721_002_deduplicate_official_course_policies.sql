drop policy if exists admins_manage_course_sections on public.course_sections;

create policy admins_insert_course_sections
  on public.course_sections
  for insert
  to authenticated
  with check ((select role from public.profiles where id = (select auth.uid())) = 'admin');

create policy admins_update_course_sections
  on public.course_sections
  for update
  to authenticated
  using ((select role from public.profiles where id = (select auth.uid())) = 'admin')
  with check ((select role from public.profiles where id = (select auth.uid())) = 'admin');

create policy admins_delete_course_sections
  on public.course_sections
  for delete
  to authenticated
  using ((select role from public.profiles where id = (select auth.uid())) = 'admin');

drop policy if exists admins_manage_enrollments on public.enrollments;
