import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
const db = new PGlite()
const teacher = '00000000-0000-0000-0000-000000000010', student = '00000000-0000-0000-0000-000000000020', other = '00000000-0000-0000-0000-000000000030'
const course = '30000000-0000-0000-0000-000000000001'
async function read(actor, ids) {
  await db.exec('set role authenticated'); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [actor])
  try { return (await db.query('select get_student_last_signins($1) result', [ids])).rows[0].result }
  finally { await db.exec('reset role') }
}
try {
  await db.exec(await readFile(new URL('../supabase/tests/fixtures/project_authority_schema.sql', import.meta.url), 'utf8'))
  await db.exec(`create table auth.users(id uuid primary key,last_sign_in_at timestamptz);
    alter table course_sections add archived_at timestamptz;
    create function private.is_active_account(u uuid) returns boolean language sql stable as $$select u is not null$$;`)
  await db.query("insert into auth.users(id,last_sign_in_at) values($1,'2026-11-03T01:00:00Z'),($2,null)", [student, '00000000-0000-0000-0000-000000000021'])
  await db.exec(await readFile(new URL('../supabase/migrations/20261103020000_student_signin_visibility.sql', import.meta.url), 'utf8'))
  const result = await read(teacher, [student, student, '00000000-0000-0000-0000-000000000021'])
  assert.equal(result.length, 2)
  assert.equal(new Date(result.find(row => row.student_id === student).last_sign_in_at).toISOString(), '2026-11-03T01:00:00.000Z')
  assert.equal(result.find(row => row.student_id !== student).last_sign_in_at, null)
  await assert.rejects(read(student, [student]), /permission/i)
  await assert.rejects(read(other, [student]), /permission/i)
  await assert.rejects(read(teacher, [other]), /permission/i)
  await assert.rejects(read('00000000-0000-0000-0000-000000000099', []), /permission/i)
  await db.query('update course_sections set instructor_id=$1 where id=$2', [other, course])
  await assert.rejects(read(teacher, [student]), /permission/i)
  await db.query('update course_sections set instructor_id=$1,archived_at=now() where id=$2', [teacher, course])
  await assert.rejects(read(teacher, [student]), /permission/i)
  console.log('PASS: current handled-course student sign-in visibility, unknown timestamps, duplicate IDs, student/unrelated denial, reassignment and archive')
} catch (error) { console.error(error.code === 'ERR_ASSERTION' ? error.stack : error.message); process.exitCode = 1 }
finally { await db.close() }
