-- The later broadcast-read migration allowed every authenticated user to see
-- every shared notification. Keep broadcasts shared, but expose each audience
-- only to its matching role; administrators retain broadcast-history access.
drop policy if exists "Users can view own notifications" on public.notifications;

create policy "Users can view own notifications"
  on public.notifications
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (
      user_id is null
      and (
        exists (
          select 1
          from public.profiles
          where id = (select auth.uid())
            and role = 'admin'
        )
        or audience = 'all'
        or (
          audience = 'students'
          and exists (
            select 1
            from public.profiles
            where id = (select auth.uid())
              and role = 'student'
          )
        )
        or (
          audience = 'instructors'
          and exists (
            select 1
            from public.profiles
            where id = (select auth.uid())
              and role = 'instructor'
          )
        )
      )
    )
  );
