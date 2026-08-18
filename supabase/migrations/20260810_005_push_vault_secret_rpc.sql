-- vault.decrypted_secrets isn't reachable from the send-push Edge Function via
-- supabase-js (only the `public` schema is exposed over PostgREST), so this
-- SECURITY DEFINER RPC bridges the gap. Locked down to service_role only:
-- it returns raw secret values (VAPID private key, webhook shared secret),
-- so anon/authenticated must never be able to call it.
create or replace function public.get_push_vault_secret(secret_name text)
returns text
language sql
stable
security definer
set search_path = public, vault
as $$
  select decrypted_secret
  from vault.decrypted_secrets
  where name = secret_name
  order by updated_at desc
  limit 1;
$$;

revoke all on function public.get_push_vault_secret(text) from public, anon, authenticated;
grant execute on function public.get_push_vault_secret(text) to service_role;
