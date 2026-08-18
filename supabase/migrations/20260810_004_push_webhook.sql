-- Wires new `notifications` rows to the send-push Edge Function so any
-- notification (trigger-inserted, admin broadcast, or the due-date reminder
-- job above) can fan out to Web Push. Implemented as a tracked pg_net
-- trigger rather than a Dashboard-configured Database Webhook, since the
-- latter isn't captured in migrations and this project's convention is
-- migrations-only. Secrets live in Vault (never hardcoded in SQL), matching
-- the pattern already established in 20260726_001 for profile PII.
create extension if not exists pg_net;

do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'devsched_vapid_private_key') then
    perform vault.create_secret(
      'vTkBuywiP3OC93jX4BeVRbHjEtGPMlzDNc3PTlGFBZo',
      'devsched_vapid_private_key',
      'VAPID private key for Web Push (send-push Edge Function only)'
    );
  end if;

  if not exists (select 1 from vault.decrypted_secrets where name = 'devsched_vapid_public_key') then
    perform vault.create_secret(
      'BJ9Psq3CZoqt8dt5esDS98LTpfC3fgfWA-viy62AtTIcY3Mbzr5nfO2-9Y0A99a_ntilyBPGeIEwK_YjXFXPd0c',
      'devsched_vapid_public_key',
      'VAPID public key for Web Push (must match VITE_VAPID_PUBLIC_KEY)'
    );
  end if;

  if not exists (select 1 from vault.decrypted_secrets where name = 'devsched_push_webhook_secret') then
    perform vault.create_secret(
      '_tV8QVOtcHAcAh356wXVcM1i74vNpHKw1nL05XlpDgM',
      'devsched_push_webhook_secret',
      'Shared secret sent as X-Webhook-Secret so send-push can verify calls came from this trigger'
    );
  end if;
end $$;

create or replace function private.push_webhook_secret()
returns text
language sql
security definer
set search_path = vault, pg_temp
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = 'devsched_push_webhook_secret'
  order by updated_at desc
  limit 1;
$$;

revoke all on function private.push_webhook_secret() from public, anon, authenticated;

create or replace function private.notify_push_webhook()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  perform net.http_post(
    url := 'https://iklqdixtskocmvvqfxnb.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Webhook-Secret', private.push_webhook_secret()
    ),
    body := jsonb_build_object(
      'type', TG_OP,
      'table', TG_TABLE_NAME,
      'record', row_to_json(NEW)
    )
  );
  return NEW;
end;
$$;

revoke all on function private.notify_push_webhook() from public, anon, authenticated;

create trigger notifications_push_webhook
  after insert on public.notifications
  for each row execute function private.notify_push_webhook();
