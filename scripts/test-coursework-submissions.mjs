import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
const db=new PGlite()
const read=name=>readFile(new URL(`../${name}`,import.meta.url),'utf8')
const student='00000000-0000-0000-0000-000000000020', teacher='00000000-0000-0000-0000-000000000010'
const peer='00000000-0000-0000-0000-000000000021',task='20000000-0000-0000-0000-000000000002'
async function asUser(id,run){await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);try{return await run()}finally{await db.exec('reset role')}}
try{
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(await read('supabase/migrations/20260718_003_course_workspace.sql'))
  await db.exec(`create role service_role;create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,metadata jsonb);
    alter table storage.objects enable row level security; grant usage on schema storage to authenticated;
    grant select,insert,delete on storage.objects to authenticated;
    create function private.is_active_account(uuid) returns boolean language sql stable as $$ select true $$;`)
  await db.exec(await read('supabase/migrations/20261025020000_assignment_attachments.sql'))
  await db.exec(await read('supabase/migrations/20261025030000_assignment_submission_revision.sql'))
  await db.exec(await read('supabase/migrations/20261025040000_assignment_points.sql'))
  const revision=(await db.query('select updated_at::text from tasks where id=$1',[task])).rows[0].updated_at
  await asUser(teacher,()=>db.query('select public.set_assignment_max_points($1,$2,20)',[task,revision]))
  const operation='40000000-0000-0000-0000-000000000001'
  const submit=(revision,content='Work',ids=[],op=operation)=>db.query('select * from public.submit_course_assignment($1,$2,$3,$4,$5)',[task,revision,content,ids,op])
  const first=(await asUser(student,()=>submit(null))).rows[0]
  assert.equal(first.content,'Work')
  assert.equal((await asUser(student,()=>submit(null,'Retry should not overwrite'))).rows[0].content,'Work')
  assert.equal((await asUser(peer,()=>db.query('select * from assignment_submissions'))).rows.length,0)
  await assert.rejects(asUser(student,()=>db.query("update assignment_submissions set grade=100 where id=$1",[first.id])),/permission/i)
  const upload=(await asUser(student,()=>db.query("select * from public.begin_assignment_upload($1,'work.pdf','application/pdf',12)",[task]))).rows[0]
  const newOperation='40000000-0000-0000-0000-000000000002'
  await assert.rejects(asUser(student,()=>submit(first.updated_at,'',[upload.id],newOperation)),/upload|file/i)
  await db.query("insert into storage.objects(bucket_id,name,metadata) values('assignment-files',$1,'{\"size\":12,\"mimetype\":\"application/pdf\"}')",[upload.storage_path])
  const revised=(await asUser(student,()=>submit(first.updated_at,'',[upload.id],newOperation))).rows[0]
  assert.equal(revised.status,'submitted')
  assert.equal((await asUser(teacher,()=>db.query('select * from assignment_uploads'))).rows.length,1)
  await assert.rejects(asUser(student,()=>submit(first.updated_at,'Stale',[],'40000000-0000-0000-0000-000000000003')),/changed/i)
  const review=(status,grade)=>db.query('select * from public.review_course_submission($1,$2,$3,$4,$5)',[revised.id,revised.updated_at,status,grade,'Review'])
  await assert.rejects(asUser(student,()=>review('graded',99)),/permission/i)
  await assert.rejects(asUser(teacher,()=>review('graded',21)),/maximum/i)
  const graded=(await asUser(teacher,()=>review('graded',0))).rows[0]
  assert.equal(Number(graded.grade),0)
  await assert.rejects(asUser(student,()=>submit(graded.updated_at,'Changed',[],'40000000-0000-0000-0000-000000000003')),/graded/i)
  const returned=(await asUser(teacher,()=>db.query('select * from public.review_course_submission($1,$2,$3,$4,$5)',[graded.id,graded.updated_at,'returned',null,'Revise']))).rows[0]
  assert.equal(returned.grade,null)
  assert.equal((await db.query('select count(*)::int n from assignment_review_history')).rows[0].n,2)
  assert.equal(Number((await db.query("select max_points from assignment_review_history where status='graded'")).rows[0].max_points),20)
  assert.equal((await asUser(student,()=>submit(returned.updated_at,'Revised',[],'40000000-0000-0000-0000-000000000004'))).rows[0].feedback,null)
  const pointsRevision=(await db.query('select updated_at::text from tasks where id=$1',[task])).rows[0].updated_at
  await assert.rejects(asUser(teacher,()=>db.query('select public.set_assignment_max_points($1,$2,10)',[task,pointsRevision])),/locked/i)
  await assert.rejects(asUser(teacher,()=>db.query('update tasks set max_points_locked=false where id=$1',[task])),/locked/i)
  console.log('Submission retries, revisions, private files, grading and review history passed')
}finally{await db.close()}
