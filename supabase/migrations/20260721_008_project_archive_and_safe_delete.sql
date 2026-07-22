alter table public.projects
  add column if not exists archived_at timestamptz;

create index if not exists projects_archived_at_idx
  on public.projects (archived_at);

alter table public.tasks
  drop constraint if exists tasks_project_id_fkey;

alter table public.tasks
  add constraint tasks_project_id_fkey
  foreign key (project_id) references public.projects(id) on delete cascade;

drop policy if exists "Users can delete own projects" on public.projects;
create policy "Creators and admins can delete projects"
  on public.projects
  for delete
  to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );
