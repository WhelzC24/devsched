-- Stable creation identities prevent duplicate course projects after a lost response.
create table private.course_project_creations (
  account_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid not null,
  section_id uuid not null references public.course_sections(id) on delete cascade,
  request jsonb not null,
  project_ids uuid[],
  created_at timestamptz not null default now(),
  primary key(account_id,operation_id)
);
revoke all on private.course_project_creations from public,anon,authenticated;

create function public.create_course_projects_once(p_operation_id uuid, p_section_id uuid, p_request jsonb)
returns uuid[] language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  owner_id uuid;
  saved private.course_project_creations%rowtype;
  result uuid[];
begin
  if actor is null or not private.is_active_account(actor) then
    raise exception 'An active account is required.' using errcode='42501';
  end if;
  -- Serialize authorization with instructor reassignment and course deletion.
  select instructor_id into owner_id from public.course_sections where id=p_section_id for update;
  if not found or (owner_id is distinct from actor and not exists(select 1 from public.profiles where id=actor and role='admin')) then
    raise exception 'Only the course instructor or administrator may create projects.' using errcode='42501';
  end if;
  if p_operation_id is null or jsonb_typeof(p_request) is distinct from 'object'
    or coalesce(p_request->>'kind','') not in ('group','individual') then
    raise exception 'Invalid creation request.' using errcode='22023';
  end if;
  insert into private.course_project_creations(account_id,operation_id,section_id,request)
    values(actor,p_operation_id,p_section_id,p_request) on conflict do nothing;
  select * into saved from private.course_project_creations
    where account_id=actor and operation_id=p_operation_id for update;
  if saved.section_id<>p_section_id or saved.request<>p_request then
    raise exception 'Creation operation was already used for a different request.' using errcode='22023';
  end if;
  if saved.project_ids is not null then return saved.project_ids; end if;
  if p_request->>'kind'='group' then
    result := array[public.create_course_project(p_section_id,p_request->>'name',p_request->>'projectType',nullif(p_request->>'dueDate','')::date,array(select jsonb_array_elements_text(p_request->'memberIds')::uuid),nullif(p_request->>'leaderId','')::uuid)];
  else
    result := public.create_individual_course_projects(p_section_id,array(select jsonb_array_elements_text(p_request->'names')),nullif(p_request->>'dueDate','')::date,array(select jsonb_array_elements_text(p_request->'studentIds')::uuid));
  end if;
  update private.course_project_creations set project_ids=result where account_id=actor and operation_id=p_operation_id;
  return result;
end;
$$;
revoke all on function public.create_course_projects_once(uuid,uuid,jsonb) from public,anon;
grant execute on function public.create_course_projects_once(uuid,uuid,jsonb) to authenticated;
