-- Fix RLS infinite recursion on project_members
-- The issue: the project_members SELECT policy self-references, causing infinite recursion
-- Also affects projects and tasks policies that subquery project_members
--
-- Fix: create a security definer function that bypasses RLS to check membership safely

-- Step 1: Create a security definer function to check project membership
-- This runs with the privileges of the role that created it (typically the table owner),
-- bypassing RLS to prevent infinite recursion
create or replace function public.member_of(project_id uuid, user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from project_members pm
    where pm.project_id = member_of.project_id
      and pm.user_id = member_of.user_id
  );
$$;

-- Grant usage so authenticated users can call the function
grant execute on function public.member_of(uuid, uuid) to authenticated, anon;

-- Step 2: Fix project_members SELECT policy — use the security definer function
drop policy if exists "project members are viewable by project members" on project_members;

create policy "project members are viewable by project members"
on project_members for select
to authenticated
using (
  user_id = auth.uid()
  or public.member_of(project_id, auth.uid())
);

-- Step 3: Fix projects SELECT policy — avoid subquery that triggers RLS on project_members
drop policy if exists "users can view projects they created or are members of" on projects;

create policy "users can view projects they created or are members of"
on projects for select
to authenticated
using (
  created_by = auth.uid()
  or public.member_of(id, auth.uid())
);

-- Step 4: Fix tasks SELECT policy — same fix for the project_members subquery
drop policy if exists "users can view own tasks or assigned" on tasks;

create policy "users can view own tasks or assigned"
on tasks for select
to authenticated
using (
  created_by = auth.uid()
  or assigned_to = auth.uid()
  or public.member_of(project_id, auth.uid())
);
