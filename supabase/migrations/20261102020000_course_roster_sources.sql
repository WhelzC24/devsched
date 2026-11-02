create function public.list_roster_source_courses() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) order by c.name,c.id),'[]')
  from public.course_sections c join public.profiles p on p.id=auth.uid()
  where private.is_active_account(p.id) and c.archived_at is null
    and (p.role='admin' or (p.role='instructor' and c.instructor_id=p.id))
$$;
revoke all on function public.list_roster_source_courses() from public,anon,authenticated;
grant execute on function public.list_roster_source_courses() to authenticated;
