drop policy if exists "Project managers can add members" on public.project_members;
drop policy if exists "Project managers can update member roles" on public.project_members;

create policy "Project managers can add members"
on public.project_members
for insert
with check (
  private.can_manage_project(project_id)
  and (
    coalesce(role, 'member') <> 'manager'
    or exists (
      select 1
      from public.profiles p
      where p.id = project_members.user_id
        and p.role = 'student'
    )
  )
);

create policy "Project managers can update member roles"
on public.project_members
for update
using (private.can_manage_project(project_id))
with check (
  private.can_manage_project(project_id)
  and (
    coalesce(role, 'member') <> 'manager'
    or exists (
      select 1
      from public.profiles p
      where p.id = project_members.user_id
        and p.role = 'student'
    )
  )
);
