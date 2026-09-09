drop policy if exists "Users can update own tasks" on public.tasks;

create policy "Users can update own tasks"
  on public.tasks
  for update
  to authenticated
  using (
    created_by = (select auth.uid())
    or assigned_to = (select auth.uid())
  )
  with check (
    created_by = (select auth.uid())
    or assigned_to = (select auth.uid())
  );
