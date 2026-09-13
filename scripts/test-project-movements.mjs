import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const db = new PGlite()
try {
  await db.exec(await read('supabase/tests/fixtures/project_task_schema.sql'))
  await db.exec(await read('supabase/migrations/20260909_001_limit_task_status_updates_to_owner_or_assignee.sql'))
  const notifications = await read('supabase/migrations/20260618_001_notifications_and_audit.sql')
  const start = notifications.indexOf('create or replace function notify_task_completed()')
  const end = notifications.indexOf('for each row execute function notify_task_completed();', start)
  if (start < 0 || end < 0) throw Error('Completion trigger fixture source not found')
  await db.exec(notifications.slice(start, end + 'for each row execute function notify_task_completed();'.length))
  if (!process.argv.includes('--before')) await db.exec(await read('supabase/migrations/20260912140438_log_project_task_movements.sql'))
  await db.exec(await read('supabase/tests/project_task_movement.sql'))
  console.log('PASS: movement, actor, metadata, no-op, retry, RLS denial, personal task, rollback, completion notifications')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally { await db.close() }
