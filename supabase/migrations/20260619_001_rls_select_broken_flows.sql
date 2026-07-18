-- =============================================
-- Fix RLS SELECT policies for core flows
-- =============================================
-- The 20260616 cleanup migration over-corrected: it removed
-- the "or assigned_to" / "or member" clauses from the SELECT
-- policies, which broke the assignment flow end-to-end.
--
-- Symptoms this fixes:
--   • Task assignee cannot see the task in their task list
--   • Project member cannot see the project in their project list
--   • Broadcast announcements (user_id IS NULL) are invisible
--     to the recipient's notification feed
--
-- Strategy: replace the creator-only SELECT policies with the
-- correct "creator OR related user" predicates. Keep UPDATE
-- and DELETE creator-only (those are correct — you can only
-- edit what you own).
-- =============================================


-- =============================================
-- 1. PROJECTS: members can see projects they're in
-- =============================================
drop policy if exists "Users can view own projects" on projects;
create policy "Users can view own projects"
  on projects for select to authenticated
  using (
    created_by = auth.uid()
    or id in (
      select project_id from project_members
      where user_id = auth.uid()
    )
  );

-- =============================================
-- 2. TASKS: assignees and project members can see
-- =============================================
drop policy if exists "Users can view own tasks" on tasks;
create policy "Users can view own tasks"
  on tasks for select to authenticated
  using (
    created_by = auth.uid()
    or assigned_to = auth.uid()
    or (
      project_id is not null
      and project_id in (
        select project_id from project_members
        where user_id = auth.uid()
      )
    )
  );

-- =============================================
-- 3. NOTIFICATIONS: include broadcasts
-- =============================================
-- The 20260618_002 broadcast support made user_id nullable
-- and added an admin-only broadcast policy, but the user-facing
-- SELECT policy was still user_id = auth.uid(). Users with
-- audience = 'all' broadcasts in their feed (user_id IS NULL)
-- were getting filtered out.
--
-- Fix: extend the user SELECT to also include broadcasts.
-- A user is targeted by a broadcast when:
--   • audience = 'all', OR
--   • audience = 'students' and the user is a student, OR
--   • audience = 'instructors' and the user is an instructor
drop policy if exists "Users can view own notifications" on notifications;
create policy "Users can view own notifications"
  on notifications for select to authenticated
  using (
    user_id = auth.uid()
    or (
      user_id is null
      and (
        audience = 'all'
        or (audience = 'students' and exists (
          select 1 from profiles where id = auth.uid() and role = 'student'
        ))
        or (audience = 'instructors' and exists (
          select 1 from profiles where id = auth.uid() and role = 'instructor'
        ))
      )
    )
  );

-- =============================================
-- 4. Add updated_at trigger on institutional_events
-- =============================================
-- The updated_at column exists but no trigger fires on update.
-- This is a small consistency fix so events reflect last-edit time.
create or replace function set_institutional_events_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists institutional_events_updated_at on institutional_events;
create trigger institutional_events_updated_at
  before update on institutional_events
  for each row execute function set_institutional_events_updated_at();
