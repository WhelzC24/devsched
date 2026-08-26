-- Expose `profiles.avatar_url` through the profile decryption RPCs.
--
-- The app never reads `public.profiles` directly — every profile lookup goes through
-- these three SECURITY DEFINER functions, which decrypt the PII columns. `avatar_url`
-- was therefore invisible to the client even though the column has existed all along.
--
-- `avatar_url` is deliberately NOT encrypted. It is either a public storage URL or a
-- provider CDN URL; there is no plaintext to protect, and encrypting it would mean a
-- decrypt call on every roster row for no privacy gain.
--
-- Changing a `RETURNS TABLE` signature requires a drop rather than a replace, so the
-- functions are dropped in dependency order (get_current_* wraps get_profiles_*) and
-- recreated. Grants do not survive a drop, so they are reapplied verbatim: EXECUTE for
-- `authenticated` and `service_role`, with PUBLIC revoked. `anon` is intentionally
-- absent — an unauthenticated visitor has no business decrypting profiles.

drop function if exists public.get_current_profile_decrypted();
drop function if exists public.get_profiles_decrypted(uuid[]);
drop function if exists public.get_admin_profiles_decrypted();

create function public.get_profiles_decrypted(profile_ids uuid[])
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  student_id text,
  department text,
  year_level text,
  onboarding_completed boolean,
  created_at timestamp with time zone,
  avatar_url text
)
language sql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
  select
    p.id,
    private.decrypt_profile_value(p.full_name_encrypted) as full_name,
    private.decrypt_profile_value(p.email_encrypted) as email,
    p.role,
    private.decrypt_profile_value(p.student_id_encrypted) as student_id,
    private.decrypt_profile_value(p.department_encrypted) as department,
    private.decrypt_profile_value(p.year_level_encrypted) as year_level,
    p.onboarding_completed,
    p.created_at,
    p.avatar_url
  from public.profiles p
  where p.id = any(profile_ids)
    and auth.role() = 'authenticated';
$function$;

create function public.get_current_profile_decrypted()
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  student_id text,
  department text,
  year_level text,
  onboarding_completed boolean,
  created_at timestamp with time zone,
  avatar_url text
)
language sql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
  select *
  from public.get_profiles_decrypted(array[auth.uid()]);
$function$;

create function public.get_admin_profiles_decrypted()
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  student_id text,
  department text,
  year_level text,
  onboarding_completed boolean,
  created_at timestamp with time zone,
  avatar_url text
)
language sql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
  select
    p.id,
    private.decrypt_profile_value(p.full_name_encrypted) as full_name,
    private.decrypt_profile_value(p.email_encrypted) as email,
    p.role,
    private.decrypt_profile_value(p.student_id_encrypted) as student_id,
    private.decrypt_profile_value(p.department_encrypted) as department,
    private.decrypt_profile_value(p.year_level_encrypted) as year_level,
    p.onboarding_completed,
    p.created_at,
    p.avatar_url
  from public.profiles p
  where exists (
    select 1 from public.profiles current_profile
    where current_profile.id = auth.uid()
      and current_profile.role = 'admin'
  )
  order by private.decrypt_profile_value(p.full_name_encrypted) nulls last;
$function$;

-- `revoke ... from public` is not sufficient on its own. Supabase ships a default
-- privilege rule granting EXECUTE on new functions in `public` to anon, authenticated
-- and service_role, and a named role's grant is not covered by revoking from PUBLIC.
-- Recreating these functions therefore silently handed `anon` EXECUTE, which the
-- originals did not have — so `anon` is revoked explicitly. The function bodies would
-- have returned nothing to an anonymous caller anyway (`auth.role() = 'authenticated'`
-- and the admin check both fail with a null uid), but the grant itself should not exist.
revoke all on function public.get_profiles_decrypted(uuid[]) from public, anon;
revoke all on function public.get_current_profile_decrypted() from public, anon;
revoke all on function public.get_admin_profiles_decrypted() from public, anon;

grant execute on function public.get_profiles_decrypted(uuid[]) to authenticated, service_role;
grant execute on function public.get_current_profile_decrypted() to authenticated, service_role;
grant execute on function public.get_admin_profiles_decrypted() to authenticated, service_role;
