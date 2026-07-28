-- Fixed search_path for trigger/helper functions flagged by Supabase advisors.
alter function public.update_updated_at() set search_path = public, pg_catalog;
alter function public.set_projects_updated_at() set search_path = public, pg_catalog;
alter function public.set_profiles_updated_at() set search_path = public, pg_catalog;
alter function public.set_tasks_updated_at() set search_path = public, pg_catalog;
alter function public.set_institutional_events_updated_at() set search_path = public, pg_catalog;
alter function public.notify_task_assigned() set search_path = public, pg_catalog;
alter function public.notify_new_enrollment() set search_path = public, pg_catalog;
alter function public.notify_task_completed() set search_path = public, pg_catalog;
alter function public.notify_new_event() set search_path = public, pg_catalog;

-- Trigger/event-trigger functions should not be callable through PostgREST RPC.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.notify_task_assigned() from public, anon, authenticated;
revoke execute on function public.notify_new_enrollment() from public, anon, authenticated;
revoke execute on function public.notify_task_completed() from public, anon, authenticated;
revoke execute on function public.notify_new_event() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- Missing FK indexes reported by the Supabase performance advisor.
create index if not exists course_materials_created_by_idx on public.course_materials(created_by);
create index if not exists course_posts_author_id_idx on public.course_posts(author_id);
create index if not exists notification_reads_user_id_idx on public.notification_reads(user_id);
create index if not exists project_members_user_id_idx on public.project_members(user_id);
create index if not exists projects_owner_id_idx on public.projects(owner_id);
create index if not exists tasks_assigned_to_idx on public.tasks(assigned_to);
create index if not exists tasks_created_by_idx on public.tasks(created_by);

-- Drop duplicate unique constraints while preserving the original column-level uniqueness.
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'enrollments_student_section_key') then
    alter table public.enrollments drop constraint enrollments_student_section_key;
  end if;

  if exists (select 1 from pg_constraint where conname = 'project_members_project_user_key') then
    alter table public.project_members drop constraint project_members_project_user_key;
  end if;
end $$;

-- The project type index is not used by current query paths; keep the column, not the speculative index.
drop index if exists public.projects_project_type_idx;
