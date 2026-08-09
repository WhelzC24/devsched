-- Close anon (unauthenticated) access to the profiles roster, and drop the now-
-- fully-redundant "Users can view own profile" policy once the broad policy is
-- properly scoped.
--
-- Re-verified severity before this fix: profiles.full_name/email/student_id/
-- department/year_level are permanently NULL (nulled by the
-- profiles_encrypt_pii_on_write trigger from
-- 20260726_001_encrypt_profile_pii_with_vault_key.sql) and the corresponding
-- *_encrypted columns are already column-level revoked from anon+authenticated
-- (only readable via the SECURITY DEFINER get_*_decrypted() RPCs, which bypass
-- RLS entirely). So "profiles are viewable by everyone" (role `public`,
-- `using (true)`) does NOT leak plaintext PII today -- but it does let
-- unauthenticated callers (anon) enumerate id/role/avatar_url/campus/
-- preferences/onboarding_completed/created_at for every user, which is still
-- unwanted and inconsistent with every other table in this schema (all other
-- permissive policies here are scoped `to authenticated`, never `public`).
--
-- The admin dashboard's cross-user row counts (OverviewTab.tsx, UsersTab.tsx --
-- `.from('profiles').select('role', {count:'exact', head:true})`) and every
-- name-lookup call site (Courses.tsx, CourseWorkspace.tsx, ProjectWorkspace.tsx,
-- Projects.tsx, admin/instructor tabs) already go through the SECURITY DEFINER
-- get_profiles_decrypted()/get_current_profile_decrypted()/
-- get_admin_profiles_decrypted() RPCs (src/lib/profilePii.ts), which bypass RLS
-- entirely -- they need no row-level SELECT policy on profiles at all. The
-- count queries just need row *visibility*, which staying `to authenticated`
-- (not `to public`) still fully provides.

drop policy if exists "profiles are viewable by everyone" on public.profiles;
create policy "profiles are viewable by everyone"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can view own profile" on public.profiles;
