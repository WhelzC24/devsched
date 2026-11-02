-- Invitations are reserved by an authorized manager and sent only from the
-- trusted Edge Function. Existing users never have their password reset here.
create table private.course_activation_requests (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  section_id uuid not null references public.course_sections(id) on delete cascade,
  roster_id uuid references public.course_roster(id) on delete set null,
  email text not null,
  status text not null default 'reserved' check(status in('reserved','sent','failed')),
  created_at timestamptz not null default now(),
  unique(actor_id,operation_id)
);
create index course_activation_email_time on private.course_activation_requests(email,created_at desc);
alter table private.course_activation_requests enable row level security;
revoke all on private.course_activation_requests from public,anon,authenticated;

create function public.begin_course_activation(p_course_id uuid,p_entry_id uuid,p_operation_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.course_sections; r public.course_roster; pending private.course_activation_requests; request_id uuid;
begin
  c:=private.require_course_manager(p_course_id);
  if c.archived_at is not null then raise exception 'Archived courses cannot send activation links.';end if;
  select * into r from public.course_roster where section_id=p_course_id and id=p_entry_id;
  if r.id is null or p_operation_id is null then raise exception 'Reload the approved roster before requesting activation.';end if;
  -- Serialize reservations for this email even across different courses/teachers.
  perform pg_advisory_xact_lock(hashtextextended(r.email,0));
  if exists(select 1 from auth.users where lower(trim(email))=r.email and deleted_at is null) then
    return jsonb_build_object('status','existing-account');
  end if;
  select * into pending from private.course_activation_requests where actor_id=auth.uid() and operation_id=p_operation_id;
  if found and (pending.section_id<>p_course_id or pending.roster_id is distinct from r.id) then raise exception 'Operation identity belongs to another activation.';end if;
  if found or exists(select 1 from private.course_activation_requests where email=r.email and created_at>now()-interval '5 minutes') then
    return jsonb_build_object('status','pending');
  end if;
  if (select count(*) from private.course_activation_requests where actor_id=auth.uid() and created_at>now()-interval '1 hour')>=60 then
    raise exception 'Activation request limit reached. Try again later.';end if;
  insert into private.course_activation_requests(operation_id,actor_id,section_id,roster_id,email)
    values(p_operation_id,auth.uid(),p_course_id,r.id,r.email) returning id into request_id;
  return jsonb_build_object('status','reserved','request_id',request_id,'email',r.email,'full_name',r.full_name);
end $$;

create function public.finish_course_activation(p_request_id uuid,p_sent boolean) returns void
language sql security definer set search_path='' as $$
  update private.course_activation_requests set status=case when p_sent then 'sent' else 'failed' end where id=p_request_id and status='reserved';
$$;
revoke all on function public.begin_course_activation(uuid,uuid,uuid),public.finish_course_activation(uuid,boolean) from public,anon,authenticated;
grant execute on function public.begin_course_activation(uuid,uuid,uuid) to authenticated;
grant execute on function public.finish_course_activation(uuid,boolean) to service_role;

create function private.course_activation_needs_password(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from auth.users u where u.id=p_user and u.invited_at is not null
    and coalesce(u.encrypted_password,'')='' and exists(select 1 from private.course_activation_requests r where r.email=lower(trim(u.email))));
$$;
revoke all on function private.course_activation_needs_password(uuid) from public,anon,authenticated;

-- Preserve the admission gate's original contract, additionally preventing an
-- invited student from accessing academic RLS/RPCs before choosing a password.
create or replace function private.is_active_account(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select p_user is not null and not private.course_activation_needs_password(p_user)
    and (not (select enabled from private.account_admission_config where id)
      or exists(select 1 from private.account_admissions where user_id=p_user and state='active'));
$$;

-- Wrap the snapshot without changing any existing caller's role/admission logic.
do $$declare definition text;begin
  definition:=pg_get_functiondef('public.get_account_admission()'::regprocedure);
  definition:=replace(definition,'FUNCTION public.get_account_admission(', 'FUNCTION private.course_activation_admission_snapshot(');
  execute definition;
end$$;
revoke all on function private.course_activation_admission_snapshot() from public,anon,authenticated;
create or replace function public.get_account_admission() returns jsonb
language sql stable security definer set search_path='' as $$
  select private.course_activation_admission_snapshot() || jsonb_build_object('requiresPassword',private.course_activation_needs_password(auth.uid()));
$$;
