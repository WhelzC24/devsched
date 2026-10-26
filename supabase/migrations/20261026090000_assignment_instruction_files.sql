-- Private, course-owned instructor activity sheets; never student submissions.
alter table public.assignment_uploads
  add column purpose text not null default 'submission' check(purpose in('submission','instruction')),
  add column instruction_attached_at timestamptz,
  add constraint assignment_upload_purpose_scope check(
    (purpose='submission' and instruction_attached_at is null)
    or (purpose='instruction' and submission_id is null and (instruction_attached_at is null or task_id is not null))
  );
create table private.assignment_instruction_operations (
  actor_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid not null,
  task_id uuid not null references public.tasks(id) on delete cascade,
  request jsonb not null,
  result jsonb not null,
  primary key(actor_id,operation_id)
);
revoke all on private.assignment_instruction_operations from public,anon,authenticated;

alter policy assignment_uploads_read on public.assignment_uploads using (
  (purpose='submission' and (
    (student_id=auth.uid() and private.can_submit_assignment(task_id,auth.uid()))
    or (submission_id is not null and private.can_review_assignment(task_id,auth.uid()))))
  or (purpose='instruction' and (
    (instruction_attached_at is not null and (private.can_submit_assignment(task_id,auth.uid()) or private.can_review_assignment(task_id,auth.uid())))
    or (instruction_attached_at is null and student_id=auth.uid() and expires_at>clock_timestamp() and private.can_review_assignment(task_id,auth.uid()))))
);
alter policy assignment_files_insert on storage.objects with check (
  bucket_id='assignment-files' and exists(select 1 from public.assignment_uploads u
    where u.storage_path=storage.objects.name and u.purpose='submission' and u.student_id=auth.uid() and u.submission_id is null
    and u.expires_at>clock_timestamp() and private.can_submit_assignment(u.task_id,auth.uid()))
);
create policy assignment_instruction_files_insert on storage.objects for insert to authenticated with check (
  bucket_id='assignment-files' and exists(select 1 from public.assignment_uploads u
    join public.tasks t on t.id=u.task_id join public.course_sections c on c.id=t.section_id
    where u.storage_path=storage.objects.name and u.purpose='instruction' and u.student_id=auth.uid()
    and u.instruction_attached_at is null and u.cleanup_claimed_at is null and u.expires_at>clock_timestamp()
    and c.archived_at is null and private.can_review_assignment(u.task_id,auth.uid()))
);
alter policy assignment_files_read on storage.objects using (
  bucket_id='assignment-files' and exists(select 1 from public.assignment_uploads u where u.storage_path=storage.objects.name and (
    (u.purpose='submission' and ((u.student_id=auth.uid() and private.can_submit_assignment(u.task_id,auth.uid()))
      or (u.submission_id is not null and private.can_review_assignment(u.task_id,auth.uid()))))
    or (u.purpose='instruction' and (
      (u.instruction_attached_at is not null and (private.can_submit_assignment(u.task_id,auth.uid()) or private.can_review_assignment(u.task_id,auth.uid())))
      or (u.instruction_attached_at is null and u.student_id=auth.uid() and u.expires_at>clock_timestamp() and private.can_review_assignment(u.task_id,auth.uid()))))
  ))
);

create function public.begin_assignment_instruction_upload(p_task_id uuid,p_name text,p_content_type text,p_size bigint)
returns public.assignment_uploads language plpgsql security definer set search_path='' as $$
declare result public.assignment_uploads; new_id uuid:=gen_random_uuid(); extension text;
begin
  perform private.lock_course_work((select section_id from public.tasks where id=p_task_id));
  if not private.can_review_assignment(p_task_id,auth.uid()) then raise exception 'Assignment instructor permission is required.' using errcode='42501'; end if;
  if p_size is null or p_size<1 or p_size>10485760 then raise exception 'Invalid file size'; end if;
  if p_name is null or length(btrim(p_name))=0 or length(p_name)>255 or p_name ~ '[[:cntrl:]]' then raise exception 'Invalid file name'; end if;
  extension:=lower(regexp_replace(p_name,'^.*[.]',''));
  if not coalesce((extension='pdf' and p_content_type='application/pdf')
    or (extension='docx' and p_content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    or (extension='xlsx' and p_content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    or (extension='pptx' and p_content_type='application/vnd.openxmlformats-officedocument.presentationml.presentation')
    or (extension in('jpg','jpeg') and p_content_type='image/jpeg')
    or (extension='png' and p_content_type='image/png'),false) then raise exception 'Unsupported file type'; end if;
  insert into public.assignment_uploads(id,task_id,student_id,purpose,storage_path,original_name,content_type,size_bytes)
    values(new_id,p_task_id,auth.uid(),'instruction',auth.uid()::text||'/'||p_task_id::text||'/'||new_id::text,
      regexp_replace(p_name,'^.*[/\\]',''),p_content_type,p_size) returning * into result;
  return result;
end $$;

create function public.set_assignment_instruction_files(p_task_id uuid,p_expected_updated_at timestamptz,p_attachment_ids uuid[],p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare task public.tasks; upload public.assignment_uploads; previous private.assignment_instruction_operations; request jsonb; result jsonb;
begin
  perform private.lock_course_work((select section_id from public.tasks where id=p_task_id));
  if not private.can_review_assignment(p_task_id,auth.uid()) then raise exception 'Assignment instructor permission is required.' using errcode='42501'; end if;
  if p_operation_id is null or p_expected_updated_at is null or p_attachment_ids is null
    or cardinality(p_attachment_ids)>5 or cardinality(p_attachment_ids)<>(select count(distinct id) from unnest(p_attachment_ids) id) then
    raise exception 'Choose at most five distinct files and a valid assignment revision.' using errcode='22023';
  end if;
  request:=jsonb_build_array(p_task_id,p_expected_updated_at,p_attachment_ids);
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_operation_id::text,0));
  select * into previous from private.assignment_instruction_operations where actor_id=auth.uid() and operation_id=p_operation_id;
  if found then
    if previous.request<>request then raise exception 'Operation ID was used for a different request.' using errcode='22023'; end if;
    return previous.result;
  end if;
  select * into task from public.tasks where id=p_task_id for update;
  if task.updated_at is distinct from p_expected_updated_at then raise exception 'Assignment changed. Reload before saving files.' using errcode='40001'; end if;
  for upload in select * from public.assignment_uploads where id=any(p_attachment_ids) order by id for update loop
    if upload.purpose<>'instruction' or upload.task_id is distinct from p_task_id or upload.submission_id is not null
      or upload.cleanup_claimed_at is not null
      or (upload.instruction_attached_at is null and (upload.student_id is distinct from auth.uid() or upload.expires_at<=clock_timestamp()))
      or not exists(select 1 from storage.objects o where o.bucket_id='assignment-files' and o.name=upload.storage_path
        and (o.metadata->>'size')::bigint=upload.size_bytes and o.metadata->>'mimetype'=upload.content_type) then
      raise exception 'Instruction upload is missing, expired, owned by another uploader or unavailable.';
    end if;
  end loop;
  if cardinality(p_attachment_ids)<>(select count(*) from public.assignment_uploads where id=any(p_attachment_ids)) then raise exception 'Instruction upload is unavailable.'; end if;
  update public.assignment_uploads set instruction_attached_at=null,expires_at=least(expires_at,clock_timestamp())
    where task_id=p_task_id and purpose='instruction' and instruction_attached_at is not null and not(id=any(p_attachment_ids));
  update public.assignment_uploads set instruction_attached_at=coalesce(instruction_attached_at,clock_timestamp()) where id=any(p_attachment_ids);
  update public.tasks set updated_at=clock_timestamp(),instructions_edited_at=clock_timestamp() where id=p_task_id returning * into task;
  result:=jsonb_build_object('task_id',p_task_id,'updated_at',task.updated_at);
  insert into private.assignment_instruction_operations(actor_id,operation_id,task_id,request,result) values(auth.uid(),p_operation_id,p_task_id,request,result);
  return result;
end $$;
revoke all on function public.begin_assignment_instruction_upload(uuid,text,text,bigint),public.set_assignment_instruction_files(uuid,timestamptz,uuid[],uuid) from public,anon;
grant execute on function public.begin_assignment_instruction_upload(uuid,text,text,bigint),public.set_assignment_instruction_files(uuid,timestamptz,uuid[],uuid) to authenticated;

create or replace function private.expire_detached_assignment_file() returns trigger language plpgsql set search_path='' as $$
begin
  if new.task_id is null then new.instruction_attached_at:=null; end if;
  if new.task_id is null
    or (new.purpose='submission' and (new.student_id is null or (old.submission_id is not null and new.submission_id is null)))
    or (new.purpose='instruction' and new.instruction_attached_at is null and (new.student_id is null or old.instruction_attached_at is not null)) then
    new.expires_at:=least(new.expires_at,clock_timestamp());
  end if;
  return new;
end $$;
create or replace function public.expired_assignment_uploads()
returns setof public.assignment_uploads language sql volatile security definer set search_path='' as $$
  with candidates as (
    select id from public.assignment_uploads where submission_id is null and instruction_attached_at is null
      and expires_at<clock_timestamp()-interval '2 hours 5 minutes'
      and (cleanup_claimed_at is null or cleanup_claimed_at<clock_timestamp()-interval '5 minutes')
    order by expires_at limit 100 for update skip locked
  ) update public.assignment_uploads u set cleanup_claimed_at=clock_timestamp() from candidates c where u.id=c.id returning u.*
$$;
create or replace function public.finish_assignment_upload_cleanup(p_id uuid)
returns void language sql security definer set search_path='' as $$
  delete from public.assignment_uploads where id=p_id and submission_id is null and instruction_attached_at is null
    and expires_at<clock_timestamp()
    and not exists(select 1 from storage.objects o where o.bucket_id='assignment-files' and o.name=storage_path)
$$;
-- The submission endpoint must reject instruction-purpose rows even if uploader attribution changes.
do $$ declare definition text; begin
  select pg_get_functiondef('public.submit_course_assignment(uuid,timestamptz,text,uuid[],uuid)'::regprocedure) into definition;
  if position('upload.task_id<>p_task_id' in definition)=0 then raise exception 'Unexpected submission function; inspect before applying instruction files.'; end if;
  definition:=replace(definition,'if upload.task_id<>p_task_id', $to$if upload.purpose<>'submission' or upload.task_id<>p_task_id$to$);
  execute definition;
end $$;
