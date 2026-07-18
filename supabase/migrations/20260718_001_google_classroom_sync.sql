-- Google Classroom read-only sync metadata.
-- Imported rows stay editable in DevSched, but retain Classroom IDs so repeat syncs are idempotent.

alter table public.course_sections
  add column if not exists google_classroom_course_id text,
  add column if not exists google_classroom_url text,
  add column if not exists last_classroom_sync_at timestamptz;

alter table public.tasks
  add column if not exists google_classroom_course_id text,
  add column if not exists google_classroom_coursework_id text,
  add column if not exists google_classroom_url text,
  add column if not exists last_classroom_sync_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'course_sections_instructor_google_classroom_key'
  ) then
    alter table public.course_sections
      add constraint course_sections_instructor_google_classroom_key
      unique (instructor_id, google_classroom_course_id);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'tasks_creator_google_classroom_coursework_key'
  ) then
    alter table public.tasks
      add constraint tasks_creator_google_classroom_coursework_key
      unique (created_by, google_classroom_course_id, google_classroom_coursework_id);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'enrollments_student_section_key'
  ) then
    alter table public.enrollments
      add constraint enrollments_student_section_key
      unique (student_id, section_id);
  end if;
end $$;

create index if not exists course_sections_google_classroom_course_id_idx
  on public.course_sections (google_classroom_course_id)
  where google_classroom_course_id is not null;

create index if not exists tasks_google_classroom_coursework_idx
  on public.tasks (google_classroom_course_id, google_classroom_coursework_id)
  where google_classroom_coursework_id is not null;
