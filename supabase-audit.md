# Supabase Database Audit — DevSched

Audit date: 2026-06-07  
Project ref: `iklqdixtskocmvvqfxnb`  
Supabase URL: `https://iklqdixtskocmvvqfxnb.supabase.co`

---

## 1. Tables and Data Status

| Table | Rows | Has Data? |
|-------|------|-----------|
| profiles | 6 | Yes |
| course_sections | 0 | Empty |
| enrollments | 0 | Empty |
| projects | 0 | Empty |
| tasks | 1 | Yes |
| project_members | 0 | Empty |
| institutional_events | 1 | Yes |

Only profiles, tasks, and institutional_events have data. Core scheduling entities (course_sections, enrollments, projects, project_members) are all empty.

---

## 2. Test Users (from profiles)

| UUID | Email | Name | Role |
|------|-------|------|------|
| 00000000-0000-0000-0000-000000000000 | dev@devsched.local | Dev User | student |
| 1e35b8e8-3f46-492a-81d0-1f1b3de56150 | wlaniba024@gmail.com | Whelz | student |
| 326dc036-2e0e-4af3-8bfd-bf7a53fe7d21 | testuser@bisu.edu.ph | Test User | student |
| 3cda5ff5-a191-4dd4-9a04-04b18d74f5c8 | instructor@bisu.edu.ph | Instructor User | instructor |
| 4a0810fa-4a39-4221-ae35-4cb42035fb96 | admin@gmail.com | Admin User | admin |
| 555e7373-ee57-4eb2-9a65-94a959111b1e | wlaniba330@bisu.edu.ph | Whelzcy Mark Laniba | student |

Note: Dev User (0000...) has an all-zero UUID that does NOT correspond to a real auth.users entry — it is a dev-mode mock user. It is the created_by of the sole task.

---

## 3. RLS Policies Audit

### 3.1 profiles

- SELECT: profiles are viewable by everyone (authenticated, using true) — OK
- UPDATE: users can update their own profile (authenticated, using auth.uid() = id) — OK
- INSERT: users can insert their own profile (authenticated, with check auth.uid() = id) — OK
- Also GRANT SELECT to anon — anon role can read profiles

### 3.2 projects — Authenticated Policies

| Policy | Operation | Rule | Assessment |
|--------|-----------|------|------------|
| users can view projects they created or are members of | SELECT | created_by = auth.uid() | RESTRICTIVE — members who are not the creator cannot see their project |
| users can create projects | INSERT | created_by = auth.uid() | OK |
| users can update own projects | UPDATE | created_by = auth.uid() | OK |

### 3.3 projects — Anon Policies (OVERLY PERMISSIVE, dev mode)

| Policy | Operation | Rule | Assessment |
|--------|-----------|------|------------|
| anon can view own projects | SELECT | using (true) | ANY anon-key holder reads ALL projects |
| anon can create projects | INSERT | with check (true) | ANY anon-key holder creates projects |
| anon can update own projects | UPDATE | using true / with check true | ANY anon-key holder updates ALL projects |

### 3.4 tasks — Authenticated Policies

- SELECT: created_by = auth.uid() OR assigned_to = auth.uid() — OK
- INSERT: created_by = auth.uid() — OK
- UPDATE: created_by = auth.uid() — OK

### 3.5 tasks — Anon Policies (OVERLY PERMISSIVE, dev mode)

| Policy | Operation | Rule |
|--------|-----------|------|
| anon can view own tasks | SELECT | using (true) |
| anon can create tasks | INSERT | with check (true) |
| anon can update own tasks | UPDATE | using true / with check true |

### 3.6 project_members

- SELECT (authenticated): user_id = auth.uid() — OK
- INSERT (authenticated): user must own the project — OK
- DELETE (authenticated): user must own the project — OK
- Anon policies: all use using(true) — wide open

### 3.7 institutional_events

- SELECT: using(true) for both authenticated and anon — OK (calendar display)
- INSERT/DELETE/UPDATE: created_by = auth.uid() — OK

### 3.8 course_sections and enrollments

These tables have RLS enabled but NO policies defined — RLS defaults to DENY ALL.

---

## 4. Foreign Key Relationships

### 4.1 Defined Foreign Keys

| Source Table | Column | References |
|-------------|--------|-----------|
| profiles | id | auth.users.id (CASCADE) |
| projects | owner_id | profiles.id |
| projects | created_by | profiles.id (SET NULL) |
| tasks | project_id | projects.id |
| tasks | course_section_id | course_sections.id |
| tasks | section_id | course_sections.id |
| tasks | assignee_id | profiles.id |
| tasks | creator_id | profiles.id |
| tasks | assigned_to | profiles.id (SET NULL) |
| course_sections | instructor_id | profiles.id |
| enrollments | section_id | course_sections.id |
| project_members | project_id | projects.id |
| project_members | user_id | profiles.id |
| institutional_events | created_by | profiles.id (CASCADE) |

### 4.2 MISSING FK: enrollments.student_id

The enrollments table has student_id uuid NOT NULL but NO foreign key constraint referencing profiles.id. The section_id column does have an FK, but student_id does not. Any arbitrary UUID can be inserted with no referential integrity.

### 4.3 profiles.campus column

Exists in the database (default: "BISU Calape") but is NOT created by any migration file in the repo. Likely added directly via Supabase dashboard or ad-hoc SQL.

---

## 5. Duplicate Column Issues

### 5.1 projects — title vs name

BOTH columns exist and are NOT NULL. Code uses name exclusively. title is a leftover from an earlier schema iteration and is NOT referenced in the codebase.

### 5.2 tasks — creator_id (FK) vs created_by (uuid, no FK)

BOTH exist. Code uses created_by exclusively. creator_id will always be null via app code.

### 5.3 tasks — assignee_id (FK) vs assigned_to (FK)

BOTH exist. Code uses assigned_to exclusively. Both reference profiles.id, but assignee_id is never populated.

### 5.4 tasks — course_section_id (FK) vs section_id (FK)

BOTH exist. Neither is used in the current code. Both reference course_sections.id.

---

## 6. Summary of Issues (Priority Order)

1. HIGH: Anon policies wide open on projects, tasks, project_members — anyone with the anon key has full CRUD
2. HIGH: enrollments.student_id has no FK constraint — no referential integrity
3. MEDIUM: projects has both title and name columns — code uses name only
4. MEDIUM: tasks has creator_id and created_by — code uses created_by only
5. MEDIUM: tasks has assignee_id and assigned_to — code uses assigned_to only
6. LOW: tasks has course_section_id and section_id — neither is used yet
7. LOW: projects SELECT policy too restrictive — project members cannot see their own projects
8. LOW: course_sections and enrollments have no RLS policies — effectively inaccessible
9. LOW: institutional_events created by two migration files — should deduplicate
10. INFO: profiles.campus column not tracked in migrations
11. INFO: Core entity tables (course_sections, enrollments, projects, project_members) are empty
