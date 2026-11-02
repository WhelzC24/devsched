import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')
const teacher = '00000000-0000-0000-0000-000000000010'
const student = '00000000-0000-0000-0000-000000000020'
const other = '00000000-0000-0000-0000-000000000030'
const course = '30000000-0000-0000-0000-000000000001'
const destination = '30000000-0000-0000-0000-000000000002'
async function asUser(id, run) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id ?? ''])
  try { return await run() }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub','',false)") }
}
const rpc = async (actor, sql, args = []) => asUser(actor, async () => (await db.query(sql, args)).rows)
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(`create role service_role;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz,raw_user_meta_data jsonb);
    alter table course_sections add name text default 'Roster QA',add class_code text,add archived_at timestamptz;
    alter table profiles add full_name text,add full_name_encrypted bytea;
    create function private.decrypt_profile_value(value bytea) returns text language sql as $$select convert_from(value,'utf8')$$;
    create function private.is_active_account(u uuid) returns boolean language sql stable as $$select u is not null$$;
    create function private.require_course_manager(p_id uuid) returns course_sections language plpgsql security definer set search_path='' as $$
      declare c public.course_sections;begin
        select * into c from public.course_sections where id=p_id for update;
        if c.id is null or not exists(select 1 from public.profiles where id=auth.uid() and (role='admin' or (role='instructor' and c.instructor_id=id))) then
          raise exception 'Current course management permission is required.' using errcode='42501'; end if;return c;end$$;
    insert into auth.users values('${student}','student@bisu.edu.ph',now(),null,null,'{}'),('${other}','other@bisu.edu.ph',now(),null,null,'{}'),('00000000-0000-0000-0000-000000000021','peer@bisu.edu.ph',now(),null,null,'{}');
    update course_sections set class_code='ROSTER-QA' where id='${course}';
    insert into course_sections(id,instructor_id,class_code) values('${destination}','${teacher}','SECOND-QA');`)
  await db.exec(await read('supabase/migrations/20261102010000_course_roster.sql'))
  await db.exec(await read('supabase/migrations/20261102020000_course_roster_sources.sql'))
  await db.exec(await read('supabase/migrations/20261102050000_course_join_entry.sql'))
  const clientKey = 'a'.repeat(64)
  assert.equal((await db.query('select public.resolve_course_join_code($1,$2) result', ['SECOND-QA', clientKey])).rows[0].result.name, 'Roster QA')
  assert.equal((await db.query('select public.resolve_course_join_code($1,$2) result', ['WRONG-CODE', clientKey])).rows[0].result, null)
  for (let i = 0; i < 28; i++) await db.query('select public.resolve_course_join_code($1,$2)', ['WRONG-CODE', clientKey])
  await assert.rejects(db.query('select public.resolve_course_join_code($1,$2)', ['SECOND-QA', clientKey]), /attempts/i)
  await assert.rejects(rpc(student, 'select public.resolve_course_join_code($1,$2)', ['SECOND-QA', 'b'.repeat(64)]), /permission/i)
  assert.equal((await rpc(teacher, 'select public.list_roster_source_courses() result'))[0].result.length, 2)
  assert.equal((await rpc(student, 'select public.list_roster_source_courses() result'))[0].result.length, 0)
  assert.equal((await db.query('select count(*)::int n from course_roster')).rows[0].n, 2, 'Existing enrolled identities are seeded without altering enrollment')
  await assert.rejects(rpc(student, 'select public.list_course_roster($1)', [course]), /permission/i)
  await assert.rejects(rpc(other, 'select public.save_course_roster_entry($1,$2,$3,$4)', [course, 'x@bisu.edu.ph', 'X', '123456']), /permission/i)
  await rpc(teacher, 'select public.save_course_roster_entry($1,$2,$3,$4)', [destination, '  STUDENT@bisu.edu.ph ', 'Student', '123456'])
  assert.equal((await db.query('select count(*)::int n from enrollments where section_id=$1', [destination])).rows[0].n, 0, 'Approval is not enrollment')
  assert.equal((await rpc(student, 'select public.check_course_join_eligibility($1) result', [destination]))[0].result.eligible, true)
  assert.equal((await rpc(other, 'select public.check_course_join_eligibility($1) result', [destination]))[0].result.eligible, false)
  await db.exec('grant insert on enrollments to authenticated; update private.course_access_config set strict_joining=true where id;')
  await assert.rejects(rpc(other, 'insert into enrollments(section_id,student_id) values($1,$2)', [destination, other]), /roster/i)
  assert.equal((await rpc(student, 'select public.get_course_join_context($1) result', [destination]))[0].result.courseId, destination)
  assert.equal((await rpc(other, 'select public.get_course_join_context($1) result', [destination]))[0].result, null)
  await assert.rejects(rpc(other, 'select public.join_approved_course($1)', ['SECOND-QA']), /roster/i)
  await assert.rejects(rpc(student, 'select public.join_approved_course($1,$2)', ['SECOND-QA', course]), /changed/i)
  assert.equal((await db.query('select count(*)::int n from enrollments where section_id=$1', [destination])).rows[0].n, 0)
  await db.query('update auth.users set email_confirmed_at=null where id=$1', [student])
  await assert.rejects(rpc(student, 'select public.join_approved_course($1)', ['SECOND-QA']), /verified|confirm/i)
  await db.query('update auth.users set email_confirmed_at=now() where id=$1', [student])
  await rpc(student, 'select public.join_approved_course($1)', ['SECOND-QA'])
  await rpc(student, 'select public.join_approved_course($1)', ['SECOND-QA'])
  assert.equal((await db.query('select count(*)::int n from enrollments where section_id=$1', [destination])).rows[0].n, 1, 'Retries do not duplicate enrollment')
  const rows = (await rpc(teacher, 'select public.list_course_roster($1) result', [course]))[0].result
  const operation = randomUUID()
  const ids = rows.map(row => row.id)
  const imported = (await rpc(teacher, 'select public.import_course_roster($1,$2,$3,$4) result', [course, destination, ids, operation]))[0].result
  assert.deepEqual(imported, { added: 1, skipped: 1 })
  assert.deepEqual((await rpc(teacher, 'select public.import_course_roster($1,$2,$3,$4) result', [course, destination, ids, operation]))[0].result, imported)
  await assert.rejects(rpc(teacher, 'select public.import_course_roster($1,$2,$3,$4)', [course, destination, [randomUUID()], randomUUID()]), /selection/i)
  await assert.rejects(rpc(teacher, 'select public.import_course_roster($1,$2,$3,$4)', [course, destination, [], operation]), /operation|different/i)
  await rpc(teacher, 'select public.remove_course_roster_entry($1,$2)', [course, ids[0]])
  assert.equal((await db.query('select count(*)::int n from course_roster where section_id=$1', [destination])).rows[0].n, 2, 'Imports stay independent')
  assert.equal((await db.query('select count(*)::int n from enrollments where section_id=$1', [destination])).rows[0].n, 1)
  await db.query('update course_sections set archived_at=now() where id=$1', [destination])
  await assert.rejects(rpc(teacher, 'select public.save_course_roster_entry($1,$2,$3,$4)', [destination, 'x@bisu.edu.ph', 'X', '']), /archived/i)
  await assert.rejects(rpc(student, 'select public.join_approved_course($1)', ['SECOND-QA']), /available|archived/i)
  await db.query('update course_sections set archived_at=null,instructor_id=$1 where id=$2', [other, destination])
  await assert.rejects(rpc(teacher, 'select public.list_course_roster($1)', [destination]), /permission/i)
  await assert.rejects(rpc(student, "insert into course_roster(section_id,email,full_name) values($1,'intruder@bisu.edu.ph','X')", [destination]), /permission/i)
  assert.equal((await db.query("select has_function_privilege('anon','public.join_approved_course(text)','execute') allowed")).rows[0].allowed, false)
  console.log('PASS: verified-email roster, role isolation, independent retry-safe import, join authorization, enrollment preservation, archive/reassignment guards')
} catch (error) { console.error(error.message); process.exitCode = 1 }
finally { await db.close() }
