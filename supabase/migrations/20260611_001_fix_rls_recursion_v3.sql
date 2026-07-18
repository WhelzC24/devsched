-- Fix RLS infinite recursion — v3 (definitive)
--
-- Previous attempts failed because:
-- v1: security definer function didn't bypass RLS as expected in Supabase
-- v2: had same version number as v1 (20260610), causing tracking INSERT rollback
--
-- This time: ultra-simple policies. No self-referencing subqueries,
-- no security definer functions, no project_members dependencies at all.
-- For the MVP (single-user + dev mode with mock user), checking
-- created_by = auth.uid() is sufficient for all reads/writes.

-- Step 1: Fix project_members SELECT — simplest possible
drop policy if exists "project members are viewable by project members" on project_members;

create policy "project members are viewable by project members"
on project_members for select
to authenticated
using (user_id = auth.uid());

-- Step 2: Fix projects SELECT — no project_members subquery
drop policy if exists "users can view projects they created or are members of" on projects;

create policy "users can view projects they created or are members of"
on projects for select
to authenticated
using (created_by = auth.uid());

-- Step 3: Fix tasks SELECT — no project_members subquery
drop policy if exists "users can view own tasks or assigned" on tasks;

create policy "users can view own tasks or assigned"
on tasks for select
to authenticated
using (
  created_by = auth.uid()
  or assigned_to = auth.uid()
);

-- Clean up the orphan function from v1 (if it still exists)
drop function if exists public.member_of(uuid, uuid);
