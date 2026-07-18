-- Native Course Workspace: stream posts, course materials, and assignment submissions.
-- This implements Classroom-inspired workflows directly in Supabase.

create table if not exists public.course_posts (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.course_sections(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null default '',
  post_type text not null default 'announcement' check (post_type in ('announcement', 'discussion')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.course_materials (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.course_sections(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  url text,
  file_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_materials_has_resource check (url is not null or file_path is not null)
);

create table if not exists public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  content text,
  attachment_url text,
  status text not null default 'submitted' check (status in ('submitted', 'returned', 'graded')),
  grade numeric(5,2),
  feedback text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assignment_submissions_has_work check (content is not null or attachment_url is not null),
  constraint assignment_submissions_task_student_key unique (task_id, student_id)
);

create index if not exists course_posts_section_created_idx
  on public.course_posts(section_id, created_at desc);

create index if not exists course_materials_section_created_idx
  on public.course_materials(section_id, created_at desc);

create index if not exists assignment_submissions_task_idx
  on public.assignment_submissions(task_id);

create index if not exists assignment_submissions_student_idx
  on public.assignment_submissions(student_id);

create or replace function public.is_enrolled_in_section(section_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.enrollments e
    where e.section_id = section_uuid
      and e.student_id = auth.uid()
  );
$$;

alter table public.course_posts enable row level security;
alter table public.course_materials enable row level security;
alter table public.assignment_submissions enable row level security;

drop policy if exists "students_view_enrolled_section_tasks" on public.tasks;
create policy "students_view_enrolled_section_tasks"
on public.tasks for select to authenticated
using (
  section_id is not null and public.is_enrolled_in_section(section_id)
);

drop policy if exists "instructors_view_own_section_enrollments" on public.enrollments;
create policy "instructors_view_own_section_enrollments"
on public.enrollments for select to authenticated
using (
  exists (
    select 1 from public.course_sections cs
    where cs.id = enrollments.section_id
      and cs.instructor_id = auth.uid()
  )
);

drop policy if exists "students_view_classmate_enrollments" on public.enrollments;
create policy "students_view_classmate_enrollments"
on public.enrollments for select to authenticated
using (
  public.is_enrolled_in_section(section_id)
);

drop policy if exists "course_posts_workspace_select" on public.course_posts;
create policy "course_posts_workspace_select"
on public.course_posts for select to authenticated
using (
  exists (
    select 1 from public.course_sections cs
    where cs.id = course_posts.section_id
      and cs.instructor_id = auth.uid()
  )
  or public.is_enrolled_in_section(section_id)
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  )
);

drop policy if exists "course_posts_instructors_insert" on public.course_posts;
create policy "course_posts_instructors_insert"
on public.course_posts for insert to authenticated
with check (
  author_id = auth.uid()
  and (
    exists (
      select 1 from public.course_sections cs
      where cs.id = section_id
        and cs.instructor_id = auth.uid()
    )
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
    )
  )
);

drop policy if exists "course_posts_authors_update" on public.course_posts;
create policy "course_posts_authors_update"
on public.course_posts for update to authenticated
using (author_id = auth.uid())
with check (author_id = auth.uid());

drop policy if exists "course_materials_workspace_select" on public.course_materials;
create policy "course_materials_workspace_select"
on public.course_materials for select to authenticated
using (
  exists (
    select 1 from public.course_sections cs
    where cs.id = course_materials.section_id
      and cs.instructor_id = auth.uid()
  )
  or public.is_enrolled_in_section(section_id)
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  )
);

drop policy if exists "course_materials_instructors_insert" on public.course_materials;
create policy "course_materials_instructors_insert"
on public.course_materials for insert to authenticated
with check (
  created_by = auth.uid()
  and (
    exists (
      select 1 from public.course_sections cs
      where cs.id = section_id
        and cs.instructor_id = auth.uid()
    )
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
    )
  )
);

drop policy if exists "course_materials_creators_update" on public.course_materials;
create policy "course_materials_creators_update"
on public.course_materials for update to authenticated
using (created_by = auth.uid())
with check (created_by = auth.uid());

drop policy if exists "course_materials_creators_delete" on public.course_materials;
create policy "course_materials_creators_delete"
on public.course_materials for delete to authenticated
using (created_by = auth.uid());

drop policy if exists "assignment_submissions_workspace_select" on public.assignment_submissions;
create policy "assignment_submissions_workspace_select"
on public.assignment_submissions for select to authenticated
using (
  student_id = auth.uid()
  or exists (
    select 1 from public.tasks t
    where t.id = assignment_submissions.task_id
      and t.created_by = auth.uid()
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  )
);

drop policy if exists "assignment_submissions_students_upsert" on public.assignment_submissions;
create policy "assignment_submissions_students_upsert"
on public.assignment_submissions for insert to authenticated
with check (
  student_id = auth.uid()
  and exists (
    select 1
    from public.tasks t
    where t.id = task_id
      and public.is_enrolled_in_section(t.section_id)
  )
);

drop policy if exists "assignment_submissions_students_update_own" on public.assignment_submissions;
create policy "assignment_submissions_students_update_own"
on public.assignment_submissions for update to authenticated
using (student_id = auth.uid() and status = 'submitted')
with check (student_id = auth.uid());

drop policy if exists "assignment_submissions_instructors_review" on public.assignment_submissions;
create policy "assignment_submissions_instructors_review"
on public.assignment_submissions for update to authenticated
using (
  exists (
    select 1 from public.tasks t
    where t.id = assignment_submissions.task_id
      and t.created_by = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.tasks t
    where t.id = assignment_submissions.task_id
      and t.created_by = auth.uid()
  )
);
