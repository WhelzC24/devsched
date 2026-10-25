-- Atomic assignment submission and review.
alter table public.assignment_submissions add column last_operation_id uuid;
revoke insert,update,delete on public.assignment_submissions from public,anon,authenticated;
grant select on public.assignment_submissions to authenticated;
do $$ declare item record; begin
  for item in select policyname from pg_policies where schemaname='public' and tablename='assignment_submissions'
    and permissive='PERMISSIVE' loop
    execute format('drop policy %I on public.assignment_submissions',item.policyname);
  end loop;
end $$;
create policy coursework_submissions_read on public.assignment_submissions for select to authenticated using (
  (student_id=auth.uid() and private.can_submit_assignment(task_id,auth.uid()))
  or private.can_review_assignment(task_id,auth.uid())
);

create table public.assignment_review_history (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.assignment_submissions(id) on delete cascade,
  reviewer_id uuid references public.profiles(id) on delete set null,
  status text not null, grade numeric(5,2), feedback text,
  reviewed_at timestamptz not null default clock_timestamp()
);
alter table public.assignment_review_history enable row level security;
revoke all on public.assignment_review_history from public,anon,authenticated;
grant select on public.assignment_review_history to authenticated;
grant all on public.assignment_review_history to service_role;
create policy coursework_review_history_read on public.assignment_review_history for select to authenticated using (
  exists(select 1 from public.assignment_submissions s where s.id=submission_id)
);
-- Preserve prior reviews of legacy work before allowing return/resubmission.
insert into public.assignment_review_history(submission_id,reviewer_id,status,grade,feedback,reviewed_at)
select s.id,t.created_by,s.status,s.grade,s.feedback,coalesce(s.reviewed_at,s.updated_at,s.submitted_at)
from public.assignment_submissions s join public.tasks t on t.id=s.task_id
where s.grade is not null or s.feedback is not null;

create function public.submit_course_assignment(p_task_id uuid,p_expected_updated_at timestamptz,p_content text,p_attachment_ids uuid[],p_operation_id uuid)
returns public.assignment_submissions language plpgsql security definer set search_path='' as $$
declare current_submission public.assignment_submissions; result public.assignment_submissions; upload public.assignment_uploads;
begin
  perform 1 from public.tasks where id=p_task_id for update;
  if not private.can_submit_assignment(p_task_id,auth.uid()) then raise exception 'Permission denied' using errcode='42501'; end if;
  if p_operation_id is null then raise exception 'Submission operation is required'; end if;
  select * into current_submission from public.assignment_submissions where task_id=p_task_id and student_id=auth.uid() for update;
  if current_submission.last_operation_id=p_operation_id then return current_submission; end if;
  if current_submission.updated_at is distinct from p_expected_updated_at then raise exception 'Submission changed. Reload before saving.' using errcode='40001'; end if;
  if current_submission.status='graded' then raise exception 'Graded work must be returned by the instructor before revision'; end if;
  if p_attachment_ids is null or cardinality(p_attachment_ids)>5
    or cardinality(p_attachment_ids)<>(select count(distinct id) from unnest(p_attachment_ids) id) then raise exception 'Choose at most five distinct files'; end if;
  if coalesce(length(btrim(p_content)),0)=0 and cardinality(p_attachment_ids)=0 then raise exception 'Submission requires text or files'; end if;
  -- Deterministic row locks prevent concurrent attachment cleanup/finalization races.
  for upload in select * from public.assignment_uploads where id=any(p_attachment_ids) order by id for update loop
    if upload.task_id<>p_task_id or upload.student_id<>auth.uid()
      or (upload.submission_id is not null and upload.submission_id is distinct from current_submission.id)
      or upload.cleanup_claimed_at is not null
      or (upload.submission_id is null and upload.expires_at<=clock_timestamp())
      or not exists(select 1 from storage.objects o where o.bucket_id='assignment-files' and o.name=upload.storage_path
        and (o.metadata->>'size')::bigint=upload.size_bytes and o.metadata->>'mimetype'=upload.content_type)
    then raise exception 'File upload is missing, expired or unavailable'; end if;
  end loop;
  if cardinality(p_attachment_ids)<>(select count(*) from public.assignment_uploads where id=any(p_attachment_ids)) then raise exception 'File upload is unavailable'; end if;
  if current_submission.id is null then
    insert into public.assignment_submissions(task_id,student_id,content,status,submitted_at,updated_at,last_operation_id)
    values(p_task_id,auth.uid(),btrim(coalesce(p_content,'')),'submitted',clock_timestamp(),clock_timestamp(),p_operation_id) returning * into result;
  else
    update public.assignment_submissions set content=btrim(coalesce(p_content,'')),status='submitted',grade=null,feedback=null,
      reviewed_at=null,submitted_at=clock_timestamp(),updated_at=clock_timestamp(),last_operation_id=p_operation_id
    where id=current_submission.id returning * into result;
  end if;
  update public.assignment_uploads set submission_id=null,expires_at=clock_timestamp()+interval '24 hours'
    where submission_id=result.id and not(id=any(p_attachment_ids));
  update public.assignment_uploads set submission_id=result.id where id=any(p_attachment_ids);
  return result;
end $$;

create function public.review_course_submission(p_id uuid,p_expected_updated_at timestamptz,p_status text,p_grade numeric,p_feedback text)
returns public.assignment_submissions language plpgsql security definer set search_path='' as $$
declare result public.assignment_submissions; task_id_value uuid;
begin
  select task_id into task_id_value from public.assignment_submissions where id=p_id;
  perform 1 from public.tasks where id=task_id_value for update;
  if not private.can_review_assignment(task_id_value,auth.uid()) then raise exception 'Permission denied' using errcode='42501'; end if;
  select * into result from public.assignment_submissions where id=p_id for update;
  if result.updated_at is distinct from p_expected_updated_at then raise exception 'Submission changed. Reload before reviewing.' using errcode='40001'; end if;
  if p_status is null or p_status not in ('graded','returned') then raise exception 'Invalid review status'; end if;
  if p_status='graded' and (p_grade is null or p_grade<0 or p_grade::text in ('NaN','Infinity','-Infinity')) then raise exception 'A valid nonnegative score is required'; end if;
  update public.assignment_submissions set status=p_status,grade=case when p_status='graded' then p_grade else null end,
    feedback=nullif(btrim(p_feedback),''),reviewed_at=clock_timestamp(),updated_at=clock_timestamp()
    where id=p_id returning * into result;
  insert into public.assignment_review_history(submission_id,reviewer_id,status,grade,feedback)
    values(p_id,auth.uid(),result.status,result.grade,result.feedback);
  return result;
end $$;
revoke all on function public.submit_course_assignment(uuid,timestamptz,text,uuid[],uuid), public.review_course_submission(uuid,timestamptz,text,numeric,text) from public,anon;
grant execute on function public.submit_course_assignment(uuid,timestamptz,text,uuid[],uuid), public.review_course_submission(uuid,timestamptz,text,numeric,text) to authenticated;
