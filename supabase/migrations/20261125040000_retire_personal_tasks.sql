-- Preserve historical rows while retiring access through the application API.
create policy tasks_require_academic_context
on public.tasks as restrictive for all to authenticated
using (section_id is not null or project_id is not null)
with check (section_id is not null or project_id is not null);
