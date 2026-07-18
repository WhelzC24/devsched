-- =============================================
-- Broadcast Announcements Support
-- =============================================
-- Makes user_id nullable for broadcast notifications,
-- adds audience tracking column, drops restrictive
-- type CHECK constraint so broadcast types work,
-- and adds RLS for admin broadcast viewing.

-- 1. Make user_id nullable (broadcasts have no specific user)
alter table notifications alter column user_id drop not null;

-- 2. Drop the type CHECK constraint — the app already
--    uses custom types ('project_alert', 'feedback', etc.)
--    that aren't in the original enum. Types are validated
--    at the application layer.
alter table notifications drop constraint if exists notifications_type_check;

-- 3. Add audience column for broadcast tracking
--    Values: 'all', 'students', 'instructors', or null (for per-user notifications)
alter table notifications add column if not exists audience text;

-- 4. Add RLS policy so admins can view broadcast notifications
--    (user_id IS NULL = broadcast). This powers the admin
--    Broadcast History list.
drop policy if exists "Admins can view broadcast notifications" on notifications;
create policy "Admins can view broadcast notifications"
  on notifications for select to authenticated
  using (
    user_id is null
    and exists (select 1 from profiles where id = auth.uid() and role = 'admin')
  );
