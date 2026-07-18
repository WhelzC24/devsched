-- Per-user read tracking for broadcast notifications.
-- Broadcasts (user_id IS NULL) are shared rows; we cannot mark them
-- read in the notifications table without affecting all users.
-- This junction table tracks which user has read which notification.

create table if not exists notification_reads (
  notification_id uuid references notifications(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (notification_id, user_id)
);

-- RLS: users can only see/insert their own read records
alter table notification_reads enable row level security;

drop policy if exists "Users can view own notification reads" on notification_reads;
create policy "Users can view own notification reads"
  on notification_reads for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users can insert own notification reads" on notification_reads;
create policy "Users can insert own notification reads"
  on notification_reads for insert to authenticated
  with check (user_id = auth.uid());
