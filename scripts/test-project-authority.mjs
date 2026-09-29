import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const db = new PGlite()
const invalidMembershipDb = new PGlite()

try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(await read('supabase/migrations/20260920_002_enforce_project_task_authority.sql'))
  await db.exec('revoke usage on schema private from authenticated')
  await db.exec(await read('supabase/migrations/20260928_001_grant_private_schema_usage.sql'))
  await db.exec(await read('supabase/migrations/20260928_002_restrict_private_helper_execution.sql'))
  await db.exec(await read('supabase/migrations/20260920_003_project_announcements.sql'))
  await db.exec(await read('supabase/tests/project_authority.sql'))

  const privateFunctionGrants = await db.query(`
    select
      p.proname,
      has_function_privilege('public', p.oid, 'EXECUTE') as public_execute,
      has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private'
      and p.proname in (
        'is_enrolled_in_section',
        'is_project_member',
        'set_course_section_class_code'
      )
    order by p.proname
  `)
  const grantsByFunction = Object.fromEntries(
    privateFunctionGrants.rows.map(grant => [grant.proname, grant])
  )
  if (
    grantsByFunction.is_enrolled_in_section?.public_execute ||
    !grantsByFunction.is_enrolled_in_section?.authenticated_execute ||
    grantsByFunction.is_project_member?.public_execute ||
    !grantsByFunction.is_project_member?.authenticated_execute ||
    grantsByFunction.set_course_section_class_code?.public_execute ||
    grantsByFunction.set_course_section_class_code?.authenticated_execute
  ) {
    throw new Error('private helper execution grants are broader than required')
  }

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
