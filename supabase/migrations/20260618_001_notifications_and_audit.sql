-- =============================================
-- Notifications + Audit Logs + Realtime
-- =============================================

-- =============================================
-- 1. NOTIFICATIONS TABLE
-- Store all user notifications with realtime
-- =============================================
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  type text not null check (type = any (array[
    'task_assigned',
    'task_completed',
    'task_due_soon',
    'project_update',
    'new_enrollment',
    'new_event',
    'system_alert',
    'urgent_admin',
    'info'
  ])),
  title text not null,
  message text not null default '',
  link text, -- optional deep-link e.g. '/tasks?id=xxx'
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Index for fast unread queries per user
create index if not exists idx_notifications_user_unread
  on notifications (user_id, read, created_at desc);

-- Enable Realtime for notifications
alter publication supabase_realtime add table notifications;

-- =============================================
-- 2. AUDIT LOGS TABLE
-- Tracks login/logout/suspicious events
-- =============================================
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete set null,
  email text,
  event_type text not null check (event_type = any (array[
    'login',
    'logout',
    'failed_login',
    'suspicious_login'
  ])),
  ip_address text,
  user_agent text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created
  on audit_logs (created_at desc);

create index if not exists idx_audit_logs_user
  on audit_logs (user_id, created_at desc);

create index if not exists idx_audit_logs_event
  on audit_logs (event_type, created_at desc);

-- =============================================
-- 3. AUTO-NOTIFICATION TRIGGER: Task assigned
-- =============================================
create or replace function notify_task_assigned()
returns trigger as $$
begin
  if new.assigned_to is not null and new.assigned_to != coalesce(old.assigned_to, '00000000-0000-0000-0000-000000000000'::uuid) then
    insert into notifications (user_id, type, title, message, link)
    values (
      new.assigned_to,
      'task_assigned',
      'New Task Assigned',
      format('You have been assigned: %s', new.title),
      '/tasks'
    );
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_notify_task_assigned on tasks;
create trigger trg_notify_task_assigned
  after insert or update of assigned_to on tasks
  for each row execute function notify_task_assigned();

-- =============================================
-- 4. AUTO-NOTIFICATION TRIGGER: New enrollment
-- (notifies instructor)
-- =============================================
create or replace function notify_new_enrollment()
returns trigger as $$
declare
  v_instructor_id uuid;
  v_student_name text;
begin
  -- Get instructor for this section
  select instructor_id into v_instructor_id
  from course_sections where id = new.section_id;

  -- Get student name
  select full_name into v_student_name
  from profiles where id = new.student_id;

  if v_instructor_id is not null then
    insert into notifications (user_id, type, title, message, link)
    values (
      v_instructor_id,
      'new_enrollment',
      'New Student Enrolled',
      format('%s has been enrolled in your section', coalesce(v_student_name, 'A student')),
      '/instructor-dashboard?tab=students'
    );
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_notify_new_enrollment on enrollments;
create trigger trg_notify_new_enrollment
  after insert on enrollments
  for each row execute function notify_new_enrollment();

-- =============================================
-- 5. AUTO-NOTIFICATION TRIGGER: Task completed
-- (notifies project creator if different)
-- =============================================
create or replace function notify_task_completed()
returns trigger as $$
declare
  v_project_owner uuid;
begin
  if new.status = 'completed' and (old is null or old.status != 'completed') then
    -- If task has a project, notify the project owner
    if new.project_id is not null then
      select created_by into v_project_owner
      from projects where id = new.project_id;

      if v_project_owner is not null and v_project_owner != new.created_by then
        insert into notifications (user_id, type, title, message, link)
        values (
          v_project_owner,
          'task_completed',
          'Task Completed',
          format('Task "%s" has been marked completed', new.title),
          '/tasks'
        );
      end if;
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_notify_task_completed on tasks;
create trigger trg_notify_task_completed
  after update of status on tasks
  for each row execute function notify_task_completed();

-- =============================================
-- 6. AUTO-NOTIFICATION TRIGGER: New institutional
-- event (notifies admin-specified role users)
-- =============================================
create or replace function notify_new_event()
returns trigger as $$
begin
  -- Notify admin about new events
  insert into notifications (user_id, type, title, message, link)
  select
    p.id,
    'new_event',
    'New Event: ' || new.title,
    format('A new %s event has been added: %s', new.event_type, new.title),
    '/calendar'
  from profiles p
  where p.role = 'admin'
    and p.id != coalesce(new.created_by, '00000000-0000-0000-0000-000000000000'::uuid);

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_notify_new_event on institutional_events;
create trigger trg_notify_new_event
  after insert on institutional_events
  for each row execute function notify_new_event();

-- =============================================
-- 7. RLS for notifications
-- =============================================
alter table notifications enable row level security;

drop policy if exists "Users can view own notifications" on notifications;
create policy "Users can view own notifications"
  on notifications for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users can update own notifications" on notifications;
create policy "Users can update own notifications"
  on notifications for update to authenticated
  using (user_id = auth.uid());

-- Allow service_role to insert (from triggers)
drop policy if exists "Service can insert notifications" on notifications;
create policy "Service can insert notifications"
  on notifications for insert to authenticated
  with check (true);

-- Allow system/service_role to insert (for triggers that run as definer)
-- The trigger runs as security definer, so it bypasses RLS. But we need
-- to let the API insert too if needed. Using authenticated with check(true)
-- since trigger functions run as the table owner and bypass RLS anyway.

-- =============================================
-- 8. RLS for audit_logs
-- =============================================
alter table audit_logs enable row level security;

drop policy if exists "Users can view own audit logs" on audit_logs;
create policy "Users can view own audit logs"
  on audit_logs for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Admins can view all audit logs" on audit_logs;
create policy "Admins can view all audit logs"
  on audit_logs for select to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

drop policy if exists "Authenticated users can insert audit logs" on audit_logs;
create policy "Authenticated users can insert audit logs"
  on audit_logs for insert to authenticated
  with check (true);
