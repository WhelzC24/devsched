-- Fix notification RLS: allow broadcast notifications (user_id IS NULL)
-- to be visible to and markable-as-read by any authenticated user.
-- Also seeds instructor-specific demo notifications.

-- 1. SELECT — let users see their own notifications AND broadcasts
drop policy if exists "Users can view own notifications" on notifications;
create policy "Users can view own notifications"
  on notifications for select to authenticated
  using (user_id = auth.uid() OR user_id IS NULL);

-- 2. UPDATE — let users mark their own AND broadcast notifications as read
drop policy if exists "Users can update own notifications" on notifications;
create policy "Users can update own notifications"
  on notifications for update to authenticated
  using (user_id = auth.uid() OR user_id IS NULL);

-- 3. Drop the admin-only broadcast policy (now redundant — covered by #1)
drop policy if exists "Admins can view broadcast notifications" on notifications;

-- 4. Seed instructor demo notifications so the instructor portal isn't empty
insert into notifications (user_id, type, title, message, link, audience)
select
  p.id,
  'new_enrollment',
  'Student Enrolled — DCIT 26',
  'Juan Dela Cruz has enrolled in your Intelligent Systems section.',
  '/instructor-dashboard?tab=students',
  null
from profiles p
where p.role = 'instructor'
  and not exists (
    select 1 from notifications n
    where n.user_id = p.id and n.title = 'Student Enrolled — DCIT 26'
  );

insert into notifications (user_id, type, title, message, link, audience)
select
  p.id,
  'project_update',
  'Project Submission — IS Lab Report',
  'A student submitted Lab Report 4 for review.',
  '/instructor-dashboard?tab=projects',
  null
from profiles p
where p.role = 'instructor'
  and not exists (
    select 1 from notifications n
    where n.user_id = p.id and n.title = 'Project Submission — IS Lab Report'
  );

insert into notifications (user_id, type, title, message, link, audience)
select
  p.id,
  'system_alert',
  'End of Semester Grading Due',
  'Please submit final grades for all sections by July 30, 2026.',
  '/instructor-dashboard?tab=assignments',
  null
from profiles p
where p.role = 'instructor'
  and not exists (
    select 1 from notifications n
    where n.user_id = p.id and n.title = 'End of Semester Grading Due'
  );
