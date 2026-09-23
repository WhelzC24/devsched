-- Repair project tasks created before student-only assignee validation existed.
-- Project tasks may be unassigned, but any assignee must be a student member of
-- the same project.
update public.tasks as task
set assigned_to = null
where task.project_id is not null
  and task.assigned_to is not null
  and not exists (
    select 1
    from public.project_members as member
    join public.profiles as profile on profile.id = member.user_id
    where member.project_id = task.project_id
      and member.user_id = task.assigned_to
      and profile.role = 'student'
  );
