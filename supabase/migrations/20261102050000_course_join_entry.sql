-- Lookup is service-only; the public Edge Function adds CORS/input validation
-- and derives the rate-limit key from the gateway connection, not request JSON.
create table private.course_lookup_limits (
  client_key text primary key,
  window_start timestamptz not null,
  hits integer not null
);
alter table private.course_lookup_limits enable row level security;
revoke all on private.course_lookup_limits from public,anon,authenticated;
create function public.resolve_course_join_code(p_class_code text,p_client_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare attempts integer; result jsonb;
begin
  if p_client_key is null or p_client_key !~ '^[a-f0-9]{64}$' then raise exception 'Invalid lookup request.';end if;
  insert into private.course_lookup_limits(client_key,window_start,hits) values(p_client_key,clock_timestamp(),1)
  on conflict(client_key) do update set
    hits=case when course_lookup_limits.window_start<clock_timestamp()-interval '1 minute' then 1 else course_lookup_limits.hits+1 end,
    window_start=case when course_lookup_limits.window_start<clock_timestamp()-interval '1 minute' then clock_timestamp() else course_lookup_limits.window_start end
  returning hits into attempts;
  if attempts>30 then raise exception 'Too many attempts. Wait a minute before trying again.' using errcode='P0429';end if;
  delete from private.course_lookup_limits where window_start<clock_timestamp()-interval '1 hour';
  select jsonb_build_object('courseId',c.id,'name',c.name,'instructorName',
    coalesce(nullif(private.decrypt_profile_value(p.full_name_encrypted),''),nullif(p.full_name,''),'Instructor')) into result
  from public.course_sections c join public.profiles p on p.id=c.instructor_id
  where upper(c.class_code)=upper(trim(p_class_code)) and c.archived_at is null;
  return result;
end$$;
revoke all on function public.resolve_course_join_code(text,text) from public,anon,authenticated;
grant execute on function public.resolve_course_join_code(text,text) to service_role;

-- Recover course context from an activation email on another device. This
-- exposes no coursework and grants no enrollment, including before setup.
create function public.get_course_join_context(p_course_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('courseId',c.id,'name',c.name,'code',c.class_code,'instructorName',
    coalesce(nullif(private.decrypt_profile_value(p.full_name_encrypted),''),nullif(p.full_name,''),'Instructor'))
  from public.course_sections c join public.profiles p on p.id=c.instructor_id
  join auth.users u on u.id=auth.uid() join public.profiles student on student.id=u.id
  where c.id=p_course_id and c.archived_at is null and student.role='student'
    and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
    and (exists(select 1 from public.course_roster r where r.section_id=c.id and r.email=lower(trim(u.email)))
      or exists(select 1 from public.enrollments e where e.section_id=c.id and e.student_id=u.id));
$$;
revoke all on function public.get_course_join_context(uuid) from public,anon,authenticated;
grant execute on function public.get_course_join_context(uuid) to authenticated;

create function public.join_approved_course(p_class_code text,p_expected_course_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare course_id uuid;
begin
  select id into course_id from public.course_sections where upper(class_code)=upper(trim(p_class_code)) for update;
  if course_id is null or course_id is distinct from p_expected_course_id then
    raise exception 'The course changed. Enter the class code again.';end if;
  return public.join_approved_course(p_class_code);
end$$;
revoke all on function public.join_approved_course(text,uuid) from public,anon,authenticated;
grant execute on function public.join_approved_course(text,uuid) to authenticated;

-- This remains off until a coordinated, separately authorized hosted cutover.
-- When on, it protects old RPCs and direct student writes as well as the new UI.
create table private.course_access_config(id boolean primary key default true check(id),strict_joining boolean not null default false);
insert into private.course_access_config(id) values(true);
alter table private.course_access_config enable row level security;
revoke all on private.course_access_config from public,anon,authenticated;
create function private.guard_course_roster_enrollment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is not null and (select strict_joining from private.course_access_config where id)
    and exists(select 1 from public.profiles where id=auth.uid() and role='student') then
    if new.student_id<>auth.uid() or not (public.check_course_join_eligibility(new.section_id)->>'eligible')::boolean then
      raise exception 'Your account is not approved on this course roster.' using errcode='42501';end if;
  end if;
  return new;
end$$;
revoke all on function private.guard_course_roster_enrollment() from public,anon,authenticated;
create trigger guard_course_roster_enrollment before insert or update of student_id,section_id on public.enrollments
  for each row execute function private.guard_course_roster_enrollment();
