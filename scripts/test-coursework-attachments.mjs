import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
const db = new PGlite()
const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')
const student = '00000000-0000-0000-0000-000000000020'
const other = '00000000-0000-0000-0000-000000000021'
const instructor = '00000000-0000-0000-0000-000000000010'
const task = '20000000-0000-0000-0000-000000000002'
async function asUser(id, run) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
  try { return await run() } finally { await db.exec('reset role') }
}
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(`create role service_role; create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text, metadata jsonb);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated;
    grant select,insert,delete on storage.objects to authenticated;
    create function private.is_active_account(uuid) returns boolean language sql stable as $$ select true $$;
    create table assignment_submissions(id uuid primary key default gen_random_uuid(),task_id uuid references tasks(id),student_id uuid references profiles(id));`)
  await db.exec(await read('supabase/migrations/20261025020000_assignment_attachments.sql'))
  await db.exec(await read('supabase/migrations/20261025050000_assignment_file_retention.sql'))
  const begin = (size = 12) => db.query("select * from public.begin_assignment_upload($1,'answer.pdf','application/pdf',$2)", [task, size])
  await assert.rejects(asUser(instructor, () => begin()), /permission/i)
  await assert.rejects(asUser(student, () => begin(10485761)), /size/i)
  const upload = (await asUser(student, () => begin())).rows[0]
  assert.equal(upload.student_id, student)
  assert.ok(!upload.storage_path.includes('answer.pdf'))
  const normalized=(await asUser(student,()=>db.query("select * from public.begin_assignment_upload($1,'../../report.pdf','application/pdf',12)",[task]))).rows[0]
  assert.equal(normalized.original_name,'report.pdf')
  await assert.rejects(asUser(other, () => db.query("insert into storage.objects(bucket_id,name,metadata) values('assignment-files',$1,'{}')", [upload.storage_path])))
  await asUser(student, () => db.query("insert into storage.objects(bucket_id,name,metadata) values('assignment-files',$1,'{\"size\":12,\"mimetype\":\"application/pdf\"}')", [upload.storage_path]))
  assert.equal((await asUser(other, () => db.query('select * from assignment_uploads'))).rows.length, 0)
  assert.equal((await asUser(instructor, () => db.query('select * from storage.objects'))).rows.length, 0, 'staff cannot read unsubmitted drafts')
  await assert.rejects(asUser(student,()=>db.query('select public.expired_assignment_uploads()')),/permission/i)
  await db.query('update assignment_uploads set expires_at=clock_timestamp()-interval \'3 hours\' where id=$1',[normalized.id])
  const claims=(await db.query('select * from public.expired_assignment_uploads()')).rows
  assert.equal(claims.length,1)
  assert.equal(claims[0].id,normalized.id)
  assert.equal((await db.query('select * from public.expired_assignment_uploads()')).rows.length,0,'Active cleanup lease prevents duplicate workers')
  await db.query('delete from enrollments where student_id=$1', [student])
  assert.equal((await asUser(student, () => db.query('select * from storage.objects'))).rows.length, 0, 'removed student loses file access')
  await db.query('delete from tasks where id=$1',[task])
  const retained=(await db.query('select task_id,storage_path from assignment_uploads where id=$1',[upload.id])).rows[0]
  assert.ok(retained,'Deleting an assignment must preserve cleanup metadata')
  assert.equal(retained.task_id,null)
  assert.equal(retained.storage_path,upload.storage_path)
  console.log('Private assignment upload ownership, limits and access assertions passed')
} finally { await db.close() }
