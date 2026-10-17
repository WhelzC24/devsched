import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const instructor = '00000000-0000-0000-0000-000000000010'
const student = '00000000-0000-0000-0000-000000000020'
const outsider = '00000000-0000-0000-0000-000000000030'
const admin = '00000000-0000-0000-0000-000000000040'
const otherInstructor = '00000000-0000-0000-0000-000000000050'
const section = '30000000-0000-0000-0000-000000000001'
const otherSection = '30000000-0000-0000-0000-000000000002'
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const db = new PGlite()

async function asUser(userId, operation, role = 'authenticated') {
  await db.exec(`set role ${role}`)
  await db.query('select set_config($1, $2, false)', ['request.jwt.claim.sub', userId ?? ''])
  try {
    return await operation()
  } finally {
    await db.exec('reset role')
    await db.query('select set_config($1, $2, false)', ['request.jwt.claim.sub', ''])
  }
}

async function rejected(operation) {
  let failed = false
  try { await operation() } catch { failed = true }
  assert.equal(failed, true, 'write should be denied by database policy')
}

try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(`
    insert into public.profiles(id, role) values ('${otherInstructor}', 'instructor');
    insert into public.course_sections(id, instructor_id) values ('${otherSection}', '${otherInstructor}');
  `)
  await db.exec(await read('supabase/migrations/20261017235549_course_calendar_events.sql'))

  const created = await asUser(instructor, () => db.query(`
    insert into public.course_calendar_events(section_id, created_by, title, event_date, start_time, end_time)
    values ('${section}', '${instructor}', 'Section lecture', '2026-12-31', '08:00', '09:00')
    returning id
  `))
  const id = created.rows[0].id

  for (const userId of [student, instructor, admin]) {
    const visible = await asUser(userId, () => db.query('select id from public.course_calendar_events'))
    assert.deepEqual(visible.rows.map(row => row.id), [id], `${userId} should see the class`)
  }
  for (const userId of [outsider, otherInstructor]) {
    const hidden = await asUser(userId, () => db.query('select id from public.course_calendar_events'))
    assert.equal(hidden.rows.length, 0, `${userId} should not see the class`)
  }
  await db.exec(`update public.profiles set role = 'instructor' where id = '${student}'`)
  const formerStudentRead = await asUser(student, () => db.query('select id from public.course_calendar_events'))
  assert.equal(formerStudentRead.rows.length, 0, 'an old enrollment cannot retain student-only read access after a role change')
  await db.exec(`update public.profiles set role = 'student' where id = '${student}'`)
  await rejected(() => asUser(null, () => db.query('select id from public.course_calendar_events'), 'anon'))
  await rejected(() => asUser(student, () => db.query(`
    insert into public.course_calendar_events(section_id, created_by, title, event_date)
    values ('${section}', '${student}', 'Forged student class', '2026-12-31')
  `)))
  await rejected(() => asUser(otherInstructor, () => db.query(`
    insert into public.course_calendar_events(section_id, created_by, title, event_date)
    values ('${section}', '${otherInstructor}', 'Wrong instructor', '2026-12-31')
  `)))
  await rejected(() => asUser(instructor, () => db.query(`
    insert into public.course_calendar_events(section_id, created_by, title, event_date)
    values ('${section}', '${student}', 'Forged creator', '2026-12-31')
  `)))

  const blockedUpdate = await asUser(otherInstructor, () => db.query(
    'update public.course_calendar_events set title = $1 where id = $2 returning id',
    ['Wrong edit', id],
  ))
  assert.equal(blockedUpdate.rows.length, 0)
  await rejected(() => asUser(instructor, () => db.query(
    'update public.course_calendar_events set section_id = $1 where id = $2',
    [otherSection, id],
  )))
  const updated = await asUser(instructor, () => db.query(
    'update public.course_calendar_events set title = $1 where id = $2 returning title',
    ['Revised lecture', id],
  ))
  assert.equal(updated.rows[0].title, 'Revised lecture')

  await db.exec(`update public.profiles set role = 'student' where id = '${instructor}'`)
  const formerInstructorRead = await asUser(instructor, () => db.query('select id from public.course_calendar_events'))
  assert.equal(formerInstructorRead.rows.length, 0, 'a changed role cannot retain instructor-only read access')
  const formerInstructorUpdate = await asUser(instructor, () => db.query(
    'update public.course_calendar_events set title = $1 where id = $2 returning id', ['Wrong role', id],
  ))
  assert.equal(formerInstructorUpdate.rows.length, 0, 'a changed role cannot update the class')
  const formerInstructorDelete = await asUser(instructor, () => db.query(
    'delete from public.course_calendar_events where id = $1 returning id', [id],
  ))
  assert.equal(formerInstructorDelete.rows.length, 0, 'a changed role cannot delete the class')
  await db.exec(`update public.profiles set role = 'instructor' where id = '${instructor}'`)

  const removed = await asUser(admin, () => db.query(
    'delete from public.course_calendar_events where id = $1 returning id', [id],
  ))
  assert.equal(removed.rows[0].id, id)

  await db.exec(`
    create table public.institutional_events (
      id uuid primary key default gen_random_uuid(),
      created_by uuid not null references public.profiles(id),
      title text not null,
      event_date date not null
    );
    alter table public.institutional_events enable row level security;
    grant select, insert, update, delete on public.institutional_events to authenticated;
    create policy "Anyone can read institutional events" on public.institutional_events
      for select to authenticated using (true);
    create policy "Users can insert institutional events" on public.institutional_events
      for insert to authenticated with check (created_by = auth.uid());
    create policy "Users can update own institutional events" on public.institutional_events
      for update to authenticated using (created_by = auth.uid());
    create policy "Users and admins can delete institutional events" on public.institutional_events
      for delete to authenticated using (created_by = auth.uid());
    insert into public.institutional_events(id, created_by, title, event_date)
      values ('40000000-0000-0000-0000-000000000001', '${instructor}', 'Legacy campus class', '2026-12-31');
  `)
  await db.exec(await read('docs/superpowers/pending-migrations/20261016065200_institutional_events_admin_writes.sql'))
  for (const userId of [student, instructor]) {
    const legacy = await asUser(userId, () => db.query('select title from public.institutional_events'))
    assert.equal(legacy.rows[0].title, 'Legacy campus class')
    await rejected(() => asUser(userId, () => db.query(`
      insert into public.institutional_events(created_by, title, event_date)
      values ('${userId}', 'Unauthorized campus event', '2027-01-01')
    `)))
    const changed = await asUser(userId, () => db.query(`
      update public.institutional_events set title = 'Unauthorized edit'
      where id = '40000000-0000-0000-0000-000000000001' returning id
    `))
    assert.equal(changed.rows.length, 0)
    const deleted = await asUser(userId, () => db.query(`
      delete from public.institutional_events
      where id = '40000000-0000-0000-0000-000000000001' returning id
    `))
    assert.equal(deleted.rows.length, 0)
  }
  const campus = await asUser(admin, () => db.query(`
    insert into public.institutional_events(created_by, title, event_date)
    values ('${admin}', 'Admin campus notice', '2027-01-01') returning id
  `))
  assert.equal(campus.rows.length, 1)
  console.log('PASS: course class role matrix and admin-only campus event writes')
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  await db.close()
}
