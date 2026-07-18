-- Remove the experimental Google Classroom API sync metadata.
-- DevSched keeps Classroom-inspired course/assignment features as native Supabase modules.

alter table public.tasks
  drop constraint if exists tasks_creator_google_classroom_coursework_key;

alter table public.course_sections
  drop constraint if exists course_sections_instructor_google_classroom_key;

drop index if exists public.tasks_google_classroom_coursework_idx;
drop index if exists public.course_sections_google_classroom_course_id_idx;

alter table public.tasks
  drop column if exists google_classroom_course_id,
  drop column if exists google_classroom_coursework_id,
  drop column if exists google_classroom_url,
  drop column if exists last_classroom_sync_at;

alter table public.course_sections
  drop column if exists google_classroom_course_id,
  drop column if exists google_classroom_url,
  drop column if exists last_classroom_sync_at;
