-- Expose only successful authentication time for currently handled students.
-- Auth owns this value. Client auth observers and token refresh emit no writes.
create function public.get_student_last_signins(p_student_ids uuid[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  actor_role text;
  requested uuid[];
begin
  select role into actor_role from public.profiles where id=actor;
  if actor is null or not private.is_active_account(actor) or actor_role is null or actor_role not in ('instructor','admin') then
    raise exception 'Current course staff permission required.' using errcode='42501';
  end if;
  if p_student_ids is null or cardinality(p_student_ids)>100 or array_position(p_student_ids,null) is not null then
    raise exception 'Request up to 100 student identities.' using errcode='22023';
  end if;
  requested:=array(select distinct value from unnest(p_student_ids) value order by value);
  if exists (
    select 1 from unnest(requested) target where not exists (
      select 1 from public.enrollments e
      join public.course_sections c on c.id=e.section_id and c.archived_at is null
      join public.profiles s on s.id=e.student_id and s.role='student'
      where e.student_id=target and (c.instructor_id=actor or actor_role='admin')
    )
  ) then raise exception 'Current handled-course student permission required.' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('student_id',target,'last_sign_in_at',u.last_sign_in_at) order by target)
    from unnest(requested) target left join auth.users u on u.id=target),'[]'::jsonb);
end $$;
revoke all on function public.get_student_last_signins(uuid[]) from public,anon;
grant execute on function public.get_student_last_signins(uuid[]) to authenticated;
