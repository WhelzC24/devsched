-- Additive eligibility, separate from enrollments. Legacy joining stays unchanged
-- until the separately authorized frontend/strict-join cutover.
create table public.course_roster (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.course_sections(id) on delete cascade,
  email text not null check(email=lower(trim(email)) and email ~ '^[^@[:space:]]+@bisu[.]edu[.]ph$'),
  full_name text not null default '' check(length(full_name)<=200),
  student_id text check(student_id is null or length(student_id)<=50),
  created_at timestamptz not null default now(),
  unique(section_id,email)
);
create table private.course_roster_imports (
  operation_id uuid not null,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  source_id uuid not null references public.course_sections(id) on delete cascade,
  destination_id uuid not null references public.course_sections(id) on delete cascade,
  selected_ids uuid[] not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key(actor_id,operation_id)
);
alter table public.course_roster enable row level security;
alter table private.course_roster_imports enable row level security;
revoke all on public.course_roster,private.course_roster_imports from public,anon,authenticated;
grant select on public.course_roster to authenticated;

create function private.can_manage_course_roster(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select private.is_active_account(auth.uid()) and exists(
    select 1 from public.course_sections c join public.profiles p on p.id=auth.uid()
    where c.id=p_id and (p.role='admin' or (p.role='instructor' and c.instructor_id=p.id)))
$$;
revoke all on function private.can_manage_course_roster(uuid) from public,anon;
grant execute on function private.can_manage_course_roster(uuid) to authenticated;
create policy course_roster_manager_read on public.course_roster for select to authenticated
  using(private.can_manage_course_roster(section_id));

-- Existing students retain their current enrollment; prepare reusable roster
-- entries only where an institutional identity exists. No account creation.
insert into public.course_roster(section_id,email,full_name)
select distinct e.section_id,lower(trim(u.email)),left(coalesce(u.raw_user_meta_data->>'full_name',''),200)
from public.enrollments e join auth.users u on u.id=e.student_id
where lower(trim(u.email)) ~ '^[^@[:space:]]+@bisu[.]edu[.]ph$'
on conflict(section_id,email) do nothing;

create function public.list_course_roster(p_course_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_course_manager(p_course_id);
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.full_name,r.email) from public.course_roster r where section_id=p_course_id),'[]');
end $$;

create function public.save_course_roster_entry(p_course_id uuid,p_email text,p_full_name text,p_student_id text default null)
returns public.course_roster language plpgsql security definer set search_path='' as $$
declare c public.course_sections; r public.course_roster;
begin
  c:=private.require_course_manager(p_course_id);
  if c.archived_at is not null then raise exception 'Archived courses cannot change their roster.'; end if;
  if p_email is null or lower(trim(p_email)) !~ '^[^@[:space:]]+@bisu[.]edu[.]ph$' then
    raise exception 'Enter a BISU email address.' using errcode='22023'; end if;
  if length(coalesce(p_full_name,''))>200 or length(coalesce(p_student_id,''))>50 then raise exception 'Roster details are too long.' using errcode='22023';end if;
  insert into public.course_roster(section_id,email,full_name,student_id)
  values(p_course_id,lower(trim(p_email)),trim(coalesce(p_full_name,'')),nullif(trim(p_student_id),''))
  on conflict(section_id,email) do update set full_name=excluded.full_name,student_id=excluded.student_id
  returning * into r;
  return r;
end $$;

create function public.remove_course_roster_entry(p_course_id uuid,p_entry_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare c public.course_sections;
begin
  c:=private.require_course_manager(p_course_id);
  if c.archived_at is not null then raise exception 'Archived courses cannot change their roster.';end if;
  delete from public.course_roster where section_id=p_course_id and id=p_entry_id;
end $$;

create function public.import_course_roster(p_source_course_id uuid,p_destination_course_id uuid,p_entry_ids uuid[],p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.course_sections; prior private.course_roster_imports; ids uuid[]; added integer; result jsonb; n integer;
begin
  if p_source_course_id=p_destination_course_id then raise exception 'Choose a different source course.';end if;
  if p_operation_id is null then raise exception 'Operation identity is required.';end if;
  -- Stable lock order serializes import/reassignment/archive without ABBA locks.
  for c in select * from public.course_sections where id in(p_source_course_id,p_destination_course_id) order by id for update loop
    perform private.require_course_manager(c.id);
    if c.archived_at is not null then raise exception 'Archived courses cannot import rosters.';end if;
  end loop;
  perform private.require_course_manager(p_source_course_id);
  perform private.require_course_manager(p_destination_course_id);
  select coalesce(array_agg(distinct v order by v),'{}') into ids from unnest(p_entry_ids) v;
  select * into prior from private.course_roster_imports where actor_id=auth.uid() and operation_id=p_operation_id;
  if found then
    if prior.source_id<>p_source_course_id or prior.destination_id<>p_destination_course_id or prior.selected_ids<>ids then
      raise exception 'Operation identity was used for a different import.';end if;
    return prior.result;
  end if;
  if cardinality(ids)=0 or cardinality(ids)>2000 then raise exception 'Choose a selection of 1 to 2000 students.';end if;
  -- Roster mutations take the same parent lock, freezing the preview selection.
  select count(*) into n from public.course_roster where section_id=p_source_course_id and id=any(ids);
  if n<>cardinality(ids) then raise exception 'Roster selection changed. Reload and select students again.';end if;
  insert into public.course_roster(section_id,email,full_name,student_id)
    select p_destination_course_id,email,full_name,student_id from public.course_roster where section_id=p_source_course_id and id=any(ids)
    on conflict(section_id,email) do nothing;
  get diagnostics added=row_count;
  result:=jsonb_build_object('added',added,'skipped',cardinality(ids)-added);
  insert into private.course_roster_imports(operation_id,actor_id,source_id,destination_id,selected_ids,result)
    values(p_operation_id,auth.uid(),p_source_course_id,p_destination_course_id,ids,result);
  return result;
end $$;

create function public.check_course_join_eligibility(p_course_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare approved boolean;
begin
  if not private.is_active_account(auth.uid()) then return jsonb_build_object('eligible',false,'reason','setup-required');end if;
  select exists(select 1 from public.course_sections c join public.profiles p on p.id=auth.uid()
    join auth.users u on u.id=p.id
    where c.id=p_course_id and c.archived_at is null and p.role='student'
      and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
      and (exists(select 1 from public.enrollments e where e.section_id=c.id and e.student_id=p.id)
        or exists(select 1 from public.course_roster r where r.section_id=c.id and r.email=lower(trim(u.email))))) into approved;
  return jsonb_build_object('eligible',approved,'reason',case when approved then 'approved' else 'not-listed' end);
end $$;

create function public.join_approved_course(p_class_code text) returns uuid
language plpgsql security definer set search_path='' as $$
declare c public.course_sections; eligible jsonb;
begin
  if not private.is_active_account(auth.uid()) then raise exception 'Complete account setup before joining.' using errcode='42501';end if;
  if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then
    raise exception 'A verified email is required.' using errcode='42501';end if;
  select * into c from public.course_sections where upper(class_code)=upper(trim(p_class_code)) for update;
  if c.id is null or c.archived_at is not null then raise exception 'Course is not available.';end if;
  eligible:=public.check_course_join_eligibility(c.id);
  if not (eligible->>'eligible')::boolean then raise exception 'Your account is not approved on this course roster. Contact the instructor.' using errcode='42501';end if;
  insert into public.enrollments(section_id,student_id) values(c.id,auth.uid()) on conflict(section_id,student_id) do nothing;
  return c.id;
end $$;

revoke all on function public.list_course_roster(uuid),public.save_course_roster_entry(uuid,text,text,text),
  public.remove_course_roster_entry(uuid,uuid),public.import_course_roster(uuid,uuid,uuid[],uuid),
  public.check_course_join_eligibility(uuid),public.join_approved_course(text) from public,anon,authenticated;
grant execute on function public.list_course_roster(uuid),public.save_course_roster_entry(uuid,text,text,text),
  public.remove_course_roster_entry(uuid,uuid),public.import_course_roster(uuid,uuid,uuid[],uuid),
  public.check_course_join_eligibility(uuid),public.join_approved_course(text) to authenticated;

do $$begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.course_roster;
  end if;
end$$;
