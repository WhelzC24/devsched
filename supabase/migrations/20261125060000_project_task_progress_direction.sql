create policy "Project leaders can update task progress" on public.tasks
for update to authenticated
using (private.can_manage_project_work(project_id))
with check (private.can_manage_project_work(project_id));

create or replace function public.enforce_task_update_authority()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  stages constant text[] := array['todo','in_progress','under_review','completed'];
begin
  if new.id is distinct from old.id
     or new.created_at is distinct from old.created_at
     or new.created_by is distinct from old.created_by
     or new.project_id is distinct from old.project_id
     or new.section_id is distinct from old.section_id then
    raise exception 'Task ownership and scope cannot be changed';
  end if;

  if private.is_task_assignee_cleanup(old::public.tasks,new::public.tasks) then return new; end if;

  if old.project_id is null and old.section_id is null and new.assigned_to is not null then
    raise exception 'Personal tasks cannot be assigned';
  end if;

  if old.section_id is not null and new.assigned_to is not null then
    raise exception 'Course assignments cannot use project assignees';
  end if;

  if old.project_id is not null then
    if current_setting('devsched.course_roster_update', true) = 'on'
       and private.can_administer_course_project(old.project_id)
       and new.assigned_to is null
       and row(new.title, new.description, new.status, new.priority, new.due_date,
               new.course)
           is not distinct from
           row(old.title, old.description, old.status, old.priority, old.due_date,
               old.course) then
      return new;
    end if;

    if new.status is distinct from old.status then
      if private.can_manage_project_work(old.project_id) then
        if (to_jsonb(new) - 'status' - 'updated_at') = (to_jsonb(old) - 'status' - 'updated_at') then
          return new;
        end if;
      elsif coalesce(array_position(stages, new.status::text), 0)
          <= coalesce(array_position(stages, coalesce(old.status::text, 'todo')), 5) then
        raise exception 'Only the project leader can move tasks backward';
      end if;
    end if;

    if exists (
      select 1 from public.profiles as actor
      where actor.id = (select auth.uid()) and actor.role = 'admin'
    ) then
      return new;
    end if;

    if old.created_by = (select auth.uid())
       and private.can_manage_project_work(old.project_id) then
      return new;
    end if;

    if old.assigned_to = (select auth.uid())
       and private.is_active_student_project_member(old.project_id) then
      if row(new.title, new.description, new.priority, new.due_date,
             new.assigned_to, new.course)
         is distinct from
         row(old.title, old.description, old.priority, old.due_date,
             old.assigned_to, old.course) then
        raise exception 'Assigned students may update project task status only';
      end if;
      return new;
    end if;

    raise exception 'Only the student task creator or assignee can update a project task';
  end if;

  return new;
end
$$;
