-- Due-date reminders: task_due_soon has existed as a NotificationType since
-- 20260618_001 but nothing has ever created one. This adds the missing
-- deterministic (time-window, not predictive) reminder logic, scheduled via
-- pg_cron every 15 minutes, with per-task-per-stage dedup so each of the two
-- reminders (24h-before, 1h-before) fires at most once.
create extension if not exists pg_cron;

create schema if not exists private;

create table private.task_reminder_log (
  task_id uuid not null references public.tasks(id) on delete cascade,
  stage text not null check (stage in ('24h', '1h')),
  sent_at timestamptz not null default now(),
  primary key (task_id, stage)
);

-- Internal-only: never callable by app roles, only by cron. Mirrors the
-- lockdown pattern already used for private.profile_pii_key() etc. in
-- 20260726_001 (pinned search_path, revoked from public/anon/authenticated).
create or replace function private.check_due_date_reminders()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- 24-hours-before reminder
  insert into public.notifications (user_id, type, title, message, link)
  select
    t.assigned_to,
    'task_due_soon',
    'Due tomorrow: ' || t.title,
    'This task is due in about 24 hours.',
    '/tasks?task=' || t.id
  from public.tasks t
  where t.assigned_to is not null
    and t.status not in ('completed', 'cancelled')
    and t.due_date between now() + interval '23 hours 50 minutes' and now() + interval '24 hours 10 minutes'
    and not exists (
      select 1 from private.task_reminder_log l where l.task_id = t.id and l.stage = '24h'
    );

  insert into private.task_reminder_log (task_id, stage)
  select t.id, '24h'
  from public.tasks t
  where t.assigned_to is not null
    and t.status not in ('completed', 'cancelled')
    and t.due_date between now() + interval '23 hours 50 minutes' and now() + interval '24 hours 10 minutes'
    and not exists (
      select 1 from private.task_reminder_log l where l.task_id = t.id and l.stage = '24h'
    );

  -- 1-hour-before reminder
  insert into public.notifications (user_id, type, title, message, link)
  select
    t.assigned_to,
    'task_due_soon',
    'Due soon: ' || t.title,
    'This task is due in about 1 hour.',
    '/tasks?task=' || t.id
  from public.tasks t
  where t.assigned_to is not null
    and t.status not in ('completed', 'cancelled')
    and t.due_date between now() + interval '50 minutes' and now() + interval '1 hour 10 minutes'
    and not exists (
      select 1 from private.task_reminder_log l where l.task_id = t.id and l.stage = '1h'
    );

  insert into private.task_reminder_log (task_id, stage)
  select t.id, '1h'
  from public.tasks t
  where t.assigned_to is not null
    and t.status not in ('completed', 'cancelled')
    and t.due_date between now() + interval '50 minutes' and now() + interval '1 hour 10 minutes'
    and not exists (
      select 1 from private.task_reminder_log l where l.task_id = t.id and l.stage = '1h'
    );
end;
$$;

revoke all on function private.check_due_date_reminders() from public, anon, authenticated;

select cron.schedule(
  'devsched-due-date-reminders',
  '*/15 * * * *',
  $$select private.check_due_date_reminders()$$
);
