create table public.student_profile_academics (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  program text check (char_length(program) <= 120),
  section text check (char_length(section) <= 60)
);

alter table public.student_profile_academics enable row level security;

revoke all on public.student_profile_academics from public, anon, authenticated;
grant select, insert, update on public.student_profile_academics to authenticated;

create policy student_owns_profile_academics on public.student_profile_academics
  for all to authenticated
  using (
    student_id = (select auth.uid()) and exists (
      select 1 from public.profiles where id = (select auth.uid()) and role = 'student'
    )
  )
  with check (
    student_id = (select auth.uid()) and exists (
      select 1 from public.profiles where id = (select auth.uid()) and role = 'student'
    )
  );

create policy account_admission_active on public.student_profile_academics
  as restrictive for all to authenticated
  using (private.is_active_account((select auth.uid())))
  with check (private.is_active_account((select auth.uid())));

-- Carry forward a section only when all known enrollment sections agree.
insert into public.student_profile_academics (student_id, section)
select e.student_id, min(btrim(cs.section))
from public.enrollments e
join public.course_sections cs on cs.id = e.section_id
join public.profiles p on p.id = e.student_id and p.role = 'student'
where nullif(btrim(cs.section), '') is not null
group by e.student_id
having count(distinct btrim(cs.section)) = 1 and char_length(min(btrim(cs.section))) <= 60
on conflict (student_id) do nothing;

create function public.save_student_profile_academics(
  p_full_name text, p_department text, p_student_id text, p_year_level text,
  p_program text, p_section text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.profiles set full_name = p_full_name, department = p_department,
    student_id = p_student_id, year_level = p_year_level
  where id = (select auth.uid()) and role = 'student';

  if not found then
    raise exception 'Student profile is unavailable' using errcode = '42501';
  end if;

  insert into public.student_profile_academics (student_id, program, section)
  values ((select auth.uid()), nullif(btrim(p_program), ''), nullif(btrim(p_section), ''))
  on conflict (student_id) do update
    set program = excluded.program, section = excluded.section;
end;
$$;

revoke all on function public.save_student_profile_academics(text, text, text, text, text, text) from public, anon;
grant execute on function public.save_student_profile_academics(text, text, text, text, text, text) to authenticated;
