import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
const db = new PGlite()
const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8')
const teacher = '00000000-0000-0000-0000-000000000010', student = '00000000-0000-0000-0000-000000000020'
const course = '30000000-0000-0000-0000-000000000001'
const ids = [50, 51, 52].map(value => `00000000-0000-0000-0000-0000000000${value}`)
async function actor(id, query, values = []) {
  await db.exec('set role authenticated'); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id])
  try { return (await db.query(query, values)).rows } finally { await db.exec('reset role') }
}
const context = async (id = teacher) => (await actor(id, 'select get_automatic_grouping_context($1) result', [course]))[0].result
const save = async (groups, snapshot, operation = randomUUID(), id = teacher) => (await actor(id, 'select create_automatic_course_groups($1,$2,$3,$4::jsonb,null) result', [course, operation, snapshot, JSON.stringify(groups)]))[0].result
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(await read('supabase/migrations/20260920_002_enforce_project_task_authority.sql'))
  await db.exec(`alter table course_sections add archived_at timestamptz,add management_revision bigint default 0;
    alter table profiles add full_name text,add full_name_encrypted bytea;
    create function private.decrypt_profile_value(value bytea) returns text language sql as $$select convert_from(value,'utf8')$$;
    create function private.is_active_account(u uuid) returns boolean language sql stable as $$select u is not null$$;
    create function private.require_course_manager(p_id uuid) returns course_sections language plpgsql security definer set search_path='' as $$declare c public.course_sections;begin
      select * into c from public.course_sections where id=p_id for update;
      if c.id is null or not exists(select 1 from public.profiles where id=auth.uid() and (role='admin' or (role='instructor' and c.instructor_id=id))) then raise exception 'Course permission required' using errcode='42501';end if;return c;end$$;`)
  for (const id of ids) {
    await db.query("insert into profiles(id,role,full_name) values($1,'student','Grouping QA')", [id])
    await db.query('insert into enrollments(section_id,student_id) values($1,$2)', [course, id])
  }
  await db.exec(await read('supabase/migrations/20261103010000_automatic_grouping.sql'))
  const preview = await context()
  assert.deepEqual(preview.students.map(row => row.id), ids)
  await assert.rejects(context(student), /permission/i)
  const groups = [{ name: 'Group 1', memberIds: ids.slice(0, 2), leaderId: ids[0] }, { name: 'Group 2', memberIds: ids.slice(2), leaderId: ids[2] }]
  const count = async () => Number((await db.query('select count(*) n from projects')).rows[0].n)
  const before = await count()
  await assert.rejects(save([{ ...groups[0], leaderId: teacher }], preview.snapshot), /leader/i)
  await assert.rejects(save([groups[0], groups[0]], preview.snapshot), /once|duplicate/i)
  await assert.rejects(save([{ ...groups[0], memberIds: [student], leaderId: student }], preview.snapshot), /eligible/i)
  await assert.rejects(save([groups[0], { ...groups[1], name: '' }], preview.snapshot), /name|title/i)
  assert.equal(await count(), before)
  await db.query('delete from enrollments where section_id=$1 and student_id=$2', [course, ids[2]])
  await assert.rejects(save(groups, preview.snapshot), /changed/i)
  await db.query('insert into enrollments(section_id,student_id) values($1,$2)', [course, ids[2]])
  const operation = randomUUID()
  const created = await save(groups, preview.snapshot, operation)
  assert.equal(created.length, 2)
  assert.equal(await count(), before + 2)
  assert.deepEqual(await save(groups, preview.snapshot, operation), created)
  assert.equal(await count(), before + 2)
  assert.equal((await context()).students.length, 0)
  await assert.rejects(save(groups, preview.snapshot), /changed/i)
  await assert.rejects(save([{ ...groups[0], name: 'Changed' }, groups[1]], preview.snapshot, operation), /different/i)
  await db.query('update course_sections set archived_at=now() where id=$1', [course])
  await assert.rejects(save(groups, preview.snapshot, operation), /archived/i)
  console.log('PASS: ungrouped enrolled students only, current authority, balanced batch validation, stale preview, atomic failure and retry-safe creation')
} catch (error) { console.error(error.code === 'ERR_ASSERTION' ? error.stack : error.message); process.exitCode = 1 }
finally { await db.close() }
