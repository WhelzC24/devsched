create function private.can_stage_course_material(p_section text, p_path text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare course_id uuid;
begin
  -- Serialize the final Storage insert with archiving and permanent deletion.
  select cs.id into course_id from public.course_sections cs
  where cs.id::text = p_section and cs.archived_at is null
    and (cs.instructor_id = auth.uid() or exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
    ))
  for share;
  return course_id is not null and not exists (
    select 1 from private.course_material_file_cleanup q where q.storage_path = p_path
  );
end;
$$;
revoke all on function private.can_stage_course_material(text, text) from public, anon;
grant execute on function private.can_stage_course_material(text, text) to authenticated;

alter policy course_material_file_upload on storage.objects
with check (
  bucket_id = 'course-material-files'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}/[a-f0-9-]{36}/(pdf|docx|xlsx|pptx|jpg|jpeg|png)$'
  and private.can_stage_course_material((storage.foldername(name))[1], name)
);

create function public.queued_course_material_files()
returns table(storage_path text) language plpgsql security definer set search_path = ''
as $$
declare candidate text;
begin
  for candidate in
    select o.name from storage.objects o where o.bucket_id = 'course-material-files'
      and o.created_at < now() - interval '24 hours'
      and not exists (select 1 from public.course_materials m where m.file_path = o.name)
      and not exists (select 1 from private.course_material_file_cleanup q where q.storage_path = o.name)
    order by o.created_at, o.name limit 100 for update of o skip locked
  loop
    -- This second read follows the object lock shared with material publication.
    if not exists (select 1 from public.course_materials m where m.file_path = candidate) then
      insert into private.course_material_file_cleanup (storage_path) values (candidate) on conflict do nothing;
    end if;
  end loop;
  return query select q.storage_path from private.course_material_file_cleanup q
  order by q.queued_at, q.storage_path limit 100;
end;
$$;

create index course_materials_file_path_idx on public.course_materials(file_path) where file_path is not null;

create function public.finish_course_material_file_cleanup(p_path text)
returns void language sql security definer set search_path = ''
as $$
  delete from private.course_material_file_cleanup q where q.storage_path = p_path
    and not exists (
      select 1 from storage.objects o where o.bucket_id = 'course-material-files' and o.name = p_path
    );
$$;

revoke all on function public.queued_course_material_files(), public.finish_course_material_file_cleanup(text) from public, anon, authenticated;
grant execute on function public.queued_course_material_files(), public.finish_course_material_file_cleanup(text) to service_role;

create or replace function public.manage_course(p_id uuid,p_revision bigint,p_operation_id uuid,p_action text,p_details jsonb default '{}')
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
    if exists(select 1 from public.course_materials where section_id=p_id and file_path is not null
      and (file_name is null or file_path !~ ('^' || p_id || '/' || created_by || '/' || id || '/(pdf|docx|xlsx|pptx|jpg|jpeg|png)$'))) then
      raise exception 'Private material ownership must be resolved before deleting this course. Shared Resources originals are preserved.';
    end if;
    -- Queue only objects in the dedicated private bucket, including unfinished uploads.
    insert into private.course_material_file_cleanup (storage_path)
      select o.name from storage.objects o where o.bucket_id='course-material-files'
        and o.name like p_id::text || '/%'
      on conflict do nothing;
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
