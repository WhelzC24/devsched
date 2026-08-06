-- Remove stale duplicate profile RLS policies and excess anon grants.
--
-- 20260605_001_auth_schema.sql created public-role policies on public.profiles
-- ("users can update their own profile", "users can insert their own profile")
-- that 20260616_001_schema_cleanup.sql later superseded with properly scoped
-- `authenticated`-only equivalents ("Users can update own profile") without
-- dropping the originals, leaving functionally-duplicate permissive policies
-- flagged by the Supabase performance advisor (multiple_permissive_policies).
--
-- 20260729_001_restrict_profile_grants.sql revoked-then-granted privileges for
-- `authenticated` but only granted (never revoked) for `anon`, so `anon` kept
-- its original DELETE/INSERT/UPDATE/TRUNCATE/REFERENCES/TRIGGER privileges on
-- profiles from the schema's default grants. RLS currently has no anon-scoped
-- policy for those commands, so this has no behavioral effect today, but it
-- leaves the door open if a future policy is accidentally added with a public
-- (unscoped) role. Tightened here to match the migration's own stated intent
-- of least-privilege (anon: select only).
--
-- NOTE: This migration intentionally does NOT touch "profiles are viewable by
-- everyone" (public-role, `using (true)`) or "Users can view own profile" --
-- see the accompanying report for why that pair needs a product decision, not
-- a silent drop.

drop policy if exists "users can update their own profile" on public.profiles;
drop policy if exists "users can insert their own profile" on public.profiles;

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

revoke all privileges on public.profiles from anon;
grant select on public.profiles to anon;
