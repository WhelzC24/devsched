drop policy if exists "Admins can delete institutional events" on public.institutional_events;

create policy "Admins can delete institutional events"
  on public.institutional_events
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'admin'
    )
  );
