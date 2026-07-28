create or replace function public.ensure_project_task_student_assignee()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.project_id is not null and new.assigned_to is not null then
    if not exists (
      select 1
      from public.project_members pm
      join public.profiles p on p.id = pm.user_id
      where pm.project_id = new.project_id
        and pm.user_id = new.assigned_to
        and p.role = 'student'
    ) then
      raise exception 'Project tasks can only be assigned to student project members';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists ensure_project_task_student_assignee on public.tasks;
create trigger ensure_project_task_student_assignee
before insert or update of project_id, assigned_to on public.tasks
for each row
execute function public.ensure_project_task_student_assignee();

revoke all on function public.ensure_project_task_student_assignee() from public, anon, authenticated;
