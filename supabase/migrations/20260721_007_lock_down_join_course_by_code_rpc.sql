create or replace function public.join_course_by_code(p_class_code text)
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_section_id uuid;
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'Sign in before joining a course.';
  end if;

  select role into v_role
  from public.profiles
  where id = auth.uid();

  if v_role <> 'student' then
    raise exception 'Only students can join courses with a class code.';
  end if;

  select id into v_section_id
  from public.course_sections
  where upper(class_code) = upper(trim(p_class_code))
  limit 1;

  if v_section_id is null then
    raise exception 'Class code not found.';
  end if;

  insert into public.enrollments (section_id, student_id)
  values (v_section_id, auth.uid())
  on conflict (student_id, section_id) do nothing;

  return v_section_id;
end;
$$;

revoke all on function public.join_course_by_code(text) from public;
revoke all on function public.join_course_by_code(text) from anon;
revoke all on function public.join_course_by_code(text) from authenticated;
grant execute on function public.join_course_by_code(text) to authenticated;
