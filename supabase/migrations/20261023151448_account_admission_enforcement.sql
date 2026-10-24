-- Add restrictive gates; preserve all inventoried permissive row-scope policies.
-- Installing this migration does NOT enable the cutover switch.
do $$ declare t text;begin
  foreach t in array array['assignment_submissions','course_calendar_events','course_materials','course_posts',
    'course_sections','enrollments','institutional_events','notification_reads','notification_settings','project_activity',
    'project_announcements','project_comments','project_leader_transfer_requests','project_members','projects','push_subscriptions','tasks'] loop
    execute format('create policy account_admission_active on public.%I as restrictive for all to authenticated using(private.is_active_account((select auth.uid()))) with check(private.is_active_account((select auth.uid())))',t);
  end loop;
end $$;
create policy account_admission_audit_events on public.audit_logs as restrictive for insert to authenticated
  with check(event_type in ('login','logout','failed_login','suspicious_login'));
create policy account_admission_audit_read on public.audit_logs as restrictive for select to authenticated
  using(private.is_active_account((select auth.uid())));
create policy account_admission_audit_update on public.audit_logs as restrictive for update to authenticated
  using(private.is_active_account((select auth.uid()))) with check(private.is_active_account((select auth.uid())));
create policy account_admission_audit_delete on public.audit_logs as restrictive for delete to authenticated
  using(private.is_active_account((select auth.uid())));
create policy account_admission_storage_read on storage.objects as restrictive for select to authenticated
  using(private.is_active_account((select auth.uid())) or bucket_id='avatars');
create policy account_admission_storage_insert on storage.objects as restrictive for insert to authenticated
  with check(private.is_active_account((select auth.uid())));
create policy account_admission_storage_update on storage.objects as restrictive for update to authenticated
  using(private.is_active_account((select auth.uid()))) with check(private.is_active_account((select auth.uid())));
create policy account_admission_storage_delete on storage.objects as restrictive for delete to authenticated
  using(private.is_active_account((select auth.uid())));
create policy account_admission_profiles_read on public.profiles as restrictive for select to authenticated
  using(id=(select auth.uid()) or (private.is_active_account((select auth.uid())) and private.is_active_account(id)));
create policy account_admission_profiles_update on public.profiles as restrictive for update to authenticated
  using(private.is_active_account((select auth.uid()))) with check(private.is_active_account((select auth.uid())));
create policy account_admission_profiles_insert on public.profiles as restrictive for insert to authenticated with check(false);
create policy account_admission_notifications_read on public.notifications as restrictive for select to authenticated
  using(private.is_active_account((select auth.uid())) or (user_id=(select auth.uid()) and link='/account-status' and type='info'));
create policy account_admission_notifications_insert on public.notifications as restrictive for insert to authenticated
  with check(private.is_active_account((select auth.uid())));
create policy account_admission_notifications_update on public.notifications as restrictive for update to authenticated
  using(private.is_active_account((select auth.uid()))) with check(private.is_active_account((select auth.uid())));

create function private.guard_profile_admission() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not (select enabled from private.account_admission_config where id) then return new;end if;
  if auth.uid() is not null and (new.role is distinct from old.role or new.onboarding_completed is distinct from old.onboarding_completed) then
    if new.role is distinct from old.role then perform private.require_active_admin();end if;
    if new.onboarding_completed is true and not exists(select 1 from private.account_admissions where user_id=new.id and state='active') then
      raise exception 'Complete account setup through the account setup screen.' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
create trigger guard_profile_admission before update on public.profiles for each row execute function private.guard_profile_admission();

-- Lock target profiles so concurrent enrollment/assignment cannot race promotion.
create function private.guard_student_admission() returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid;begin
  if not (select enabled from private.account_admission_config where id) then return new;end if;
  if tg_table_name='enrollments' then target:=new.student_id;
  elsif tg_table_name='project_members' then
    target:=new.user_id;
  else
    if new.project_id is null or new.assigned_to is null then return new;end if;
    target:=new.assigned_to;
  end if;
  perform 1 from public.profiles where id=target and role='student' for share;
  if not found or not private.is_active_account(target) then
    raise exception 'Only active students may enroll or hold student project work.' using errcode='23514';
  end if;
  return new;
end $$;
create trigger guard_enrollment_admission before insert or update on public.enrollments for each row execute function private.guard_student_admission();
create trigger guard_membership_admission before insert or update on public.project_members for each row execute function private.guard_student_admission();
create trigger guard_assignment_admission before insert or update of assigned_to,project_id on public.tasks for each row execute function private.guard_student_admission();
revoke all on function private.guard_profile_admission(),private.guard_student_admission() from public,anon,authenticated;

-- Wrap only the explicitly inventoried business RPCs, retaining original row
-- authorization and defaults. Original functions become non-client-callable.
do $$ declare f record; call_args text; body text;begin
  for f in select p.*,pg_get_function_arguments(p.oid) args,pg_get_function_result(p.oid) result,
    pg_get_function_identity_arguments(p.oid) identity_args from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname=any(array['create_course_project','create_individual_course_projects',
      'get_admin_profiles_decrypted','get_course_class_code','get_email_notification_settings','join_course_by_code',
      'respond_to_leader_transfer_request','set_email_notification_preference','update_course_project_roster']) loop
    select coalesce(string_agg(format('$%s',i),', '),'') into call_args from generate_series(1,f.pronargs) i;
    execute replace(pg_get_functiondef(f.oid),'FUNCTION public.'||f.proname||'(', 'FUNCTION private.admission_legacy_'||f.proname||'(');
    execute format('revoke all on function private.%I(%s) from public,anon,authenticated','admission_legacy_'||f.proname,f.identity_args);
    body:=format('begin if not private.is_active_account(auth.uid()) then raise exception ''An active account is required.'' using errcode=''42501'';end if; %s private.%I(%s);end',
      case when f.proretset then 'return query select * from' when f.prorettype='void'::regtype then 'perform' else 'return' end,'admission_legacy_'||f.proname,call_args);
    execute format('create or replace function public.%I(%s) returns %s language plpgsql security definer set search_path='''' as %L',f.proname,f.args,f.result,body);
    execute format('revoke all on function public.%I(%s) from public,anon',f.proname,f.identity_args);
    execute format('grant execute on function public.%I(%s) to authenticated',f.proname,f.identity_args);
  end loop;
end $$;

create or replace function public.get_profiles_decrypted(profile_ids uuid[])
returns table(id uuid,full_name text,email text,role text,student_id text,department text,year_level text,onboarding_completed boolean,created_at timestamptz,avatar_url text)
language sql security definer set search_path='' as $$
  select p.id,private.decrypt_profile_value(p.full_name_encrypted),private.decrypt_profile_value(p.email_encrypted),p.role,
    private.decrypt_profile_value(p.student_id_encrypted),private.decrypt_profile_value(p.department_encrypted),
    private.decrypt_profile_value(p.year_level_encrypted),p.onboarding_completed,p.created_at,p.avatar_url
  from public.profiles p where p.id=any(profile_ids) and auth.uid() is not null
    and (p.id=auth.uid() or (private.is_active_account(auth.uid()) and private.is_active_account(p.id)));
$$;
do $$ declare f record;begin
  for f in select p.oid,p.proname,pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='private' and p.proname=any(array['can_administer_course_project','can_announce_project','can_manage_project',
      'can_manage_project_membership','can_manage_project_work','can_view_project','is_active_student_project_member','is_enrolled_in_section','is_project_member']) loop
    execute replace(pg_get_functiondef(f.oid),'FUNCTION private.'||f.proname||'(', 'FUNCTION private.admission_legacy_'||f.proname||'(');
    execute format('revoke all on function private.%I(%s) from public,anon,authenticated','admission_legacy_'||f.proname,f.args);
    execute format('create or replace function private.%I(%s) returns boolean language sql stable security definer set search_path='''' as %L',
      f.proname,f.args,format('select private.is_active_account(auth.uid()) and private.%I($1)','admission_legacy_'||f.proname));
    execute format('revoke all on function private.%I(%s) from public,anon',f.proname,f.args);
    execute format('grant execute on function private.%I(%s) to authenticated',f.proname,f.args);
  end loop;
end $$;
-- Admin listing is intentionally allowed to inspect applicants through its
-- dedicated queue, but general user counts must exclude non-active accounts.
do $$ declare definition text;begin
  select pg_get_functiondef('private.admission_legacy_get_admin_profiles_decrypted()'::regprocedure) into definition;
  if position('from public.profiles p' in definition)=0 then raise exception 'Admin profile query changed; review admission inventory.';end if;
  definition:=replace(definition,'where exists (','where private.is_active_account(p.id) and exists (');
  execute definition;
end $$;

-- Every enqueue/final authorization traverses email_can_access, including
-- service-role worker calls. Only the private decision notice reaches applicants.
do $$ begin
  execute replace(pg_get_functiondef('private.email_can_access(uuid,text)'::regprocedure),'FUNCTION private.email_can_access(', 'FUNCTION private.admission_legacy_email_can_access(');
end $$;
create or replace function private.email_can_access(p_user uuid,p_link text) returns boolean language sql security definer set search_path='' as $$
  select (private.is_active_account(p_user) or p_link='/account-status') and private.admission_legacy_email_can_access(p_user,p_link);
$$;
revoke all on function private.email_can_access(uuid,text),private.admission_legacy_email_can_access(uuid,text) from public,anon,authenticated;

create function public.filter_active_notification_recipients(p_ids uuid[],p_status_notice boolean default false)
returns setof uuid language sql stable security definer set search_path='' as $$
  select p.id from public.profiles p where p.id=any(p_ids) and (private.is_active_account(p.id) or p_status_notice);
$$;
revoke all on function public.filter_active_notification_recipients(uuid[],boolean) from public,anon,authenticated;
grant execute on function public.filter_active_notification_recipients(uuid[],boolean) to service_role;

-- Operator-only, atomic cutover: reconcile legacy setup completed between the
-- expansion and activation. The profile lock also serializes new Auth profiles.
create function private.activate_account_admission() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  lock table public.profiles in share row exclusive mode;
  lock table private.account_admissions in share row exclusive mode;
  insert into private.account_admissions(user_id,state)
    select id,case when role in ('instructor','admin') or onboarding_completed is true then 'active' else 'setup_required' end from public.profiles
    on conflict(user_id) do nothing;
  update private.account_admissions a set state='active',updated_at=now() from public.profiles p
    where p.id=a.user_id and not a.instructor_intent and (p.role in ('instructor','admin') or p.onboarding_completed is true);
  update private.account_admission_config set enabled=true where id;
  return (select jsonb_object_agg(state,n) from (select state,count(*) n from private.account_admissions group by state) counts);
end $$;
revoke all on function private.activate_account_admission() from public,anon,authenticated,service_role;
