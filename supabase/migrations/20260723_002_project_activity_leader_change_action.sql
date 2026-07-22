alter table public.project_activity
drop constraint if exists project_activity_action_check;

alter table public.project_activity
add constraint project_activity_action_check
check (action in ('created_project', 'added_task', 'updated_task', 'moved_task', 'commented', 'added_member', 'updated_project', 'changed_leader'));
