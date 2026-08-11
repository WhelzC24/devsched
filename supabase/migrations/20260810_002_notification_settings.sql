-- Per-user notification preferences, kept in a dedicated own-row table
-- rather than columns on public.profiles: profiles' SELECT policy is
-- `to authenticated using (true)` (see 20260806_002), so any plain column
-- added there is readable by every authenticated user, not just its owner.
create table public.notification_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  push_enabled boolean not null default false,
  prefs jsonb not null default '{
    "task_assigned": true,
    "task_completed": true,
    "task_due_soon": true,
    "project_update": true,
    "new_enrollment": true,
    "new_event": true,
    "system_alert": true,
    "urgent_admin": true,
    "info": true,
    "announcement": true,
    "emergency": true,
    "holiday": true
  }'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.notification_settings enable row level security;

create policy "notification_settings_select_own"
  on public.notification_settings
  for select
  to authenticated
  using (user_id = auth.uid());

create policy "notification_settings_insert_own"
  on public.notification_settings
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "notification_settings_update_own"
  on public.notification_settings
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create or replace function public.touch_notification_settings_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger notification_settings_touch_updated_at
  before update on public.notification_settings
  for each row execute function public.touch_notification_settings_updated_at();
