import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

const db = new PGlite()

try {
  await db.exec(`
    create table public.project_comments (
      id uuid primary key,
      body text not null,
      updated_at timestamptz not null default now()
    );
    insert into public.project_comments (id, body, updated_at)
    values ('00000000-0000-0000-0000-000000000001', 'Original', '2026-10-10T00:00:00.000Z');
  `)
  await db.exec(await readFile(new URL('../supabase/migrations/20261013042741_touch_project_comment_updated_at.sql', import.meta.url), 'utf8'))

  await db.exec(`
    update public.project_comments
    set body = 'Server revision'
    where id = '00000000-0000-0000-0000-000000000001';

    update public.project_comments
    set body = 'Stale offline revision'
    where id = '00000000-0000-0000-0000-000000000001'
      and updated_at = '2026-10-10T00:00:00.000Z';
  `)

  const result = await db.query(`
    select body, updated_at > '2026-10-10T00:00:00.000Z' as revision_advanced
    from public.project_comments
    where id = '00000000-0000-0000-0000-000000000001';
  `)
  const row = result.rows[0]
  if (!row?.revision_advanced || row.body !== 'Server revision') {
    throw new Error('project comment revision trigger did not protect against a stale update')
  }
  console.log('PASS: project comment revisions advance and reject stale writes')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await db.close()
}
