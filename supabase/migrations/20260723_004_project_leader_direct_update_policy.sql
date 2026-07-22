drop policy if exists "Project managers can update member roles" on public.project_members;
drop policy if exists "Instructors and admins can update member roles" on public.project_members;

create policy "Instructors and admins can update member roles"
on public.project_members
for update
to authenticated
using (
  private.can_manage_project(project_id)
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('instructor', 'admin')
  )
)
with check (
  private.can_manage_project(project_id)
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('instructor', 'admin')
  )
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
