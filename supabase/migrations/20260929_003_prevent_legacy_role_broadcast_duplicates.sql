-- Older PWA bundles attempted to fan a role-targeted announcement out as
-- personal rows before inserting its shared broadcast row. Notifications for
-- another user are system-generated, so only trusted database triggers and
-- service-role jobs may create them. This rejects the legacy client batch
-- atomically and prompts the administrator to refresh before resending.
drop policy if exists "Service can insert notifications" on public.notifications;

create policy "Users can create own notifications and admins can broadcast"
  on public.notifications
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    or (
      user_id is null
      and audience in ('all', 'students', 'instructors')
      and exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
          and role = 'admin'
      )
    )
  );
