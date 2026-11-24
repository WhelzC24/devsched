import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')
const teacher = '00000000-0000-0000-0000-000000000010'
const student = '00000000-0000-0000-0000-000000000020'
const admin = '00000000-0000-0000-0000-000000000040'
const other = '00000000-0000-0000-0000-000000000030'
const course = '30000000-0000-0000-0000-000000000001'
async function asUser(id, fn) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id ?? ''])
  try { return await fn() }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub','',false)") }
}
const manage = (actor, action, revision, details = {}, op = randomUUID()) => asUser(actor, async () =>
  (await db.query('select public.manage_course($1,$2,$3,$4,$5) result', [course, revision, op, action, details])).rows[0].result)
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(`create role service_role; create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,metadata jsonb,owner_id text,created_at timestamptz default now());
    create table private.inactive_accounts(id uuid primary key);
    create function private.is_active_account(u uuid) returns boolean language sql stable security definer set search_path='' as $$ select u is not null and not exists(select 1 from private.inactive_accounts where id=u) $$;
    alter table course_sections add name text not null default 'Course QA',add code text default 'QA1',add year_level text,add section text,add source text default 'admin',add created_by uuid,add class_code text default 'QA1234';
    grant insert,update,delete on course_sections to authenticated;
    create table course_posts(id uuid primary key default gen_random_uuid(),section_id uuid references course_sections on delete cascade);
    create table course_materials(id uuid primary key default gen_random_uuid(),section_id uuid references course_sections on delete cascade,file_path text,created_by uuid);
    create table course_calendar_events(id uuid primary key default gen_random_uuid(),section_id uuid references course_sections on delete cascade);
    create table assignment_submissions(id uuid primary key default gen_random_uuid(),task_id uuid references tasks on delete cascade,student_id uuid references profiles);
    create table assignment_review_history(id uuid primary key default gen_random_uuid(),submission_id uuid references assignment_submissions on delete cascade);
    create table project_comments(id uuid primary key default gen_random_uuid(),project_id uuid references projects on delete cascade);
    create table project_announcements(id uuid primary key default gen_random_uuid(),project_id uuid references projects on delete cascade);
    create table audit_logs(id uuid primary key default gen_random_uuid(),user_id uuid,event_type text check(event_type in('login','logout','failed_login','suspicious_login','instructor_request_approved','instructor_request_rejected','instructor_account_type_resolved')),metadata jsonb);
    grant insert,update,delete on course_posts,course_materials,course_calendar_events,enrollments to authenticated;
    grant usage on schema storage to authenticated;
    grant select,insert,delete on storage.objects to authenticated;
    alter table storage.objects enable row level security;`)
  await db.exec(await read('supabase/migrations/20261025020000_assignment_attachments.sql'))
  await db.exec(await read('supabase/migrations/20261025050000_assignment_file_retention.sql'))
  await db.exec(await read('supabase/migrations/20260920_002_enforce_project_task_authority.sql'))
  const activityPolicy = await read('supabase/migrations/20260718_007_project_workspace_performance_advisor_fixes.sql')
  await db.exec(activityPolicy.slice(activityPolicy.indexOf('create policy "project_activity_members_insert"')).split(';')[0] + ';')
  await db.exec(await read('supabase/migrations/20261025070000_workspace_chat.sql'))
  try { await db.exec(await read('supabase/migrations/20261026080000_course_lifecycle.sql')) }
  catch (error) { if (error.code !== 'ENOENT') throw error }
  await db.exec(`create function storage.foldername(text) returns text[] language sql immutable
    as $$ select (string_to_array($1, '/'))[1:cardinality(string_to_array($1, '/'))-1] $$;`)
  await db.exec(await read('supabase/migrations/20261124150000_course_material_files.sql'))
  await db.exec(await read('supabase/migrations/20261124151000_course_material_file_cleanup.sql'))

  // Admin-origin course: assignment, not creator/source, grants authority.
  const editId = randomUUID()
  const details = { name: 'Renamed course', year_level: '3rd Year', section: 'Block A' }
  const edited = await manage(teacher, 'edit', 0, details, editId)
  assert.equal(edited.course.name, details.name)
  assert.equal(edited.course.management_revision, 1)
  assert.deepEqual(await manage(teacher, 'edit', 0, details, editId), edited)
  await assert.rejects(manage(teacher, 'edit', 0, { ...details, name: 'Overwrite' }, editId), /different request/i)
  for (const actor of [student, other, null]) await assert.rejects(manage(actor, 'archive', 1), /permission|active/i)
  await assert.rejects(manage(teacher, 'edit', 0, details), /changed/i)
  await assert.rejects(manage(teacher, 'edit', 1, { ...details, name: ' ' }), /name/i)
  await assert.rejects(asUser(teacher, () => db.query('update course_sections set archived_at=now() where id=$1', [course])), /management|lifecycle/i)
  const g = (await asUser(student, () => db.query("select public.get_or_create_chat_room('course',$1) r", [course]))).rows[0].r
  const messageId = randomUUID()
  await asUser(student, () => db.query("select public.mutate_chat_message($1,'send',$2,'Safety test',null,null,$3)", [g.id, messageId, randomUUID()]))
  const archived = await manage(teacher, 'archive', 1)
  assert.ok(archived.course.archived_at)
  await assert.rejects(asUser(admin, () => db.query('update course_sections set archived_by=null where id=$1', [course])), /management|lifecycle/i)
  for (const table of ['course_posts', 'course_materials', 'course_calendar_events', 'enrollments']) {
    await assert.rejects(asUser(teacher, () => db.query(`insert into ${table}(section_id${table === 'enrollments' ? ',student_id' : ''}) values($1${table === 'enrollments' ? ',$2' : ''})`, table === 'enrollments' ? [course, other] : [course])), /archived/i)
  }
  await assert.rejects(asUser(teacher, () => db.query("insert into tasks(section_id,title,created_by) values($1,'Blocked',$2)", [course, teacher])), /archived/i)
  const groupId = (await db.query('select id from projects where section_id=$1 limit 1', [course])).rows[0].id
  await assert.rejects(asUser(student, () => db.query("insert into project_activity(project_id,actor_id,action,summary) values($1,$2,'updated','Old client activity')", [groupId, student])), /archived/i)
  await assert.rejects(asUser(student, () => db.query("select public.mutate_chat_message($1,'send',$2,'Blocked',null,null,$3)", [g.id, randomUUID(), randomUUID()])), /archived/i)
  const chatState = (await asUser(student, () => db.query('select public.get_chat_room_state($1) r', [g.id]))).rows[0].r
  assert.equal(chatState.writable, false)
  // Archives lock academic work; the approved design explicitly retains staff metadata editing.
  await db.exec('begin')
  const archivedEdit = await manage(teacher, 'edit', 2, details)
  assert.equal(archivedEdit.course.name, details.name)
  assert.ok(archivedEdit.course.archived_at)
  await db.exec('rollback')
  await asUser(teacher, () => db.query("select public.mutate_chat_message($1,'delete',$2,null,null,1,$3)", [g.id, messageId, randomUUID()]))
  assert.equal((await db.query('select body from chat_messages where id=$1', [messageId])).rows[0].body, '')
  assert.equal((await asUser(student, () => db.query('select count(*)::int n from course_sections where id=$1', [course]))).rows[0].n, 1)
  await assert.rejects(manage(teacher, 'delete', 2, { name: 'Wrong' }), /name/i)
  const restored = await manage(admin, 'restore', 2)
  assert.equal(restored.course.archived_at, null)
  await assert.rejects(manage(teacher, 'delete', 3, { name: details.name }), /archive/i)
  await db.query('insert into private.inactive_accounts values($1)', [teacher])
  await assert.rejects(manage(teacher, 'archive', 3), /active|permission/i)
  await db.query('delete from private.inactive_accounts')
  await db.query('update course_sections set instructor_id=$1 where id=$2', [other, course])
  await assert.rejects(manage(teacher, 'archive', 3), /permission/i)
  await db.query('update course_sections set instructor_id=$1 where id=$2', [teacher, course])
  // Keep personal work outside the cascade and count beyond the API row limit.
  const personal = randomUUID()
  await db.query("insert into projects(id,name,created_by) values($1,'Personal',$2)", [personal, student])
  await db.query("insert into tasks(section_id,title,created_by) select $1,'History '||n,$2 from generate_series(1,1001) n", [course, teacher])
  const material = randomUUID()
  const materialPath = `${course}/${teacher}/${material}/pdf`
  const draftPath = `${course}/${teacher}/${randomUUID()}/pdf`
  await db.query("insert into storage.objects(bucket_id,name,owner_id) values('course-material-files',$1,$3),('course-material-files',$2,$3),('resources',$1,$3)", [materialPath, draftPath, teacher])
  await db.query("insert into course_materials(id,section_id,created_by,file_path,file_name) values($1,$2,$3,$4,'guide.pdf')", [material, course, teacher, materialPath])
  const expiredUpload = randomUUID()
  const expiredPath = `${course}/${teacher}/${expiredUpload}/pdf`
  await db.query("insert into storage.objects(bucket_id,name,owner_id,created_at) values('course-material-files',$1,$2,now()-interval '25 hours')", [expiredPath, teacher])
  await db.query("update storage.objects set created_at=now()-interval '25 hours' where name=$1", [materialPath])
  assert.deepEqual((await db.query('select * from queued_course_material_files()')).rows, [{ storage_path: expiredPath }])
  await assert.rejects(db.query("insert into course_materials(id,section_id,created_by,file_path,file_name) values($1,$2,$3,$4,'guide.pdf')",
    [expiredUpload, course, teacher, expiredPath]), /file is unavailable/)
  await db.query("delete from storage.objects where bucket_id='course-material-files' and name=$1", [expiredPath])
  await db.query('select finish_course_material_file_cleanup($1)', [expiredPath])
  const legacy = randomUUID()
  await db.query('alter table course_materials disable trigger check_course_material_file')
  await db.query("insert into course_materials(id,section_id,created_by,file_path) values($1,$2,$3,'legacy/shared.pdf')", [legacy, course, teacher])
  await db.query('alter table course_materials enable trigger check_course_material_file')
  await manage(teacher, 'archive', 3)
  const preview = (await asUser(teacher, () => db.query('select public.course_deletion_preview($1) r', [course]))).rows[0].r
  assert.ok(preview.counts.assignments >= 1001)
  const upload = (await db.query('select id from tasks where section_id=$1 limit 1', [course])).rows[0].id
  await db.query("insert into assignment_uploads(task_id,student_id,storage_path,original_name,content_type,size_bytes) values($1,$2,'owned/test','answer.pdf','application/pdf',10)", [upload, student])
  const deleteId = randomUUID()
  await assert.rejects(manage(teacher, 'delete', 4, { name: details.name }, deleteId), /private material ownership/i)
  await db.query('delete from course_materials where id=$1', [legacy])
  const deleted = await manage(teacher, 'delete', 4, { name: details.name }, deleteId)
  assert.equal(deleted.deleted, true)
  assert.deepEqual(await manage(teacher, 'delete', 4, { name: details.name }, deleteId), deleted)
  await assert.rejects(asUser(teacher, () => db.query('select * from queued_course_material_files()')), /permission/i)
  assert.deepEqual((await db.query('select storage_path from queued_course_material_files() order by storage_path')).rows.map(row => row.storage_path), [materialPath, draftPath].sort())
  await db.query('select finish_course_material_file_cleanup($1)', [materialPath])
  assert.equal((await db.query('select * from queued_course_material_files()')).rows.length, 2, 'retain queued metadata until the Storage API removes the object')
  await db.query("delete from storage.objects where bucket_id='course-material-files' and name=$1", [materialPath])
  await db.query('select finish_course_material_file_cleanup($1)', [materialPath])
  assert.deepEqual((await db.query('select storage_path from queued_course_material_files()')).rows, [{ storage_path: draftPath }])
  assert.equal((await db.query("select 1 from storage.objects where bucket_id='resources' and name=$1", [materialPath])).rows.length, 1)
  assert.equal((await db.query('select count(*)::int n from projects where section_id=$1', [course])).rows[0].n, 0)
  assert.equal((await db.query('select count(*)::int n from projects where id=$1', [personal])).rows[0].n, 1)
  const retained = (await db.query("select task_id,expires_at<clock_timestamp() expired from assignment_uploads where storage_path='owned/test'")).rows[0]
  assert.equal(retained.task_id, null)
  assert.equal(retained.expired, true)
  console.log('Course lifecycle authority, revisions, retries, archive guards, large counts and cleanup assertions passed')
} finally { await db.close() }
