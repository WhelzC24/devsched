import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

const db = new PGlite()
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

try {
  await db.exec(`
    create table public.notifications (
      id uuid primary key,
      user_id uuid,
      type text not null,
      title text not null,
      message text not null,
      link text,
      read boolean not null default false,
      created_at timestamptz not null,
      audience text
    );

    create table public.notification_reads (
      notification_id uuid not null references public.notifications(id) on delete cascade,
      user_id uuid not null,
      primary key (notification_id, user_id)
    );

    insert into public.notifications
      (id, user_id, type, title, message, read, created_at, audience)
    values
      (
        '10000000-0000-0000-0000-000000000001',
        null,
        'announcement',
        'Role-targeted notice',
        'Students should see this once.',
        false,
        '2026-09-29T00:00:00Z',
        'students'
      ),
      (
        '20000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000001',
        'announcement',
        'Role-targeted notice',
        'Students should see this once.',
        true,
        '2026-09-29T00:00:00Z',
        null
      ),
      (
        '20000000-0000-0000-0000-000000000002',
        '30000000-0000-0000-0000-000000000002',
        'announcement',
        'Role-targeted notice',
        'Students should see this once.',
        false,
        '2026-09-29T00:00:00Z',
        null
      );
  `)

  await db.exec(await read('supabase/migrations/20260929_001_remove_redundant_role_broadcast_notifications.sql'))

  const remaining = await db.query(`
    select id, user_id, audience
    from public.notifications
    order by id
  `)
  if (
    remaining.rows.length !== 1
    || remaining.rows[0].id !== '10000000-0000-0000-0000-000000000001'
    || remaining.rows[0].user_id !== null
    || remaining.rows[0].audience !== 'students'
  ) {
    throw new Error('legacy personal announcement copies were not removed safely')
  }

  const receipts = await db.query(`
    select notification_id, user_id
    from public.notification_reads
    order by user_id
  `)
  if (
    receipts.rows.length !== 1
    || receipts.rows[0].notification_id !== '10000000-0000-0000-0000-000000000001'
    || receipts.rows[0].user_id !== '30000000-0000-0000-0000-000000000001'
  ) {
    throw new Error('the read legacy copy did not become a broadcast read receipt')
  }

  console.log('PASS: broadcast cleanup preserves personal read state')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await db.close()
}
