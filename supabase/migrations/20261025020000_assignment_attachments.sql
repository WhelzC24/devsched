-- Private assignment attachment lifecycle.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('assignment-files','assignment-files',false,10485760,array[
  'application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation','image/jpeg','image/png'
]);

create table public.assignment_uploads (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  student_id uuid not null references public.profiles(id),
  submission_id uuid references public.assignment_submissions(id) on delete set null,
  storage_path text not null unique,
  original_name text not null,
  content_type text not null,
  size_bytes bigint not null check(size_bytes between 1 and 10485760),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default clock_timestamp() + interval '24 hours'
  ,cleanup_claimed_at timestamptz
);
create index assignment_uploads_submission_idx on public.assignment_uploads(submission_id);
create index assignment_uploads_expiry_idx on public.assignment_uploads(expires_at) where submission_id is null;
alter table public.assignment_uploads enable row level security;
revoke all on public.assignment_uploads from public,anon,authenticated;
grant select on public.assignment_uploads to authenticated;
grant all on public.assignment_uploads to service_role;

create function private.can_submit_assignment(p_task uuid, p_student uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select private.is_active_account(p_student) and exists (
    select 1 from public.tasks t join public.enrollments e on e.section_id=t.section_id
    join public.profiles p on p.id=e.student_id
    where t.id=p_task and t.project_id is null and e.student_id=p_student and p.role='student'
  )
$$;
create function private.can_review_assignment(p_task uuid, p_actor uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select private.is_active_account(p_actor) and exists (
    select 1 from public.tasks t join public.course_sections cs on cs.id=t.section_id
    join public.profiles p on p.id=p_actor
    where t.id=p_task and t.project_id is null
      and (p.role='admin' or (p.role='instructor' and cs.instructor_id=p_actor))
  )
$$;
revoke all on function private.can_submit_assignment(uuid,uuid), private.can_review_assignment(uuid,uuid) from public,anon;
grant execute on function private.can_submit_assignment(uuid,uuid), private.can_review_assignment(uuid,uuid) to authenticated,service_role;

create policy assignment_uploads_read on public.assignment_uploads for select to authenticated using (
  (student_id=auth.uid() and private.can_submit_assignment(task_id,auth.uid()))
  or (submission_id is not null and private.can_review_assignment(task_id,auth.uid()))
);

create function public.begin_assignment_upload(p_task_id uuid,p_name text,p_content_type text,p_size bigint)
returns public.assignment_uploads language plpgsql security definer set search_path='' as $$
declare result public.assignment_uploads; new_id uuid:=gen_random_uuid(); extension text;
begin
  if not private.can_submit_assignment(p_task_id,auth.uid()) then
    raise exception 'Permission denied for this assignment' using errcode='42501';
  end if;
  if p_size is null or p_size < 1 or p_size > 10485760 then raise exception 'Invalid file size'; end if;
  if p_name is null or length(btrim(p_name))=0 or length(p_name)>255 or p_name ~ '[[:cntrl:]]' then raise exception 'Invalid file name'; end if;
  extension:=lower(regexp_replace(p_name,'^.*[.]',''));
  if not coalesce((extension='pdf' and p_content_type='application/pdf')
    or (extension='docx' and p_content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    or (extension='xlsx' and p_content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    or (extension='pptx' and p_content_type='application/vnd.openxmlformats-officedocument.presentationml.presentation')
    or (extension in ('jpg','jpeg') and p_content_type='image/jpeg')
    or (extension='png' and p_content_type='image/png'),false) then raise exception 'Unsupported file type'; end if;
  insert into public.assignment_uploads(id,task_id,student_id,storage_path,original_name,content_type,size_bytes)
    values(new_id,p_task_id,auth.uid(),auth.uid()::text||'/'||p_task_id::text||'/'||new_id::text,
      regexp_replace(p_name,'^.*[/\\]',''),p_content_type,p_size) returning * into result;
  return result;
end $$;
revoke all on function public.begin_assignment_upload(uuid,text,text,bigint) from public,anon;
grant execute on function public.begin_assignment_upload(uuid,text,text,bigint) to authenticated;

create policy assignment_files_insert on storage.objects for insert to authenticated with check (
  bucket_id='assignment-files' and exists(select 1 from public.assignment_uploads u
    where u.storage_path=name and u.student_id=auth.uid() and u.submission_id is null
      and u.expires_at>clock_timestamp() and private.can_submit_assignment(u.task_id,auth.uid()))
);
create policy assignment_files_read on storage.objects for select to authenticated using (
  bucket_id='assignment-files' and exists(select 1 from public.assignment_uploads u
    where u.storage_path=name and (
      (u.student_id=auth.uid() and private.can_submit_assignment(u.task_id,auth.uid()))
      or (u.submission_id is not null and private.can_review_assignment(u.task_id,auth.uid()))
    ))
);
-- No overwrite or client delete policy: submitted files are immutable objects.

create function public.expired_assignment_uploads()
returns setof public.assignment_uploads language sql volatile security definer set search_path='' as $$
  with candidates as (
    -- Signed upload tokens remain valid for two hours. Wait beyond that window
    -- before deleting metadata so a late token cannot create an orphan object.
    select id from public.assignment_uploads where submission_id is null and expires_at<clock_timestamp()-interval '2 hours 5 minutes'
      and (cleanup_claimed_at is null or cleanup_claimed_at<clock_timestamp()-interval '5 minutes')
    order by expires_at limit 100 for update skip locked
  ) update public.assignment_uploads u set cleanup_claimed_at=clock_timestamp()
    from candidates c where u.id=c.id returning u.*
$$;
create function public.finish_assignment_upload_cleanup(p_id uuid)
returns void language sql security definer set search_path='' as $$
  delete from public.assignment_uploads where id=p_id and submission_id is null
    and expires_at<clock_timestamp()
    and not exists(select 1 from storage.objects o where o.bucket_id='assignment-files' and o.name=storage_path)
$$;
revoke all on function public.expired_assignment_uploads(), public.finish_assignment_upload_cleanup(uuid) from public,anon,authenticated;
grant execute on function public.expired_assignment_uploads(), public.finish_assignment_upload_cleanup(uuid) to service_role;
