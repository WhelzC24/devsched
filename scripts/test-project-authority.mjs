import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const db = new PGlite()
const invalidMembershipDb = new PGlite()

try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(await read('supabase/migrations/20260920_002_enforce_project_task_authority.sql'))
  await db.exec(await read('supabase/migrations/20260920_003_project_announcements.sql'))
  await db.exec(await read('supabase/tests/project_authority.sql'))

  await invalidMembershipDb.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await invalidMembershipDb.exec(`
    insert into public.project_members(project_id, user_id, role)
    values (
      '10000000-0000-0000-0000-000000000001',
      '00000000-0000-0000-0000-000000000030',
      'member'
    )
  `)
  let rejectedOutsider = false
  try {
    await invalidMembershipDb.exec(await read('supabase/migrations/20260920_002_enforce_project_task_authority.sql'))
  } catch (error) {
    rejectedOutsider = error.message.includes('is not enrolled in its section')
  }
  if (!rejectedOutsider) throw new Error('authority migration accepted a non-enrolled course-project member')

  console.log('PASS: project authority, task scopes, roster transitions, protected fields, announcements')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await db.close()
  await invalidMembershipDb.close()
}
