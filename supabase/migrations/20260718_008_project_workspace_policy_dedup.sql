-- Remove legacy project/task policies that duplicate the current workspace-aware policies.

drop policy if exists "users can view projects they created or are members of" on public.projects;
drop policy if exists "users can create projects" on public.projects;
drop policy if exists "users can update own projects" on public.projects;

drop policy if exists "users can view own tasks or assigned" on public.tasks;
drop policy if exists "users can create tasks" on public.tasks;
drop policy if exists "users can update own tasks" on public.tasks;

drop policy if exists "students_view_enrolled_section_tasks" on public.tasks;
