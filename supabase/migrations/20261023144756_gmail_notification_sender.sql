-- Additive Gmail transport protection. This migration does not enable sending.
alter table private.email_deliveries add column gmail_cancelled_at timestamptz;
alter table private.email_deliveries drop constraint email_deliveries_status_check;
alter table private.email_deliveries add constraint email_deliveries_status_check check
  (status in ('pending','processing','retry','uncertain','accepted','delivered','bounced','complained','failed','cancelled','expired'));

-- Keep the budget even if a notification/account is deleted during its window.
create table private.gmail_send_attempts (
  lease_token uuid primary key,
  delivery_id uuid references private.email_deliveries(id) on delete set null,
  started_at timestamptz not null default clock_timestamp()
);
create index gmail_send_attempts_started on private.gmail_send_attempts(started_at);
alter table private.gmail_send_attempts enable row level security;
revoke all on private.gmail_send_attempts from public,anon,authenticated;

-- Existing cancellation functions intentionally retain in-flight correlation.
-- Remember revocation even when preferences/config are re-enabled before SMTP
-- returns, without erasing the evidence needed for an actual acceptance.
create function private.gmail_preferences_cancel() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  update private.email_deliveries d set gmail_cancelled_at=coalesce(gmail_cancelled_at,clock_timestamp())
    where d.user_id=new.user_id and d.status='uncertain' and
      (not new.email_enabled or exists(select 1 from public.notifications n where n.id=d.notification_id
        and coalesce(new.email_prefs->n.type,'true'::jsonb)<>'true'::jsonb));
  return new;
end $$;
create trigger gmail_preferences_cancel after update of email_enabled,email_prefs on public.notification_settings
  for each row execute function private.gmail_preferences_cancel();

create function private.gmail_config_cancel() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  update private.email_deliveries d set gmail_cancelled_at=coalesce(gmail_cancelled_at,clock_timestamp())
    where d.status='uncertain' and (not new.enabled or (new.recipient_allowlist is not null and not(d.user_id=any(new.recipient_allowlist))));
  return new;
end $$;
create trigger gmail_config_cancel after update of enabled,recipient_allowlist on private.email_delivery_config
  for each row execute function private.gmail_config_cancel();
revoke all on function private.gmail_preferences_cancel(),private.gmail_config_cancel() from public,anon,authenticated;

create function public.begin_gmail_email_delivery(p_id uuid,p_lease uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare oldest timestamptz;
begin
  -- Permission, address, opt-in, audience, expiry and pacing checks occur in
  -- the same transaction as the reservation, immediately before SMTP.
  if not public.authorize_email_delivery(p_id,p_lease) then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('gmail-send-budget',0));
  delete from private.gmail_send_attempts where started_at<clock_timestamp()-interval '30 days';
  if (select count(*) from private.gmail_send_attempts where started_at>clock_timestamp()-interval '24 hours')>=450 then
    select min(started_at) into oldest from private.gmail_send_attempts where started_at>clock_timestamp()-interval '24 hours';
    update private.email_deliveries set status='retry',lease_token=null,authorized_lease=null,lease_until=null,
      attempts=greatest(0,attempts-1),next_attempt_at=oldest+interval '24 hours 1 second',updated_at=now()
      where id=p_id;
    return false;
  end if;
  insert into private.gmail_send_attempts(lease_token,delivery_id) values(p_lease,p_id);
  -- Neither a slow acknowledgment nor a crashed worker may replay SMTP.
  -- The existing claim function deliberately does not claim uncertain rows.
  update private.email_deliveries set status='uncertain',updated_at=now() where id=p_id;
  return true;
end $$;

create function public.finish_gmail_email_delivery(p_id uuid,p_lease uuid,p_result text,
  p_provider_id text default null,p_retry_seconds integer default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare job private.email_deliveries%rowtype;
begin
  if p_result is null or p_result not in ('accepted','retry','failed','uncertain') then raise exception 'Invalid Gmail result'; end if;
  select * into job from private.email_deliveries where id=p_id and status='uncertain'
    and lease_token=p_lease and authorized_lease=p_lease for update;
  if not found then return false; end if;
  if p_result='uncertain' then
    update private.email_deliveries set lease_token=null,authorized_lease=null,lease_until=null,updated_at=now() where id=p_id;
    return true;
  end if;
  if p_result='retry' and (job.gmail_cancelled_at is not null or not (select enabled from private.email_delivery_config where id)
    or not coalesce((select email_enabled from public.notification_settings where user_id=job.user_id),false)) then
    update private.email_deliveries set status='cancelled',lease_token=null,authorized_lease=null,lease_until=null,updated_at=now() where id=p_id;
    return true;
  end if;
  -- An uncertain reservation is never reassigned. Allow its actual SMTP result
  -- to be persisted after lease expiry, but only with that original token.
  update private.email_deliveries set status='processing',lease_until=greatest(lease_until,now()+interval '1 minute') where id=p_id;
  return public.finish_email_delivery(p_id,p_lease,p_result,p_provider_id,p_retry_seconds);
end $$;

revoke all on function public.begin_gmail_email_delivery(uuid,uuid),public.finish_gmail_email_delivery(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.begin_gmail_email_delivery(uuid,uuid),public.finish_gmail_email_delivery(uuid,uuid,text,text,integer) to service_role;
