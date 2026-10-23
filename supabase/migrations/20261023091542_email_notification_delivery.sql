-- Optional event email. No provider requests, credentials or hosted URLs here.
-- Keep origin after deletion so generic task links cannot bypass authorization.
alter table public.notifications add column source_task_id uuid;
alter table public.notifications add column source_section_id uuid;
alter table public.notifications add column source_student_id uuid;

create or replace function public.notify_new_enrollment() returns trigger
language plpgsql security definer set search_path='' as $$
declare instructor uuid; student_name text;
begin
  select instructor_id into instructor from public.course_sections where id=new.section_id;
  select full_name into student_name from public.profiles where id=new.student_id;
  if instructor is not null then
    insert into public.notifications(user_id,type,title,message,link,source_section_id,source_student_id)
      values(instructor,'new_enrollment','New Student Enrolled',
        format('%s has been enrolled in your section',coalesce(student_name,'A student')),
        '/instructor-dashboard?tab=students',new.section_id,new.student_id);
  end if;
  return new;
end $$;
revoke all on function public.notify_new_enrollment() from public,anon,authenticated;

create or replace function public.notify_task_assigned() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  if new.assigned_to is not null and (tg_op='INSERT' or new.assigned_to is distinct from old.assigned_to) then
    insert into public.notifications(user_id,type,title,message,link,source_task_id)
      values(new.assigned_to,'task_assigned','New Task Assigned',
        format('You have been assigned: %s',new.title),'/tasks',new.id);
  end if;
  return new;
end $$;
create or replace function public.notify_task_completed() returns trigger
language plpgsql security definer set search_path='' as $$
declare project_owner uuid;
begin
  if new.status='completed' and old.status is distinct from 'completed' and new.project_id is not null then
    select created_by into project_owner from public.projects where id=new.project_id;
    if project_owner is not null and project_owner<>new.created_by then
      insert into public.notifications(user_id,type,title,message,link,source_task_id)
        values(project_owner,'task_completed','Task Completed',
          format('Task "%s" has been marked completed',new.title),'/tasks',new.id);
    end if;
  end if;
  return new;
end $$;
revoke all on function public.notify_task_assigned(),public.notify_task_completed() from public,anon,authenticated;

alter table public.notification_settings
  add column email_enabled boolean not null default false,
  add column email_prefs jsonb not null default '{}'::jsonb check(jsonb_typeof(email_prefs)='object');

create table private.email_delivery_config (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  recipient_allowlist uuid[],
  next_batch_at timestamptz not null default '-infinity'
);
insert into private.email_delivery_config default values;

-- Separate from config's pause trigger: send authorization locks only this row,
-- avoiding a config/job lock-order cycle while sharing the provider budget.
create table private.email_send_budget (
  id boolean primary key default true check(id),
  next_send_at timestamptz not null default '-infinity'
);
insert into private.email_send_budget default values;
alter table private.email_send_budget enable row level security;
revoke all on private.email_send_budget from public,anon,authenticated;

create table private.email_subscriptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  token uuid not null unique default gen_random_uuid()
);
create table private.email_suppressions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  address_key text not null,
  reason text not null check (reason in ('bounced','complained')),
  primary key (user_id,address_key)
);
create table private.email_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipient_email text,
  recipient_key text not null,
  source_deadline timestamptz,
  status text not null default 'pending' check (status in
    ('pending','processing','retry','accepted','delivered','bounced','complained','failed','cancelled','expired')),
  payload jsonb,
  lease_token uuid,
  authorized_lease uuid,
  lease_until timestamptz,
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '24 hours'),
  provider_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (notification_id,user_id)
);
create index email_deliveries_pending on private.email_deliveries(next_attempt_at)
  where status in ('pending','retry','processing');
create table private.email_provider_events (
  event_id text primary key,
  provider_id text not null,
  kind text not null check (kind in ('delivered','bounced','complained','failed')),
  created_at timestamptz not null default now()
);
create index email_provider_events_message on private.email_provider_events(provider_id);

alter table private.email_delivery_config enable row level security;
alter table private.email_subscriptions enable row level security;
alter table private.email_suppressions enable row level security;
alter table private.email_deliveries enable row level security;
alter table private.email_provider_events enable row level security;
revoke all on private.email_delivery_config,private.email_subscriptions,
  private.email_suppressions,private.email_deliveries,private.email_provider_events
  from public,anon,authenticated;

create function private.email_types() returns text[] language sql immutable
set search_path='' as $$ select array['task_assigned','task_completed','task_due_soon',
  'project_update','project_announcement','new_enrollment','new_event','system_alert',
  'urgent_admin','info','announcement','emergency','holiday']::text[] $$;

create function private.email_address_key(p_email text) returns text language sql immutable strict
set search_path='' as $$ select encode(sha256(convert_to(lower(p_email),'UTF8')),'hex') $$;

create function private.email_housekeeping() returns void language sql security definer
set search_path='' as $$
  update private.email_deliveries set payload=null,recipient_email=null
    where updated_at<now()-interval '30 days' and status not in ('pending','retry','processing')
      and (payload is not null or recipient_email is not null);
  delete from private.email_provider_events e where created_at<now()-interval '30 days'
    and not exists(select 1 from private.email_deliveries d where d.provider_id=e.provider_id);
$$;

create function public.get_email_notification_settings() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  who uuid := auth.uid(); account auth.users%rowtype; settings public.notification_settings%rowtype;
  defaults jsonb;
begin
  if who is null then raise exception 'Authentication required'; end if;
  select * into account from auth.users where id=who;
  select * into settings from public.notification_settings where user_id=who;
  select jsonb_object_agg(t,true) into defaults from unnest(private.email_types()) t;
  return jsonb_build_object('enabled',coalesce(settings.email_enabled,false),
    'prefs',defaults||coalesce(settings.email_prefs,'{}'::jsonb),
    'email',account.email,'verified',account.email_confirmed_at is not null,
    'suppressed',exists(select 1 from private.email_suppressions s where s.user_id=who and s.address_key=private.email_address_key(account.email)));
end $$;

create function public.set_email_notification_preference(p_enabled boolean,p_type text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); was_enabled boolean;
begin
  if who is null then raise exception 'Authentication required'; end if;
  if p_enabled is null then raise exception 'Enabled must be a boolean'; end if;
  if p_type is not null and not (p_type=any(private.email_types())) then raise exception 'Unknown notification type'; end if;
  if p_type is null and p_enabled and not exists(select 1 from auth.users
    where id=who and email is not null and email_confirmed_at is not null
      and deleted_at is null and (banned_until is null or banned_until<=now())) then
    raise exception 'A verified account email is required';
  end if;
  -- Serialize same-account preference updates, including first-row creation.
  perform pg_advisory_xact_lock(hashtextextended('email-settings:'||who::text,0));
  select email_enabled into was_enabled from public.notification_settings where user_id=who;
  if p_type is null then
    insert into public.notification_settings(user_id,email_enabled) values(who,p_enabled)
      on conflict(user_id) do update set email_enabled=excluded.email_enabled,updated_at=now();
    if p_enabled and not coalesce(was_enabled,false) then
      insert into private.email_subscriptions(user_id) values(who)
        on conflict(user_id) do update set token=gen_random_uuid();
    end if;
  else
    insert into public.notification_settings(user_id,email_prefs)
      values(who,jsonb_build_object(p_type,p_enabled))
      on conflict(user_id) do update set email_prefs=jsonb_set(
        public.notification_settings.email_prefs,array[p_type],to_jsonb(p_enabled)),updated_at=now();
  end if;
  if not p_enabled then
    update private.email_deliveries d set status='cancelled',lease_token=null,lease_until=null,updated_at=now()
      where user_id=who and status in ('pending','retry','processing') and
        (p_type is null or exists(select 1 from public.notifications n where n.id=d.notification_id and n.type=p_type));
  end if;
  return public.get_email_notification_settings();
end $$;

create function private.email_can_access(p_user uuid,p_link text) returns boolean
language plpgsql security definer set search_path='' as $$
declare entity uuid; previous_sub text; allowed boolean; task_row public.tasks%rowtype;
begin
  if p_link ~ '^/projects/' then
    if p_link !~ '^/projects/[0-9a-fA-F-]{36}([?#/]|$)' then return false; end if;
    begin entity:=substring(p_link from '^/projects/([0-9a-fA-F-]{36})')::uuid;
    exception when invalid_text_representation then return false; end;
    previous_sub:=current_setting('request.jwt.claim.sub',true);
    perform set_config('request.jwt.claim.sub',p_user::text,true);
    allowed:=private.can_view_project(entity);
    perform set_config('request.jwt.claim.sub',coalesce(previous_sub,''),true);
    return coalesce(allowed,false);
  elsif p_link ~ '^/courses/' then
    if p_link !~ '^/courses/[0-9a-fA-F-]{36}([?#/]|$)' then return false; end if;
    begin entity:=substring(p_link from '^/courses/([0-9a-fA-F-]{36})')::uuid;
    exception when invalid_text_representation then return false; end;
    return exists(select 1 from public.course_sections c where c.id=entity and
      (c.instructor_id=p_user or exists(select 1 from public.profiles p where p.id=p_user and p.role='admin')
       or exists(select 1 from public.enrollments e where e.section_id=c.id and e.student_id=p_user)));
  elsif p_link ~ '^/tasks\?' and p_link ~ '[?&](task|id)=' then
    begin entity:=(regexp_match(p_link,'[?&](task|id)=([0-9a-fA-F-]{36})'))[2]::uuid;
    exception when invalid_text_representation then return false; end;
    if entity is null then return false; end if;
    select * into task_row from public.tasks where id=entity;
    if not found then return false; end if;
    if task_row.project_id is not null then
      return private.email_can_access(p_user,'/projects/'||task_row.project_id::text);
    elsif task_row.section_id is not null then
      return private.email_can_access(p_user,'/courses/'||task_row.section_id::text);
    end if;
    return task_row.created_by=p_user or task_row.assigned_to=p_user;
  end if;
  return true;
end $$;

create function private.email_reminder_current(p_type text,p_link text,p_task uuid,p_deadline timestamptz) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare task_id uuid:=p_task;
begin
  if p_type<>'task_due_soon' then return true; end if;
  if p_deadline is null then return false; end if;
  if task_id is null then
    begin task_id:=(regexp_match(p_link,'[?&](task|id)=([0-9a-fA-F-]{36})'))[2]::uuid;
    exception when invalid_text_representation then return false; end;
  end if;
  return exists(select 1 from public.tasks t where t.id=task_id and t.due_date>now()
    and t.due_date=p_deadline and t.status not in ('done','completed','cancelled'));
end $$;

create function private.email_origin_access(p_user uuid,p_task uuid,p_type text,p_link text) returns boolean
language plpgsql security definer set search_path='' as $$
declare task_id uuid:=p_task;
begin
  if p_type in ('task_assigned','task_completed','task_due_soon') then
    if task_id is null then
      begin task_id:=(regexp_match(p_link,'[?&](task|id)=([0-9a-fA-F-]{36})'))[2]::uuid;
      exception when invalid_text_representation then return false; end;
    end if;
    if task_id is null then return false; end if;
    if p_type in ('task_assigned','task_due_soon') and not exists(select 1 from public.tasks t where t.id=task_id and t.assigned_to=p_user) then return false; end if;
    if not private.email_can_access(p_user,'/tasks?task='||task_id::text) then return false; end if;
  end if;
  return private.email_can_access(p_user,p_link);
end $$;

create function private.email_enrollment_access(p_user uuid,p_type text,p_section uuid,p_student uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select p_type<>'new_enrollment' or exists(
    select 1 from public.course_sections c join public.enrollments e on e.section_id=c.id
    where c.id=p_section and c.instructor_id=p_user and e.student_id=p_student
  )
$$;

create function private.wake_email_worker() returns void language plpgsql security definer
set search_path='' as $$
declare worker_url text; worker_secret text;
begin
  if not (select enabled from private.email_delivery_config where id)
    or to_regnamespace('net') is null or to_regclass('vault.decrypted_secrets') is null then return; end if;
  execute 'select max(decrypted_secret) filter(where name=''devsched_email_worker_url''),
    max(decrypted_secret) filter(where name=''devsched_email_worker_secret'') from vault.decrypted_secrets'
    into worker_url,worker_secret;
  if worker_url is null or length(coalesce(worker_secret,''))<32 then return; end if;
  if worker_url !~ '^https://[a-z0-9-]+\.supabase\.co/functions/v1/send-email-notifications$'
    and worker_url !~ '^http://(host\.docker\.internal|kong|127\.0\.0\.1|localhost)(:[0-9]+)?/functions/v1/send-email-notifications$' then return; end if;
  -- pg_net dispatches after commit. Missing/unavailable wake-up does not roll
  -- back a notification; the periodic drain can recover the durable outbox.
  execute 'select net.http_post(url:=$1,headers:=$2,body:=''{}''::jsonb,timeout_milliseconds:=30000)'
    using worker_url,jsonb_build_object('Content-Type','application/json','X-Webhook-Secret',worker_secret);
exception when others then
  raise warning 'Email worker wake-up unavailable; periodic drain will retry';
end $$;

create function private.email_enqueue() returns trigger language plpgsql security definer
set search_path='' as $$
declare deadline timestamptz; task_id uuid;
begin
  if not (select enabled from private.email_delivery_config where id) or not (new.type=any(private.email_types())) then return new; end if;
  if new.type='task_due_soon' then
    task_id:=new.source_task_id;
    if task_id is null then
      begin task_id:=(regexp_match(new.link,'[?&](task|id)=([0-9a-fA-F-]{36})'))[2]::uuid;
      exception when invalid_text_representation then return new; end;
    end if;
    select due_date into deadline from public.tasks where id=task_id and status not in ('done','completed','cancelled');
    if deadline is null or deadline<=now() then return new; end if;
  end if;
  insert into private.email_subscriptions(user_id)
    select s.user_id from public.notification_settings s join public.profiles p on p.id=s.user_id
    where s.email_enabled and (new.user_id=s.user_id or (new.user_id is null and
      (new.audience='all' or (new.audience='students' and p.role='student') or (new.audience='instructors' and p.role='instructor'))))
    on conflict(user_id) do nothing;
  insert into private.email_deliveries(notification_id,user_id,recipient_email,recipient_key,source_deadline,expires_at)
    select new.id,p.id,lower(u.email),private.email_address_key(u.email),deadline,least(now()+interval '24 hours',coalesce(deadline,now()+interval '24 hours'))
    from public.profiles p join auth.users u on u.id=p.id
      join public.notification_settings s on s.user_id=p.id
    where s.email_enabled and coalesce(s.email_prefs->new.type,'true'::jsonb)='true'::jsonb
      and (select recipient_allowlist is null or p.id=any(recipient_allowlist) from private.email_delivery_config where id)
      and u.email is not null and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until<=now())
      and (new.user_id=p.id or (new.user_id is null and
        (new.audience='all' or (new.audience='students' and p.role='student') or (new.audience='instructors' and p.role='instructor'))))
      and not exists(select 1 from private.email_suppressions x where x.user_id=p.id and x.address_key=private.email_address_key(u.email))
      and private.email_origin_access(p.id,new.source_task_id,new.type,new.link)
      and private.email_enrollment_access(p.id,new.type,new.source_section_id,new.source_student_id)
    on conflict(notification_id,user_id) do nothing;
  if found then perform private.wake_email_worker(); end if;
  return new;
end $$;
create trigger notifications_email_outbox after insert on public.notifications
  for each row execute function private.email_enqueue();

create function private.email_pause() returns trigger language plpgsql security definer
set search_path='' as $$ begin
  if not new.enabled then
    update private.email_deliveries set status='cancelled',lease_token=null,lease_until=null,updated_at=now()
      where status in ('pending','retry','processing');
  elsif new.recipient_allowlist is not null then
    update private.email_deliveries set status='cancelled',lease_token=null,lease_until=null,updated_at=now()
      where status in ('pending','retry','processing') and not(user_id=any(new.recipient_allowlist));
  end if;
  return new;
end $$;
create trigger email_delivery_pause after update of enabled,recipient_allowlist on private.email_delivery_config
  for each row execute function private.email_pause();

create function public.claim_email_deliveries(p_limit integer default 10) returns jsonb
language plpgsql security definer set search_path='' as $$
declare job private.email_deliveries%rowtype; n public.notifications%rowtype;
  account auth.users%rowtype; settings public.notification_settings%rowtype;
  token uuid; result jsonb:='[]'::jsonb;
begin
  -- Single worker rate budget: at most one batch every ten seconds, even after
  -- the claim transaction commits and another invocation reaches this RPC.
  perform pg_advisory_xact_lock(hashtextextended('email-claim',0));
  -- Pause/allowlist updates hold config before their trigger locks jobs. Claims
  -- must use the same order, and recheck enabled after acquiring this lock.
  perform 1 from private.email_delivery_config where id for update;
  if not (select enabled from private.email_delivery_config where id) then return result; end if;
  if now()<(select next_batch_at from private.email_delivery_config where id) then return result; end if;
  perform private.email_housekeeping();
  for job in select * from private.email_deliveries
    where (status in ('pending','retry') and next_attempt_at<=now())
      or (status='processing' and lease_until<now())
    order by next_attempt_at,id for update skip locked limit greatest(1,least(coalesce(p_limit,10),10))
  loop
    if job.expires_at<=now() or job.attempts>=8 then
      update private.email_deliveries set status='expired',lease_token=null,lease_until=null,updated_at=now() where id=job.id;
      continue;
    end if;
    select * into n from public.notifications where id=job.notification_id;
    select * into account from auth.users where id=job.user_id;
    select * into settings from public.notification_settings where user_id=job.user_id;
    if not coalesce(settings.email_enabled,false)
      or not (select recipient_allowlist is null or job.user_id=any(recipient_allowlist) from private.email_delivery_config where id)
      or coalesce(settings.email_prefs->n.type,'true'::jsonb)<>'true'::jsonb
      or account.email_confirmed_at is null or account.deleted_at is not null
      or account.banned_until>now() or lower(account.email) is distinct from job.recipient_email
      or not private.email_origin_access(job.user_id,n.source_task_id,n.type,n.link)
      or not private.email_enrollment_access(job.user_id,n.type,n.source_section_id,n.source_student_id)
      or not private.email_reminder_current(n.type,n.link,n.source_task_id,job.source_deadline)
      or (n.user_id is null and not exists(select 1 from public.profiles p where p.id=job.user_id and
        (n.audience='all' or (n.audience='students' and p.role='student') or (n.audience='instructors' and p.role='instructor'))))
      or exists(select 1 from private.email_suppressions s where s.user_id=job.user_id and s.address_key=job.recipient_key)
    then
      update private.email_deliveries set status='cancelled',lease_token=null,lease_until=null,updated_at=now() where id=job.id;
      continue;
    end if;
    select s.token into token from private.email_subscriptions s where s.user_id=job.user_id;
    if token is null then
      update private.email_deliveries set status='cancelled',updated_at=now() where id=job.id; continue;
    end if;
    update private.email_deliveries set
      payload=coalesce(payload,jsonb_build_object('to',recipient_email,'title',n.title,
        'message',n.message,'link',n.link,'created_at',n.created_at,'unsubscribe_token',token)),
      status='processing',lease_token=gen_random_uuid(),authorized_lease=null,lease_until=now()+interval '5 minutes',
      attempts=attempts+1,updated_at=now()
    where id=job.id returning * into job;
    result:=result||jsonb_build_array(jsonb_build_object('id',job.id,'lease_token',job.lease_token,
      'attempts',job.attempts,'payload',job.payload));
  end loop;
  if jsonb_array_length(result)>0 then
    update private.email_delivery_config set next_batch_at=now()+interval '10 seconds' where id;
  end if;
  return result;
end $$;

create function public.authorize_email_delivery(p_id uuid,p_lease uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare job private.email_deliveries%rowtype; allowed boolean;
begin
  select * into job from private.email_deliveries where id=p_id and lease_token=p_lease
    and status='processing' and lease_until>now() and expires_at>now() for update;
  if not found then return false; end if;
  select exists(select 1 from public.notifications n
    join public.notification_settings s on s.user_id=job.user_id
    join auth.users u on u.id=job.user_id
    join public.profiles p on p.id=u.id
    where n.id=job.notification_id and s.email_enabled
      and coalesce(s.email_prefs->n.type,'true'::jsonb)='true'::jsonb
      and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until<=now())
      and lower(u.email)=job.recipient_email
      and (n.user_id=job.user_id or (n.user_id is null and
        (n.audience='all' or (n.audience='students' and p.role='student') or (n.audience='instructors' and p.role='instructor'))))
      and private.email_origin_access(job.user_id,n.source_task_id,n.type,n.link)
      and private.email_enrollment_access(job.user_id,n.type,n.source_section_id,n.source_student_id)
      and private.email_reminder_current(n.type,n.link,n.source_task_id,job.source_deadline)
      and not exists(select 1 from private.email_suppressions x where x.user_id=u.id and x.address_key=job.recipient_key))
      and (select enabled from private.email_delivery_config where id)
      and (select recipient_allowlist is null or job.user_id=any(recipient_allowlist) from private.email_delivery_config where id)
    into allowed;
  if not allowed then
    update private.email_deliveries set status='cancelled',lease_token=null,lease_until=null,updated_at=now() where id=job.id;
  else
    -- An atomic provider-wide slot, including overlapping slow batches. Jobs
    -- that miss it have not called the provider and must not burn an attempt.
    update private.email_send_budget set next_send_at=clock_timestamp()+interval '600 milliseconds'
      where id and next_send_at<=clock_timestamp();
    if not found then
      update private.email_deliveries set status='retry',lease_token=null,lease_until=null,
        attempts=greatest(0,attempts-1),
        next_attempt_at=(select next_send_at from private.email_send_budget where id),updated_at=now()
        where id=job.id;
      return false;
    end if;
    -- Preserve correlation if opt-out/pause cancels a provider request that has
    -- already started. This marker never authorizes another attempt.
    update private.email_deliveries set authorized_lease=p_lease where id=job.id;
  end if;
  return allowed;
end $$;

create function private.email_apply_events(p_provider_id text) returns void
language plpgsql security definer set search_path='' as $$
declare job private.email_deliveries%rowtype; outcome text;
begin
  select * into job from private.email_deliveries where provider_id=p_provider_id for update;
  if not found then return; end if;
  select kind into outcome from private.email_provider_events where provider_id=p_provider_id
    order by case kind when 'complained' then 4 when 'bounced' then 3 when 'delivered' then 2 else 1 end desc limit 1;
  if outcome is null then return; end if;
  update private.email_deliveries set status=outcome,updated_at=now() where id=job.id;
  if outcome in ('bounced','complained') then
    insert into private.email_suppressions(user_id,address_key,reason) values(job.user_id,job.recipient_key,outcome)
      on conflict(user_id,address_key) do update set reason=excluded.reason;
    update private.email_deliveries set status='cancelled',lease_token=null,lease_until=null,updated_at=now()
      where user_id=job.user_id and recipient_key=job.recipient_key and status in ('pending','retry','processing');
  end if;
end $$;

create function public.finish_email_delivery(p_id uuid,p_lease uuid,p_result text,
  p_provider_id text default null,p_retry_seconds integer default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare job private.email_deliveries%rowtype;
begin
  if p_result not in ('accepted','retry','failed') then raise exception 'Invalid delivery result'; end if;
  if p_result='accepted' and p_provider_id is not null then
    perform pg_advisory_xact_lock(hashtextextended('email-provider:'||p_provider_id,0));
  end if;
  select * into job from private.email_deliveries where id=p_id and (
    (lease_token=p_lease and status='processing' and lease_until>now())
    or (p_result='accepted' and status='cancelled' and authorized_lease=p_lease)
    or (p_result='accepted' and provider_id=p_provider_id
      and status in ('delivered','bounced','complained','failed')
      and (lease_token=p_lease or authorized_lease=p_lease))
  ) for update;
  if not found then return false; end if;
  if p_result='accepted' and (p_provider_id is null or length(p_provider_id)>128 or length(p_provider_id)=0) then raise exception 'Provider ID required'; end if;
  update private.email_deliveries set status=case when p_result='retry' and
      (expires_at<=now()+make_interval(secs=>greatest(1,coalesce(p_retry_seconds,60))) or attempts>=8) then 'expired' else p_result end,
    provider_id=case when p_result='accepted' then p_provider_id else provider_id end,
    next_attempt_at=case when p_result='retry' then now()+make_interval(secs=>greatest(1,least(coalesce(p_retry_seconds,60),86400))) else next_attempt_at end,
    lease_token=null,authorized_lease=null,lease_until=null,updated_at=now() where id=job.id;
  if p_result='accepted' then perform private.email_apply_events(p_provider_id); end if;
  return true;
end $$;

create function public.record_email_provider_event(p_event_id text,p_provider_id text,p_kind text,p_delivery_id uuid default null) returns boolean
language plpgsql security definer set search_path='' as $$ begin
  if p_kind not in ('delivered','bounced','complained','failed') or p_kind is null
    or p_event_id is null or length(p_event_id) not between 1 and 128
    or p_provider_id is null or length(p_provider_id) not between 1 and 128 then raise exception 'Invalid provider event'; end if;
  perform pg_advisory_xact_lock(hashtextextended('email-provider:'||p_provider_id,0));
  -- Signed provider tags carry the immutable outbox ID even if HTTP acceptance
  -- was lost and opt-out cancelled retries. Never rely on an email address.
  if p_delivery_id is not null then
    update private.email_deliveries set provider_id=p_provider_id
      where id=p_delivery_id and provider_id is null and attempts>0;
  end if;
  insert into private.email_provider_events(event_id,provider_id,kind) values(p_event_id,p_provider_id,p_kind)
    on conflict(event_id) do nothing;
  perform private.email_apply_events(p_provider_id);
  return true;
end $$;

create function public.unsubscribe_notification_email(p_token uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare who uuid;
begin
  select user_id into who from private.email_subscriptions where token=p_token;
  if who is not null then
    update public.notification_settings set email_enabled=false,updated_at=now() where user_id=who;
    update private.email_deliveries set status='cancelled',lease_token=null,lease_until=null,updated_at=now()
      where user_id=who and status in ('pending','retry','processing');
  end if;
  return true;
end $$;

revoke all on function private.email_types(),private.email_address_key(text),private.email_housekeeping(),private.email_can_access(uuid,text),private.email_origin_access(uuid,uuid,text,text),private.email_enrollment_access(uuid,text,uuid,uuid),private.email_reminder_current(text,text,uuid,timestamptz),private.wake_email_worker(),
  private.email_enqueue(),private.email_pause(),private.email_apply_events(text) from public,anon,authenticated;
revoke all on function public.get_email_notification_settings(),public.set_email_notification_preference(boolean,text),
  public.claim_email_deliveries(integer),public.finish_email_delivery(uuid,uuid,text,text,integer),
  public.authorize_email_delivery(uuid,uuid),
  public.record_email_provider_event(text,text,text,uuid),public.unsubscribe_notification_email(uuid) from public,anon,authenticated;
grant execute on function public.get_email_notification_settings(),public.set_email_notification_preference(boolean,text) to authenticated;
grant execute on function public.claim_email_deliveries(integer),public.authorize_email_delivery(uuid,uuid),public.finish_email_delivery(uuid,uuid,text,text,integer),
  public.record_email_provider_event(text,text,text,uuid) to service_role;
grant execute on function public.unsubscribe_notification_email(uuid) to anon,authenticated,service_role;
