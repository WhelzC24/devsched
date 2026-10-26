-- Assigned-course lifecycle. Private permits cannot be forged with client GUCs.
alter table public.course_sections
  add column archived_at timestamptz,
  add column archived_by uuid references public.profiles(id) on delete set null,
  add column management_revision bigint not null default 0;
grant select(archived_at,archived_by,management_revision) on public.course_sections to authenticated;
create index course_sections_archived_idx on public.course_sections(archived_at);
alter table public.audit_logs drop constraint if exists audit_logs_event_type_check;
alter table public.audit_logs add constraint audit_logs_event_type_check check(event_type in (
  'login','logout','failed_login','suspicious_login','instructor_request_approved','instructor_request_rejected','instructor_account_type_resolved',
  'course_edit','course_archive','course_restore','course_delete'
));

create table private.course_management_operations (
  actor_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid not null,
  course_id uuid not null,
  request jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key(actor_id,operation_id)
);
create table private.course_management_permits (
  transaction_id bigint not null, course_id uuid not null,
  primary key(transaction_id,course_id)
);
revoke all on private.course_management_operations,private.course_management_permits from public,anon,authenticated;

create function private.course_management_permitted(p_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.course_management_permits where transaction_id=txid_current() and course_id=p_id)
$$;
create function private.lock_course_work(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare archived timestamptz;
begin
  if p_id is null then return; end if;
  select archived_at into archived from public.course_sections where id=p_id for share;
  if archived is not null and not private.course_management_permitted(p_id) then
    raise exception 'Course is archived and read-only. Restore it before making changes.' using errcode='55000';
  end if;
end $$;
revoke all on function private.course_management_permitted(uuid),private.lock_course_work(uuid) from public,anon,authenticated;

create function private.guard_course_lifecycle() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then
    if tg_op='DELETE' then return old; end if;
    return new;
  end if;
  if private.course_management_permitted(case when tg_op='INSERT' then new.id else old.id end) then
    if tg_op='DELETE' then return old; end if;
    return new;
  end if;
  if tg_op='INSERT' then
    if new.archived_at is not null or new.archived_by is not null or new.management_revision<>0 then
      raise exception 'Use course lifecycle management.' using errcode='42501';
    end if;
    return new;
  end if;
  if tg_op='DELETE' then raise exception 'Archive the course and use course lifecycle management to delete it.' using errcode='42501'; end if;
  if pg_trigger_depth()>1 and old.archived_by is not null and new.archived_by is null
    and not exists(select 1 from public.profiles where id=old.archived_by)
    and (to_jsonb(new)-'archived_by')=(to_jsonb(old)-'archived_by') then return new; end if;
  if row(new.name,new.year_level,new.section,new.archived_at,new.management_revision)
    is distinct from row(old.name,old.year_level,old.section,old.archived_at,old.management_revision)
    or new.archived_by is distinct from old.archived_by then
    raise exception 'Use course lifecycle management.' using errcode='42501';
  end if;
  if pg_trigger_depth()>1 and new.created_by is null and old.created_by is not null
    and not exists(select 1 from public.profiles where id=old.created_by)
    and (to_jsonb(new)-array['created_by','archived_by'])=(to_jsonb(old)-array['created_by','archived_by']) then return new; end if;
  if row(new.id,new.code,new.class_code,new.created_by,new.source) is distinct from row(old.id,old.code,old.class_code,old.created_by,old.source) then
    raise exception 'Course identity and codes cannot be changed.' using errcode='42501';
  end if;
  -- Existing admin reassignment remains supported, invalidating stale drafts.
  if new.instructor_id is distinct from old.instructor_id then
    if not private.is_active_account(auth.uid()) or not exists(select 1 from public.profiles where id=auth.uid() and role='admin') then
      raise exception 'Administrator assignment permission is required.' using errcode='42501';
    end if;
    new.management_revision:=old.management_revision+1;
  end if;
  return new;
end $$;
create trigger a0_course_lifecycle before insert or update or delete on public.course_sections
  for each row execute function private.guard_course_lifecycle();

create function private.guard_archived_course_work() returns trigger
language plpgsql security definer set search_path='' as $$
declare value jsonb; target uuid; targets uuid[]:='{}'; project uuid; task uuid; room uuid;
begin
  -- Trusted maintenance and FK cascades may detach immutable upload metadata.
  if auth.uid() is null then
    if tg_op='DELETE' then return old; end if;
    return new;
  end if;
  if tg_table_name='assignment_uploads' and tg_op='UPDATE' then
    if new.task_id is null or new.student_id is null then return new; end if;
  end if;
  if tg_table_name='tasks' and tg_op='UPDATE' then
    if private.is_task_assignee_cleanup(old::public.tasks,new::public.tasks) then return new; end if;
  end if;
  if tg_op='DELETE' and pg_trigger_depth()>1 and to_jsonb(old)->>'created_by' is not null then
    if not exists(select 1 from public.profiles where id=(to_jsonb(old)->>'created_by')::uuid) then return old; end if;
  end if;
  for value in select item from unnest(array[
    case when tg_op<>'INSERT' then to_jsonb(old) end,
    case when tg_op<>'DELETE' then to_jsonb(new) end]) item where item is not null loop
    target:=null; project:=null; task:=null; room:=null;
    if tg_table_name in ('projects','tasks','course_posts','course_materials','course_calendar_events','enrollments') then
      target:=(value->>'section_id')::uuid;
    end if;
    if tg_table_name in ('tasks','project_members','project_comments','project_announcements','project_activity','project_leader_transfer_requests','project_submission_events') then
      project:=(value->>'project_id')::uuid;
    elsif tg_table_name in ('assignment_submissions','assignment_uploads') then task:=(value->>'task_id')::uuid;
    elsif tg_table_name='chat_rooms' then target:=(value->>'course_id')::uuid; project:=(value->>'project_id')::uuid;
    elsif tg_table_name='chat_messages' then room:=(value->>'room_id')::uuid;
    end if;
    if room is not null then
      select course_id,project_id into target,project from public.chat_rooms where id=room;
      -- Moderators may tombstone unsafe messages without reopening academics.
      if tg_op='UPDATE' and old.deleted_at is null and new.deleted_at is not null
        and new.body='' and private.can_access_chat(room,true) then return new; end if;
    end if;
    if task is not null then select section_id,project_id into target,project from public.tasks where id=task; end if;
    if project is not null then select section_id into target from public.projects where id=project; end if;
    if target is not null then targets:=array_append(targets,target); end if;
  end loop;
  for target in select distinct item from unnest(targets) item order by item loop
    perform private.lock_course_work(target);
  end loop;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function private.guard_course_lifecycle(),private.guard_archived_course_work() from public,anon,authenticated;
do $$ declare tab text; begin
  foreach tab in array array['projects','tasks','enrollments','course_posts','course_materials','course_calendar_events',
    'project_members','project_comments','project_announcements','project_activity','project_leader_transfer_requests','project_submission_events',
    'assignment_submissions','assignment_uploads','chat_messages'] loop
    if to_regclass('public.'||tab) is not null then
      execute format('create trigger a0_archived_course_guard before insert or update or delete on public.%I for each row execute function private.guard_archived_course_work()',tab);
    end if;
  end loop;
end $$;

create function private.require_course_manager(p_id uuid)
returns public.course_sections language plpgsql security definer set search_path='' as $$
declare c public.course_sections;
begin
  select * into c from public.course_sections where id=p_id for update;
  if c.id is null or not private.is_active_account(auth.uid()) or not exists(
    select 1 from public.profiles a where a.id=auth.uid() and
    (a.role='admin' or (a.role='instructor' and c.instructor_id=a.id))) then
    raise exception 'Current course management permission is required.' using errcode='42501';
  end if;
  return c;
end $$;
revoke all on function private.require_course_manager(uuid) from public,anon,authenticated;

create function public.course_deletion_preview(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.course_sections;
begin
  c:=private.require_course_manager(p_id);
  return jsonb_build_object('name',c.name,'revision',c.management_revision,'counts',jsonb_build_object(
    'enrollments',(select count(*) from public.enrollments where section_id=p_id),
    'assignments',(select count(*) from public.tasks where section_id=p_id and project_id is null),
    'project_tasks',(select count(*) from public.tasks where project_id in(select id from public.projects where section_id=p_id)),
    'projects',(select count(*) from public.projects where section_id=p_id),
    'submissions',(select count(*) from public.assignment_submissions where task_id in(select id from public.tasks where section_id=p_id)),
    'review_history',(select count(*) from public.assignment_review_history where submission_id in(select s.id from public.assignment_submissions s join public.tasks t on t.id=s.task_id where t.section_id=p_id)),
    'posts',(select count(*) from public.course_posts where section_id=p_id),
    'materials',(select count(*) from public.course_materials where section_id=p_id),
    'events',(select count(*) from public.course_calendar_events where section_id=p_id),
    'project_comments',(select count(*) from public.project_comments where project_id in(select id from public.projects where section_id=p_id)),
    'project_announcements',(select count(*) from public.project_announcements where project_id in(select id from public.projects where section_id=p_id)),
    'messages',(select count(*) from public.chat_messages where room_id in(select id from public.chat_rooms where course_id=p_id or project_id in(select id from public.projects where section_id=p_id))),
    'chat_reports',(select count(*) from public.chat_reports where room_id in(select id from public.chat_rooms where course_id=p_id or project_id in(select id from public.projects where section_id=p_id))),
    'private_files',(select count(*) from public.assignment_uploads where task_id in(select id from public.tasks where section_id=p_id or project_id in(select id from public.projects where section_id=p_id)))
  ));
end $$;

create function public.manage_course(p_id uuid,p_revision bigint,p_operation_id uuid,p_action text,p_details jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.course_sections; previous private.course_management_operations; result jsonb; request jsonb;
begin
  if not private.is_active_account(auth.uid()) or not exists(select 1 from public.profiles where id=auth.uid() and role in('instructor','admin')) then
    raise exception 'Active course management permission is required.' using errcode='42501';
  end if;
  if p_id is null or p_operation_id is null or p_revision is null or p_action is null or p_action not in('edit','archive','restore','delete') or p_details is null then
    raise exception 'Invalid course management request.' using errcode='22023';
  end if;
  request:=jsonb_build_array(p_id,p_revision,p_action,p_details);
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_operation_id::text,0));
  select * into previous from private.course_management_operations where actor_id=auth.uid() and operation_id=p_operation_id;
  if found then
    if previous.request<>request then raise exception 'Operation ID was used for a different request.' using errcode='22023'; end if;
    if exists(select 1 from public.course_sections where id=p_id) then perform private.require_course_manager(p_id); end if;
    return previous.result;
  end if;
  c:=private.require_course_manager(p_id);
  if c.management_revision<>p_revision then raise exception 'Course changed. Refresh before trying again.' using errcode='40001'; end if;
  insert into private.course_management_permits values(txid_current(),p_id);
  if p_action='edit' then
    -- Archive locks academic work; staff may still correct course metadata.
    if jsonb_typeof(p_details->'name') is distinct from 'string' or length(btrim(p_details->>'name')) not between 1 and 200
      or length(coalesce(p_details->>'year_level',''))>80 or length(coalesce(p_details->>'section',''))>80 then
      raise exception 'Enter a course name (1-200 characters), year and section (up to 80 characters).';
    end if;
    update public.course_sections set name=btrim(p_details->>'name'),year_level=nullif(btrim(p_details->>'year_level'),''),
      section=nullif(btrim(p_details->>'section'),''),management_revision=management_revision+1 where id=p_id returning * into c;
  elsif p_action in('archive','restore') then
    if (p_action='archive')=(c.archived_at is not null) then raise exception 'Course archive state changed. Refresh before trying again.' using errcode='40001'; end if;
    update public.course_sections set archived_at=case when p_action='archive' then clock_timestamp() end,
      archived_by=case when p_action='archive' then auth.uid() end,management_revision=management_revision+1 where id=p_id returning * into c;
  else
    if c.archived_at is null then raise exception 'Archive the course before permanently deleting it.'; end if;
    if (p_details->>'name') is distinct from c.name then raise exception 'Type the exact current course name to confirm deletion.'; end if;
    if exists(select 1 from public.course_materials where section_id=p_id and file_path is not null) then
      raise exception 'Private material ownership must be resolved before deleting this course. Shared Resources originals are preserved.';
    end if;
    -- Upload rows detach with their object paths and delayed expiry intact.
    delete from public.projects where section_id=p_id;
    delete from public.course_sections where id=p_id;
  end if;
  result:=case when p_action='delete' then jsonb_build_object('id',p_id,'deleted',true,'file_cleanup_queued',true)
    else jsonb_build_object('course',to_jsonb(c)-'class_code') end;
  insert into private.course_management_operations(actor_id,operation_id,course_id,request,result) values(auth.uid(),p_operation_id,p_id,request,result);
  insert into public.audit_logs(user_id,event_type,metadata) values(auth.uid(),'course_'||p_action,jsonb_build_object('course_id',p_id,'revision',p_revision));
  delete from private.course_management_permits where transaction_id=txid_current() and course_id=p_id;
  return result;
end $$;
revoke all on function public.manage_course(uuid,bigint,uuid,text,jsonb),public.course_deletion_preview(uuid) from public,anon;
grant execute on function public.manage_course(uuid,bigint,uuid,text,jsonb),public.course_deletion_preview(uuid) to authenticated;

-- Lock the parent before existing RPCs acquire task/project/room locks.
do $$ declare item record; definition text; expression text; begin
  for item in select p.oid,n.nspname,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in('public','private') and p.proname in(
      'update_course_assignment','submit_course_assignment','review_course_submission','set_assignment_max_points',
      'begin_assignment_upload','set_project_submission','create_course_projects_once',
      'admission_legacy_update_course_project_roster','admission_legacy_respond_to_leader_transfer_request',
      'require_chat_room') loop
    expression:=case item.proname
      when 'create_course_projects_once' then 'p_section_id'
      when 'set_project_submission' then '(select section_id from public.projects where id=p_project_id)'
      when 'admission_legacy_update_course_project_roster' then '(select section_id from public.projects where id=p_project_id)'
      when 'admission_legacy_respond_to_leader_transfer_request' then '(select p.section_id from public.projects p join public.project_leader_transfer_requests r on r.project_id=p.id where r.id=p_request_id)'
      when 'review_course_submission' then '(select t.section_id from public.tasks t join public.assignment_submissions s on s.task_id=t.id where s.id=p_id)'
      when 'submit_course_assignment' then '(select section_id from public.tasks where id=p_task_id)'
      when 'begin_assignment_upload' then '(select section_id from public.tasks where id=p_task_id)'
      when 'require_chat_room' then '(select coalesce(cr.course_id,cp.section_id) from public.chat_rooms cr left join public.projects cp on cp.id=cr.project_id where cr.id=p_room)'
      else '(select section_id from public.tasks where id=p_id)' end;
    definition:=pg_get_functiondef(item.oid);
    if definition like '%perform private.lock_course_work(%' then
      if item.proname='require_chat_room' then
        definition:=replace(definition,'if p_writing then perform private.lock_course_work(', 'if p_writing and not p_moderate then perform private.lock_course_work(');
        definition:=replace(definition,'if p_writing and r.project_id','if p_writing and not p_moderate and r.project_id');
        execute definition;
      end if;
      continue;
    end if;
    if item.proname='require_chat_room' then
      -- Read and moderation helpers must continue to work for archived rooms.
      definition:=regexp_replace(definition,'\mbegin\M','begin if p_writing and not p_moderate then perform private.lock_course_work('||expression||'); end if;','i');
      definition:=replace(definition,'if p_writing and r.project_id','if p_writing and not p_moderate and r.project_id');
    else
      definition:=regexp_replace(definition,'\mbegin\M','begin perform private.lock_course_work('||expression||');','i');
    end if;
    execute definition;
  end loop;
  -- Room state drives the composer, while archived history remains readable.
  select pg_get_functiondef('public.get_chat_room_state(uuid)'::regprocedure) into definition;
  if definition like '%writable:=r.project_id is null%' then
    definition:=replace(definition,$from$writable:=r.project_id is null or not exists$from$, $to$writable:=not exists(select 1 from public.course_sections c left join public.projects p on p.section_id=c.id where c.archived_at is not null and (c.id=r.course_id or p.id=r.project_id)) and (r.project_id is null or not exists$to$);
    definition:=replace(definition,$from$p.status='inactive'));$from$, $to$p.status='inactive')));$to$);
    execute definition;
  end if;
  select pg_get_functiondef('public.mutate_chat_message(uuid,text,uuid,text,uuid,bigint,uuid)'::regprocedure) into definition;
  definition:=replace(definition,'private.require_chat_room(p_room_id,true)', $to$private.require_chat_room(p_room_id,true,p_action='delete' and private.can_access_chat(p_room_id,true))$to$);
  execute definition;
end $$;
