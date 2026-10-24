-- Expand first. Admission enforcement remains OFF until a deliberate cutover.
create table private.account_admission_config(id boolean primary key default true check(id), enabled boolean not null default false, requests_enabled boolean not null default true);
insert into private.account_admission_config(id) values(true);
create table private.account_admissions(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  state text not null check(state in ('setup_required','instructor_pending','active')),
  instructor_intent boolean not null default false,
  last_submission_at timestamptz,
  updated_at timestamptz not null default now()
);
create table private.instructor_requests(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  version integer not null default 1,
  status text not null default 'pending' check(status in ('pending','approved','rejected','withdrawn')),
  submitted_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles(id),
  reason text,
  evidence_source text not null default 'confirmed_institutional_email'
);
create unique index instructor_requests_one_pending on private.instructor_requests(user_id) where status='pending';
create index instructor_requests_account_time on private.instructor_requests(user_id,submitted_at desc);
create table private.instructor_request_history(
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references private.instructor_requests(id),
  actor_id uuid not null references public.profiles(id),
  decision text not null,
  reason text,
  decided_at timestamptz not null default now(),
  unique(request_id,decision)
);
alter table public.audit_logs drop constraint audit_logs_event_type_check;
alter table public.audit_logs add constraint audit_logs_event_type_check check(event_type in (
  'login','logout','failed_login','suspicious_login','instructor_request_approved','instructor_request_rejected','instructor_account_type_resolved'));
create table public.account_admission_signals(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  version bigint not null default 1
);
alter table private.account_admission_config enable row level security;
alter table private.account_admissions enable row level security;
alter table private.instructor_requests enable row level security;
alter table private.instructor_request_history enable row level security;
alter table public.account_admission_signals enable row level security;
revoke all on private.account_admission_config,private.account_admissions,private.instructor_requests,private.instructor_request_history from public,anon,authenticated;
revoke all on public.account_admission_signals from public,anon,authenticated;
grant select on public.account_admission_signals to authenticated;
create policy admission_signal_own on public.account_admission_signals for select to authenticated using(user_id=(select auth.uid()));
do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.account_admission_signals;
  end if;
end $$;

insert into private.account_admissions(user_id,state)
select id,case when role in ('admin','instructor') or onboarding_completed is true then 'active' else 'setup_required' end from public.profiles;

create function private.create_account_admission() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into private.account_admissions(user_id,state) values(new.id,
    case when new.role in ('admin','instructor') or new.onboarding_completed is true then 'active' else 'setup_required' end);
  return new;
end $$;
create trigger create_account_admission after insert on public.profiles for each row execute function private.create_account_admission();

create function private.is_active_account(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
  select p_user is not null and (not (select enabled from private.account_admission_config where id)
    or exists(select 1 from private.account_admissions where user_id=p_user and state='active'));
$$;
create function private.require_active_admin() returns void language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_active_account(auth.uid()) or not exists(select 1 from public.profiles where id=auth.uid() and role='admin') then
    raise exception 'An active administrator account is required.' using errcode='42501';
  end if;
end $$;
create function private.signal_admission(p_user uuid) returns void language sql security definer set search_path='' as $$
  insert into public.account_admission_signals(user_id)
    select p_user union select id from public.profiles where role='admin' and private.is_active_account(id)
  on conflict(user_id) do update set version=public.account_admission_signals.version+1;
$$;
create function private.instructor_conflicts(p_user uuid) returns text[] language sql stable security definer set search_path='' as $$
  select array_remove(array[
    case when exists(select 1 from public.enrollments where student_id=p_user) then 'Course enrollments must be resolved.' end,
    case when exists(select 1 from public.project_members m where m.user_id=p_user) then 'Student project membership or leadership must be resolved.' end,
    case when exists(select 1 from public.tasks where assigned_to=p_user and project_id is not null) then 'Student project-task assignments must be resolved.' end
  ],null);
$$;
create function public.get_account_admission() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare admission private.account_admissions; r private.instructor_requests;begin
  if auth.uid() is null then raise exception 'Sign in to view account status.' using errcode='42501';end if;
  select * into admission from private.account_admissions where user_id=auth.uid();
  if not found then raise exception 'Account status is unavailable. Try again.' using errcode='55000';end if;
  select * into r from private.instructor_requests where user_id=auth.uid() order by submitted_at desc,id desc limit 1;
  if not admission.instructor_intent then r.id:=null;end if;
  return jsonb_build_object('state',admission.state,'request',case when r.id is null then null else jsonb_build_object(
    'id',r.id,'version',r.version,'status',r.status,'submittedAt',r.submitted_at,'reason',r.reason) end);
end $$;

create function public.complete_student_setup(p_student_id text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.account_admissions;begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode='42501';end if;
  perform 1 from public.profiles where id=auth.uid() for update;
  select * into a from private.account_admissions where user_id=auth.uid() for update;
  if a.user_id is null or a.instructor_intent or a.state='instructor_pending'
    or not exists(select 1 from public.profiles where id=auth.uid() and role='student') then
    raise exception 'This account requires instructor review. Contact an administrator to change account type.' using errcode='23514';
  end if;
  if p_student_id is null or p_student_id !~ '^\d{6}$' then raise exception 'Student ID must be exactly 6 digits.' using errcode='23514';end if;
  if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'Confirm your email first.' using errcode='23514';end if;
  update private.account_admissions set state='active',updated_at=now() where user_id=auth.uid();
  update public.profiles set student_id=p_student_id,onboarding_completed=true where id=auth.uid();
  perform private.signal_admission(auth.uid());
  return public.get_account_admission();
end $$;

create function public.submit_instructor_request(p_full_name text,p_department text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.account_admissions;begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode='42501';end if;
  if not (select enabled and requests_enabled from private.account_admission_config where id) then
    raise exception 'New instructor requests are temporarily unavailable. Check again later.' using errcode='23514';
  end if;
  perform 1 from public.profiles where id=auth.uid() and role='student' for update;
  if not found then raise exception 'Only a student or new applicant can request instructor access.' using errcode='23514';end if;
  select * into a from private.account_admissions where user_id=auth.uid() for update;
  if a.user_id is null then raise exception 'Account status is unavailable.' using errcode='55000';end if;
  if exists(select 1 from private.instructor_requests where user_id=auth.uid() and status='pending') then return public.get_account_admission();end if;
  if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null and lower(email) ~ '^[^@]+@bisu\.edu\.ph$' and deleted_at is null and (banned_until is null or banned_until<now())) then
    raise exception 'A confirmed @bisu.edu.ph email is required.' using errcode='23514';
  end if;
  if length(trim(coalesce(p_full_name,''))) not between 2 and 150 or length(trim(coalesce(p_department,''))) not between 2 and 150 then
    raise exception 'Enter your full name and department (2 to 150 characters each).' using errcode='23514';
  end if;
  if a.last_submission_at>now()-interval '60 seconds' then raise exception 'Please wait one minute before submitting another request.' using errcode='23514';end if;
  update public.profiles set full_name=trim(p_full_name),department=trim(p_department) where id=auth.uid();
  update private.account_admissions set instructor_intent=true,last_submission_at=now(),updated_at=now(),
    state=case when state='active' then 'active' else 'instructor_pending' end where user_id=auth.uid();
  insert into private.instructor_requests(user_id) values(auth.uid());
  perform private.signal_admission(auth.uid());
  return public.get_account_admission();
end $$;

create function public.withdraw_instructor_request(p_request_id uuid,p_expected_version integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.instructor_requests;begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode='42501';end if;
  perform 1 from public.profiles where id=auth.uid() for update;
  select * into r from private.instructor_requests where id=p_request_id and user_id=auth.uid() for update;
  if not found then raise exception 'Request not found.' using errcode='42501';end if;
  if r.status='withdrawn' then return public.get_account_admission();end if;
  if r.status<>'pending' or p_expected_version is null or r.version<>p_expected_version then raise exception 'Request changed. Refresh before continuing.' using errcode='40001';end if;
  update private.instructor_requests set status='withdrawn',version=version+1,decided_at=now(),decided_by=auth.uid() where id=r.id;
  insert into private.instructor_request_history(request_id,actor_id,decision) values(r.id,auth.uid(),'withdrawn');
  update private.account_admissions set state=case when state='active' then 'active' else 'setup_required' end,updated_at=now() where user_id=auth.uid();
  perform private.signal_admission(auth.uid());return public.get_account_admission();
end $$;

create function public.list_instructor_requests() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_active_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'userId',r.user_id,'version',r.version,'status',r.status,
    'submittedAt',r.submitted_at,'reason',r.reason,'evidenceSource',r.evidence_source,
    'fullName',private.decrypt_profile_value(p.full_name_encrypted),'email',u.email,
    'department',private.decrypt_profile_value(p.department_encrypted),'conflicts',private.instructor_conflicts(r.user_id),
    'history',(select coalesce(jsonb_agg(jsonb_build_object('decision',h.decision,'reason',h.reason,'decidedAt',h.decided_at)),'[]'::jsonb) from private.instructor_request_history h where h.request_id=r.id)
  ) order by r.submitted_at desc) from private.instructor_requests r join public.profiles p on p.id=r.user_id join auth.users u on u.id=r.user_id),'[]'::jsonb);
end $$;

create function public.decide_instructor_request(p_request_id uuid,p_expected_version integer,p_decision text,p_reason text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.instructor_requests; applicant uuid;conflicts text[];result jsonb;begin
  perform private.require_active_admin();
  if p_decision is null or p_decision not in ('approved','rejected') then raise exception 'Invalid decision.' using errcode='23514';end if;
  select user_id into applicant from private.instructor_requests where id=p_request_id;
  if applicant is null then raise exception 'Request not found.' using errcode='42501';end if;
  -- All request commands lock profile before request, including withdrawal.
  perform 1 from public.profiles where id=applicant for update;
  select * into r from private.instructor_requests where id=p_request_id for update;
  if r.status<>'pending' then
    if r.status<>p_decision then raise exception 'Request changed. Refresh before deciding.' using errcode='40001';end if;
  else
    if p_expected_version is null or r.version<>p_expected_version then raise exception 'Request changed. Refresh before deciding.' using errcode='40001';end if;
    if not exists(select 1 from public.profiles where id=applicant and role='student') then raise exception 'Account role changed. Refresh before deciding.' using errcode='23514';end if;
    if p_decision='approved' then
      if not exists(select 1 from auth.users where id=applicant and email_confirmed_at is not null and lower(email) ~ '^[^@]+@bisu\.edu\.ph$' and deleted_at is null and (banned_until is null or banned_until<now())) then raise exception 'Applicant must confirm a current @bisu.edu.ph address.' using errcode='23514';end if;
      conflicts:=private.instructor_conflicts(applicant);
      if cardinality(conflicts)>0 then raise exception '%',array_to_string(conflicts,' ') using errcode='23514';end if;
      update private.account_admissions set state='active',updated_at=now() where user_id=applicant;
      update public.profiles set role='instructor',onboarding_completed=true where id=applicant;
    else
      if length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'Provide a rejection reason (3 to 1000 characters).' using errcode='23514';end if;
      update private.account_admissions set state=case when state='active' then 'active' else 'setup_required' end,updated_at=now() where user_id=applicant;
    end if;
    update private.instructor_requests set status=p_decision,reason=case when p_decision='rejected' then trim(p_reason) else null end,
      decided_by=auth.uid(),decided_at=now(),version=version+1 where id=r.id returning * into r;
    insert into private.instructor_request_history(request_id,actor_id,decision,reason) values(r.id,auth.uid(),p_decision,r.reason);
    insert into public.audit_logs(user_id,event_type,metadata) values(auth.uid(),'instructor_request_'||p_decision,jsonb_build_object('request_id',r.id,'applicant_id',applicant));
    insert into public.notifications(user_id,type,title,message,link) values(applicant,'info','Instructor request '||p_decision,
      case when p_decision='approved' then 'Your instructor access is approved. Check account status to continue.' else 'Your instructor request was not approved. Check account status for the private reason.' end,'/account-status');
    perform private.signal_admission(applicant);
  end if;
  return jsonb_build_object('id',r.id,'version',r.version,'status',r.status,'submittedAt',r.submitted_at,'reason',r.reason);
end $$;

create function public.resolve_instructor_account_type(p_request_id uuid,p_expected_version integer,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.instructor_requests;applicant uuid;begin
  perform private.require_active_admin();
  select user_id into applicant from private.instructor_requests where id=p_request_id;
  if applicant is null then raise exception 'Request not found.' using errcode='42501';end if;
  perform 1 from public.profiles where id=applicant for update;
  select * into r from private.instructor_requests where id=p_request_id for update;
  if exists(select 1 from private.instructor_request_history where request_id=r.id and decision='student_setup_allowed') then
    return jsonb_build_object('status','student_setup_allowed','version',r.version);
  end if;
  if r.status not in ('rejected','withdrawn') or p_expected_version is null or r.version<>p_expected_version
    or exists(select 1 from private.instructor_requests where user_id=applicant and status='pending') then
    raise exception 'Request changed. Refresh before resolving account type.' using errcode='40001';
  end if;
  if not exists(select 1 from public.profiles where id=applicant and role='student') then raise exception 'Account role changed.' using errcode='23514';end if;
  if length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'Provide a resolution reason (3 to 1000 characters).' using errcode='23514';end if;
  update private.account_admissions set instructor_intent=false,state=case when state='active' then 'active' else 'setup_required' end,updated_at=now() where user_id=applicant;
  update private.instructor_requests set version=version+1 where id=r.id returning * into r;
  insert into private.instructor_request_history(request_id,actor_id,decision,reason) values(r.id,auth.uid(),'student_setup_allowed',trim(p_reason));
  insert into public.audit_logs(user_id,event_type,metadata) values(auth.uid(),'instructor_account_type_resolved',jsonb_build_object('request_id',r.id,'applicant_id',applicant));
  insert into public.notifications(user_id,type,title,message,link) values(applicant,'info','Student setup available','An administrator has allowed student account setup. Check account status to continue.','/account-status');
  perform private.signal_admission(applicant);
  return jsonb_build_object('status','student_setup_allowed','version',r.version);
end $$;
revoke all on function public.resolve_instructor_account_type(uuid,integer,text) from public,anon;
grant execute on function public.resolve_instructor_account_type(uuid,integer,text) to authenticated;

-- Helpers are private even though own-account RPCs deliberately bypass table RLS.
revoke all on function private.create_account_admission(),private.is_active_account(uuid),private.require_active_admin(),private.signal_admission(uuid),private.instructor_conflicts(uuid) from public,anon,authenticated;
grant execute on function private.is_active_account(uuid) to authenticated,service_role;
revoke all on function public.get_account_admission(),public.complete_student_setup(text),public.submit_instructor_request(text,text),public.withdraw_instructor_request(uuid,integer),public.list_instructor_requests(),public.decide_instructor_request(uuid,integer,text,text) from public,anon;
grant execute on function public.get_account_admission(),public.complete_student_setup(text),public.submit_instructor_request(text,text),public.withdraw_instructor_request(uuid,integer),public.list_instructor_requests(),public.decide_instructor_request(uuid,integer,text,text) to authenticated;
