import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
const db = new PGlite()
const teacher = '00000000-0000-0000-0000-000000000010', student = '00000000-0000-0000-0000-000000000020'
const course = '30000000-0000-0000-0000-000000000001'
const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')
async function asUser(id, fn) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id])
  try { return await fn() } finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub','',false)") }
}
const rpc = (id, name, args) => asUser(id, async () => (await db.query(`select to_jsonb(public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')})) result`, args)).rows[0].result)
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(`create role service_role; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz,raw_user_meta_data jsonb,invited_at timestamptz,encrypted_password text);
    alter table course_sections add name text default 'QA',add class_code text,add archived_at timestamptz;
    create table private.account_admission_config(id boolean primary key,enabled boolean);insert into private.account_admission_config values(true,true);
    create table private.account_admissions(user_id uuid primary key,state text);
    insert into private.account_admissions select id,'active' from profiles;
    create function private.is_active_account(p_user uuid) returns boolean language sql stable security definer as $$select p_user is not null and exists(select 1 from private.account_admissions where user_id=p_user and state='active')$$;
    create function public.get_account_admission() returns jsonb language sql security definer as $$select jsonb_build_object('state','active','request',null)$$;
    create function private.require_course_manager(p_id uuid) returns course_sections language plpgsql security definer set search_path='' as $$declare c public.course_sections;begin
      select * into c from public.course_sections where id=p_id for update;
      if c.id is null or c.instructor_id is distinct from auth.uid() then raise exception 'Course management permission required';end if;return c;end$$;
    insert into auth.users(id,email,email_confirmed_at,encrypted_password) values('${student}','student@bisu.edu.ph',now(),'existing-hash');`)
  await db.exec(await read('supabase/migrations/20261102010000_course_roster.sql'))
  await db.exec(await read('supabase/migrations/20261102030000_course_activation.sql'))
  await db.exec(await read('supabase/migrations/20261102040000_activation_password_gate.sql'))
  const existing = await rpc(teacher, 'save_course_roster_entry', [course, 'student@bisu.edu.ph', 'Existing', null])
  assert.equal((await rpc(teacher, 'begin_course_activation', [course, existing.id, randomUUID()])).status, 'existing-account')
  const row = await rpc(teacher, 'save_course_roster_entry', [course, 'new@bisu.edu.ph', 'New student', null])
  const operation = randomUUID()
  await assert.rejects(rpc(student, 'begin_course_activation', [course, row.id, operation]), /permission/i)
  const request = await rpc(teacher, 'begin_course_activation', [course, row.id, operation])
  assert.equal(request.status, 'reserved')
  assert.equal((await rpc(teacher, 'begin_course_activation', [course, row.id, operation])).status, 'pending', 'Retry must not send another email')
  assert.equal((await rpc(teacher, 'begin_course_activation', [course, row.id, randomUUID()])).status, 'pending')
  await assert.rejects(rpc(student, 'finish_course_activation', [request.request_id, true]), /permission/i)
  const invited = randomUUID()
  await db.query("insert into auth.users(id,email,email_confirmed_at,invited_at,encrypted_password) values($1,'new@bisu.edu.ph',now(),now(),'generated-unusable-invite-hash')", [invited])
  await db.query("insert into profiles(id,role) values($1,'student')", [invited])
  await db.query("insert into private.account_admissions values($1,'active')", [invited])
  assert.equal((await db.query('select private.is_active_account($1) active', [invited])).rows[0].active, false, 'Invited account cannot bypass password setup')
  assert.equal((await rpc(invited, 'get_account_admission', [])).requiresPassword, true)
  await assert.rejects(rpc(invited, 'complete_course_password_setup', []), /new password/i)
  await rpc(invited, 'begin_course_password_setup', [])
  await assert.rejects(rpc(invited, 'complete_course_password_setup', []), /new password/i)
  await db.query('update auth.users set encrypted_password=$1 where id=$2', ['new-hash', invited])
  await rpc(invited, 'complete_course_password_setup', [])
  assert.equal((await db.query('select private.is_active_account($1) active', [invited])).rows[0].active, true)
  assert.equal((await rpc(invited, 'get_account_admission', [])).requiresPassword, false)
  assert.equal((await db.query('select encrypted_password from auth.users where id=$1', [student])).rows[0].encrypted_password, 'existing-hash')
  console.log('PASS: roster-scoped activation authority, existing-account preservation, duplicate suppression, privileged completion and server-enforced password setup')
} catch (error) { console.error(error.message); process.exitCode = 1 }
finally { await db.close() }
