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
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(`create role service_role; create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,metadata jsonb);
    create table private.inactive_accounts(id uuid primary key);
    create function private.is_active_account(u uuid) returns boolean language sql stable security definer set search_path='' as $$ select u is not null and not exists(select 1 from private.inactive_accounts where id=u) $$;
    alter table course_sections add name text not null default 'Course QA',add code text default 'QA1',add year_level text,add section text,add source text default 'admin',add created_by uuid,add class_code text default 'QA1234';
    grant insert,update,delete on course_sections to authenticated;
    create table course_posts(id uuid primary key default gen_random_uuid(),section_id uuid references course_sections on delete cascade);
    create table course_materials(id uuid primary key default gen_random_uuid(),section_id uuid references course_sections on delete cascade,file_path text);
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


  const task = '20000000-0000-0000-0000-000000000002'
  await db.query("update profiles set role='instructor' where id=$1",[other])
  const submissionState = await read('supabase/migrations/20261025060000_project_submission.sql')
  await db.exec(submissionState.slice(submissionState.indexOf('create function private.is_task_assignee_cleanup'), submissionState.indexOf('revoke all on function private.is_task_assignee_cleanup')))
  await db.exec(`alter table tasks add instructions_edited_at timestamptz;
    alter table assignment_submissions add content text,add attachment_url text,add status text default 'submitted',add grade numeric,add feedback text,add reviewed_at timestamptz,add submitted_at timestamptz default now(),add updated_at timestamptz default now(),add last_operation_id uuid;
    grant select on assignment_submissions to authenticated;`)
  const submissions = await read('supabase/migrations/20261025030000_assignment_submission_revision.sql')
  await db.exec(submissions.slice(submissions.indexOf('create function public.submit_course_assignment'), submissions.indexOf('create function public.review_course_submission')))
  try { await db.exec(await read('supabase/migrations/20261026090000_assignment_instruction_files.sql')) }
  catch (error) { if (error.code !== 'ENOENT') throw error }
  const begin = (actor, name = 'guide.pdf', size = 12) => asUser(actor, async () => (await db.query("select to_jsonb(public.begin_assignment_instruction_upload($1,$2,'application/pdf',$3)) r", [task,name,size])).rows[0].r)
  const version = async () => (await db.query('select updated_at::text v from tasks where id=$1',[task])).rows[0].v
  const save = (actor, base, ids, op = randomUUID()) => asUser(actor, async () => (await db.query('select public.set_assignment_instruction_files($1,$2,$3,$4) r',[task,base,ids,op])).rows[0].r)
  const object = upload => db.query("insert into storage.objects(bucket_id,name,metadata) values('assignment-files',$1,$2)",[upload.storage_path,JSON.stringify({size:upload.size_bytes,mimetype:upload.content_type})])
  const file = await begin(teacher)
  assert.equal(file.purpose,'instruction')
  for(const actor of [student,other,null]) await assert.rejects(begin(actor),/permission/i)
  await assert.rejects(begin(teacher,'evil.exe'),/type/i)
  await assert.rejects(begin(teacher,'guide.pdf',10485761),/size/i)
  await assert.rejects(save(teacher,await version(),Array.from({length:6},()=>randomUUID())),/five|5/i)
  const visible = actor => asUser(actor, async () => (await db.query('select id from assignment_uploads where id=$1',[file.id])).rows.length)
  assert.equal(await visible(student),0,'pending instructor files remain private')
  assert.equal(await visible(teacher),1)
  await assert.rejects(save(teacher,await version(),[file.id]),/missing|unavailable/i)
  await asUser(teacher,()=>object(file))
  const initial = await version(), op = randomUUID()
  const saved = await save(teacher,initial,[file.id],op)
  assert.equal(await visible(student),1)
  assert.equal((await db.query('select instruction_attached_at is not null a from assignment_uploads where id=$1',[file.id])).rows[0].a,true)
  await asUser(teacher,()=>db.query("update tasks set title='Remote edit',updated_at=clock_timestamp() where id=$1",[task]))
  assert.deepEqual(await save(teacher,initial,[file.id],op),saved)
  assert.equal((await db.query('select title from tasks where id=$1',[task])).rows[0].title,'Remote edit')
  await assert.rejects(save(teacher,initial,[file.id]),/changed/i)
  await assert.rejects(save(teacher,initial,[],op),/different request/i)
  await asUser(teacher,()=>db.query("select manage_course($1,0,$2,'archive','{}')",[course,randomUUID()]))
  assert.equal(await visible(student),1,'archived instruction downloads remain authorized')
  await assert.rejects(begin(teacher),/archived/i)
  await assert.rejects(save(teacher,await version(),[]),/archived/i)
  await asUser(teacher,()=>db.query("select manage_course($1,1,$2,'restore','{}')",[course,randomUUID()]))
  const pending = await begin(teacher)
  await object(pending)
  await db.query('update course_sections set instructor_id=$1 where id=$2',[other,course])
  assert.equal(await visible(teacher),0,'reassigned instructor loses published access')
  await assert.rejects(save(teacher,await version(),[file.id]),/permission/i)
  await assert.rejects(save(other,await version(),[pending.id]),/unavailable|owner/i)
  await save(other,await version(),[file.id])
  const adminFile=await begin(admin);await object(adminFile)
  await db.query('update assignment_uploads set cleanup_claimed_at=clock_timestamp() where id=$1',[adminFile.id])
  await assert.rejects(save(admin,await version(),[adminFile.id]),/unavailable/i)
  await db.query('update assignment_uploads set cleanup_claimed_at=null where id=$1',[adminFile.id])
  await save(admin,await version(),[adminFile.id])
  assert.equal(await visible(student),0,'replaced instructions are no longer published')
  assert.ok(!(await db.query('select id from expired_assignment_uploads()')).rows.some(x=>x.id===adminFile.id),'published instructions are never abandoned-upload candidates')
  // Even a trusted ownership correction must not turn instructions into submission files.
  await db.query('update assignment_uploads set student_id=$1 where id=$2',[student,adminFile.id])
  await assert.rejects(asUser(student,()=>db.query("select submit_course_assignment($1,null,'Answer',$2,$3)",[task,[adminFile.id],randomUUID()])),/unavailable|instruction|purpose/i)
  await db.query('update assignment_uploads set student_id=$1 where id=$2',[admin,adminFile.id])
  const normal=(await asUser(student,()=>db.query("select to_jsonb(begin_assignment_upload($1,'answer.pdf','application/pdf',12)) r",[task]))).rows[0].r
  await object(normal)
  await assert.rejects(save(admin,await version(),[normal.id]),/unavailable|instruction/i)
  await asUser(student,()=>db.query("select submit_course_assignment($1,null,'Student answer',$2,$3)",[task,[normal.id],randomUUID()]))
  assert.ok((await db.query('select submission_id from assignment_uploads where id=$1',[normal.id])).rows[0].submission_id,'normal student submissions remain compatible')
  const departed=randomUUID()
  await db.query("insert into profiles(id,role) values($1,'admin')",[departed])
  const ownedByCourse=await begin(departed);await object(ownedByCourse)
  await save(departed,await version(),[adminFile.id,ownedByCourse.id])
  await db.query('delete from profiles where id=$1',[departed])
  const surviving=(await db.query('select student_id,instruction_attached_at from assignment_uploads where id=$1',[ownedByCourse.id])).rows[0]
  assert.equal(surviving.student_id,null);assert.ok(surviving.instruction_attached_at,'published course files outlive uploader attribution')
  assert.equal((await asUser(student,()=>db.query('select id from assignment_uploads where id=$1',[ownedByCourse.id]))).rows.length,1)
  await asUser(admin,()=>db.query('delete from tasks where id=$1',[task]))
  const retained=(await db.query('select task_id,instruction_attached_at,expires_at<clock_timestamp() expired from assignment_uploads where id=$1',[adminFile.id])).rows[0]
  assert.equal(retained.task_id,null);assert.equal(retained.instruction_attached_at,null);assert.equal(retained.expired,true)
  console.log('Instructor instruction-file authority, privacy, revision/retry, archive, purpose and retention assertions passed')
} finally { await db.close() }
