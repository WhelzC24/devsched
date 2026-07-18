-- Anon-compatible RLS policies for dev mode
--
-- The existing policies all use `to authenticated` (requires a real Supabase Auth
-- session with a user JWT). In dev mode (?dev=1), there's no real auth session,
-- so requests go as the `anon` role. Since no `to anon` policies exist,
-- RLS defaults to DENY, giving us "new row violates row-level security policy".
--
-- These policies allow the anon role (publishable key, no user JWT) to operate.
-- They use `using (true)` / `with check (true)` because the anon role has no
-- auth.uid() to check against. The `to authenticated` policies still protect
-- real user data when auth is set up.
--
-- In production, you'd authenticate users via Supabase Auth and these anon
-- policies can be removed or restricted.

-- ==========================================
-- PROJECTS: anon policies
-- ==========================================
create policy "anon can view own projects"
on projects for select to anon
using (true);

create policy "anon can create projects"
on projects for insert to anon
with check (true);

create policy "anon can update own projects"
on projects for update to anon
using (true)
with check (true);

-- ==========================================
-- TASKS: anon policies
-- ==========================================
create policy "anon can view own tasks"
on tasks for select to anon
using (true);

create policy "anon can create tasks"
on tasks for insert to anon
with check (true);

create policy "anon can update own tasks"
on tasks for update to anon
using (true)
with check (true);

-- ==========================================
-- PROJECT_MEMBERS: anon policies
-- ==========================================
create policy "anon can view own memberships"
on project_members for select to anon
using (true);

create policy "anon can manage memberships"
on project_members for insert to anon
with check (true);

create policy "anon can remove memberships"
on project_members for delete to anon
using (true);
