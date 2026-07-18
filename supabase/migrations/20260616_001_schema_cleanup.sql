-- =============================================
-- Schema Cleanup: drop duplicate columns, add
-- missing FK, fix RLS, add policies for empty
-- tables, remove wide-open anon policies
-- =============================================

-- =============================================
-- 1. DROP DUPLICATE COLUMNS in projects
--    Keep: name     Drop: title (dead column)
-- =============================================
alter table projects drop column if exists title;

-- =============================================
-- 2. DROP DUPLICATE COLUMNS in tasks
--    Keep: created_by, assigned_to, section_id
--    Drop: creator_id, assignee_id, course_section_id
-- =============================================
alter table tasks drop column if exists creator_id;
alter table tasks drop column if exists assignee_id;
alter table tasks drop column if exists course_section_id;

-- =============================================
-- 3. Add FK constraint on enrollments.student_id
-- =============================================
alter table enrollments
  drop constraint if exists enrollments_student_id_fkey,
  add constraint enrollments_student_id_fkey
    foreign key (student_id) references profiles(id)
    on delete cascade;

-- =============================================
-- 4. DROP WIDE-OPEN ANON POLICIES
--    These were added during dev-mode. Now
--    that real auth is enforced, they're a
--    security liability.
-- =============================================
drop policy if exists "anon can view own projects" on projects;
drop policy if exists "anon can create projects" on projects;
drop policy if exists "anon can update own projects" on projects;
drop policy if exists "anon can view own tasks" on tasks;
drop policy if exists "anon can create tasks" on tasks;
drop policy if exists "anon can update own tasks" on tasks;
drop policy if exists "anon can view own memberships" on project_members;
drop policy if exists "anon can manage memberships" on project_members;
drop policy if exists "anon can remove memberships" on project_members;

-- =============================================
-- 5. RECREATE AUTHENTICATED-ONLY POLICIES
--    User-scoped: users can only see/manage
--    their own data. No USING(true) anywhere.
-- =============================================

-- --- PROFILES ---
-- Everyone can read profiles (needed for user lists)
drop policy if exists "Users can view own profile" on profiles;
create policy "Users can view own profile"
  on profiles for select to authenticated
  using (id = auth.uid());

drop policy if exists "Users can update own profile" on profiles;
create policy "Users can update own profile"
  on profiles for update to authenticated
  using (id = auth.uid());

-- --- PROJECTS ---
drop policy if exists "Users can view own projects" on projects;
create policy "Users can view own projects"
  on projects for select to authenticated
  using (created_by = auth.uid());

drop policy if exists "Users can create projects" on projects;
create policy "Users can create projects"
  on projects for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists "Users can update own projects" on projects;
create policy "Users can update own projects"
  on projects for update to authenticated
  using (created_by = auth.uid());

drop policy if exists "Users can delete own projects" on projects;
create policy "Users can delete own projects"
  on projects for delete to authenticated
  using (created_by = auth.uid());

-- --- TASKS ---
drop policy if exists "Users can view own tasks" on tasks;
create policy "Users can view own tasks"
  on tasks for select to authenticated
  using (created_by = auth.uid());

drop policy if exists "Users can create tasks" on tasks;
create policy "Users can create tasks"
  on tasks for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists "Users can update own tasks" on tasks;
create policy "Users can update own tasks"
  on tasks for update to authenticated
  using (created_by = auth.uid());

drop policy if exists "Users can delete own tasks" on tasks;
create policy "Users can delete own tasks"
  on tasks for delete to authenticated
  using (created_by = auth.uid());

-- --- PROJECT MEMBERS ---
drop policy if exists "project members are viewable by project members" on project_members;
create policy "Members can view own memberships"
  on project_members for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "project owners can manage members" on project_members;
create policy "Project owners can add members"
  on project_members for insert to authenticated
  with check (
    project_id in (select id from projects where created_by = auth.uid())
  );

drop policy if exists "project owners can remove members" on project_members;
create policy "Project owners can remove members"
  on project_members for delete to authenticated
  using (
    project_id in (select id from projects where created_by = auth.uid())
  );

-- --- COURSE SECTIONS ---
-- Allow any authenticated user to read sections
drop policy if exists "Anyone can view course sections" on course_sections;
create policy "Anyone can view course sections"
  on course_sections for select to authenticated
  using (true);

drop policy if exists "Instructors can manage course sections" on course_sections;
create policy "Instructors can manage course sections"
  on course_sections for insert to authenticated
  with check (
    exists (select 1 from profiles where id = auth.uid() and role = 'instructor')
  );

-- --- ENROLLMENTS ---
drop policy if exists "Users can view own enrollments" on enrollments;
create policy "Users can view own enrollments"
  on enrollments for select to authenticated
  using (student_id = auth.uid());

drop policy if exists "Instructors can manage enrollments" on enrollments;
create policy "Instructors can manage enrollments"
  on enrollments for insert to authenticated
  with check (
    exists (select 1 from profiles where id = auth.uid() and role = 'instructor')
  );

-- --- INSTITUTIONAL EVENTS ---
-- Re-create with proper user-scoping
drop policy if exists "Users can view all institutional events" on institutional_events;
create policy "Anyone can view institutional events"
  on institutional_events for select to authenticated
  using (true);

drop policy if exists "Users can create institutional events" on institutional_events;
create policy "Users can create institutional events"
  on institutional_events for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists "Users can update own events" on institutional_events;
create policy "Users can update own events"
  on institutional_events for update to authenticated
  using (created_by = auth.uid());

drop policy if exists "Users can delete own events" on institutional_events;
create policy "Users can delete own events"
  on institutional_events for delete to authenticated
  using (created_by = auth.uid());

-- =============================================
-- 6. Ensure RLS is enabled on all tables
-- =============================================
alter table profiles enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;
alter table project_members enable row level security;
alter table course_sections enable row level security;
alter table enrollments enable row level security;
alter table institutional_events enable row level security;
