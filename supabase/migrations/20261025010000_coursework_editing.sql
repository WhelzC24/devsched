-- Course instruction editing.
alter table public.tasks add column instructions_edited_at timestamptz;

create function public.update_course_assignment(
  p_id uuid, p_expected_updated_at timestamptz, p_title text,
  p_description text, p_due_date timestamptz, p_priority text
) returns public.tasks
language plpgsql security definer set search_path = '' as $$
declare
  target public.tasks;
begin
  select * into target from public.tasks where id = p_id for update;
  if not found or target.section_id is null or target.project_id is not null
    or not private.is_active_account(auth.uid())
    or not exists (
      select 1 from public.profiles p where p.id = auth.uid()
      and (p.role = 'admin' or (p.role = 'instructor' and exists (
        select 1 from public.course_sections cs
        where cs.id = target.section_id and cs.instructor_id = p.id
      )))
    ) then
    raise exception 'Permission denied for this assignment' using errcode = '42501';
  end if;
  if p_title is null or length(btrim(p_title)) = 0 then
    raise exception 'Assignment title is required' using errcode = '22023';
  end if;
  if p_priority is null or p_priority not in ('low','medium','high','critical') then
    raise exception 'Invalid assignment priority' using errcode = '22023';
  end if;
  if target.updated_at is distinct from p_expected_updated_at then
    raise exception 'Instructions changed. Reload before saving.' using errcode = '40001';
  end if;
  update public.tasks set title = btrim(p_title), description = nullif(btrim(p_description), ''),
    due_date = p_due_date, priority = p_priority,
    instructions_edited_at = clock_timestamp(), updated_at = clock_timestamp()
  where id = p_id returning * into target;
  return target;
end $$;
revoke all on function public.update_course_assignment(uuid,timestamptz,text,text,timestamptz,text) from public, anon;
grant execute on function public.update_course_assignment(uuid,timestamptz,text,text,timestamptz,text) to authenticated;
