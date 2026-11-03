-- Group previews include active enrolled students outside active group projects.
create table private.automatic_group_operations (
  actor_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid not null,
  course_id uuid not null references public.course_sections(id) on delete cascade,
  request jsonb not null,
  project_ids uuid[] not null,
  primary key(actor_id, operation_id)
);
revoke all on private.automatic_group_operations from public, anon, authenticated;

create function private.automatic_grouping_students(p_course_id uuid)
returns uuid[] language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(e.student_id order by e.student_id), '{}'::uuid[])
  from public.enrollments e join public.profiles s on s.id=e.student_id and s.role='student'
  where e.section_id=p_course_id and private.is_active_account(s.id)
    and not exists (
      select 1 from public.project_members m join public.projects p on p.id=m.project_id
      where m.user_id=s.id and p.section_id=p_course_id and p.project_type='group'
        and p.archived_at is null and p.status is distinct from 'inactive'
    )
$$;
revoke all on function private.automatic_grouping_students(uuid) from public, anon, authenticated;

create function public.get_automatic_grouping_context(p_course_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  c public.course_sections;
  eligible uuid[];
begin
  if auth.uid() is null or not private.is_active_account(auth.uid()) then
    raise exception 'Active course permission required.' using errcode='42501';
  end if;
  c:=private.require_course_manager(p_course_id);
  if c.archived_at is not null then raise exception 'Archived courses cannot create groups.' using errcode='42501'; end if;
  eligible:=private.automatic_grouping_students(c.id);
  if cardinality(eligible)>1000 then raise exception 'Automatic grouping supports up to 1,000 eligible students.' using errcode='22023'; end if;
  return jsonb_build_object(
    'snapshot', md5(c.management_revision::text || ':' || eligible::text),
    'students', coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(
      nullif(private.decrypt_profile_value(p.full_name_encrypted),''),nullif(p.full_name,''),'Student')) order by p.id)
      from public.profiles p where p.id=any(eligible)), '[]'::jsonb)
  );
end $$;
revoke all on function public.get_automatic_grouping_context(uuid) from public, anon;
grant execute on function public.get_automatic_grouping_context(uuid) to authenticated;

create function public.create_automatic_course_groups(
  p_course_id uuid, p_operation_id uuid, p_snapshot text, p_groups jsonb, p_due_date date default null
)
returns uuid[] language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  c public.course_sections;
  saved private.automatic_group_operations;
  request jsonb:=jsonb_build_object('snapshot',p_snapshot,'groups',p_groups,'dueDate',p_due_date);
  context jsonb;
  eligible uuid[];
  seen uuid[]:='{}';
  members uuid[];
  leader uuid;
  item jsonb;
  ids uuid[]:='{}';
begin
  if actor is null or not private.is_active_account(actor) then
    raise exception 'Active course permission required.' using errcode='42501';
  end if;
  -- Serializes group batches with course edits, roster changes and other batches.
  c:=private.require_course_manager(p_course_id);
  if c.archived_at is not null then raise exception 'Archived courses cannot create groups.' using errcode='42501'; end if;
  if p_operation_id is null or p_snapshot is null or jsonb_typeof(p_groups) is distinct from 'array'
    or jsonb_array_length(p_groups) not between 1 and 100 then
    raise exception 'Provide a valid preview of 1 to 100 groups.' using errcode='22023';
  end if;
  select * into saved from private.automatic_group_operations where actor_id=actor and operation_id=p_operation_id;
  if found then
    if saved.course_id<>c.id or saved.request<>request then
      raise exception 'Grouping operation was used for a different request.' using errcode='22023';
    end if;
    return saved.project_ids;
  end if;
  context:=public.get_automatic_grouping_context(c.id);
  if context->>'snapshot' is distinct from p_snapshot then
    raise exception 'Eligible students or course details changed. Load a new preview.' using errcode='PT409';
  end if;
  eligible:=private.automatic_grouping_students(c.id);
  for item in select value from jsonb_array_elements(p_groups) loop
    if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'memberIds') is distinct from 'array'
      or nullif(btrim(item->>'name'),'') is null or length(item->>'name')>200 then
      raise exception 'Each group needs a name of up to 200 characters and student members.' using errcode='22023';
    end if;
    members:=array(select jsonb_array_elements_text(item->'memberIds')::uuid);
    leader:=nullif(item->>'leaderId','')::uuid;
    if cardinality(members)=0 or not members<@eligible then
      raise exception 'Only currently eligible enrolled students may be grouped.' using errcode='22023';
    end if;
    if leader is null or not leader=any(members) then
      raise exception 'Each group leader must be a selected student member.' using errcode='22023';
    end if;
    if members && seen or cardinality(members)<>(select count(distinct value) from unnest(members) value) then
      raise exception 'Assign each selected student only once.' using errcode='22023';
    end if;
    seen:=seen||members;
    ids:=array_append(ids, public.create_course_project(c.id,btrim(item->>'name'),'group',p_due_date,members,leader));
  end loop;
  insert into private.automatic_group_operations(actor_id,operation_id,course_id,request,project_ids)
    values(actor,p_operation_id,c.id,request,ids);
  return ids;
end $$;
revoke all on function public.create_automatic_course_groups(uuid,uuid,text,jsonb,date) from public, anon;
grant execute on function public.create_automatic_course_groups(uuid,uuid,text,jsonb,date) to authenticated;
