import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const database = new PGlite()

try {
  await database.exec(`
    create table project_activity (
      id text primary key,
      project_id text not null,
      actor_id text,
      action text not null,
      summary text not null,
      metadata jsonb not null default '{}'::jsonb
    );
  `)

  const migration = await readFile(
    new URL('../supabase/migrations/20261013042747_make_project_activity_offline_mutation_unique.sql', import.meta.url),
    'utf8',
  )
  await database.exec(migration)

  const mutationId = '56e2f6f7-c296-49fc-9bd5-1a01e0dbb8e4'
  await database.query(
    `insert into project_activity (id, project_id, actor_id, action, summary, metadata)
     values ('activity-1', 'project-1', 'student-1', 'added_task', 'added a task', jsonb_build_object('offline_mutation_id', $1::text))
     on conflict (offline_mutation_id) do nothing`,
    [mutationId],
  )
  await database.query(
    `insert into project_activity (id, project_id, actor_id, action, summary, metadata)
     values ('activity-2', 'project-1', 'student-1', 'added_task', 'added a task', jsonb_build_object('offline_mutation_id', $1::text))
     on conflict (offline_mutation_id) do nothing`,
    [mutationId],
  )

  const result = await database.query('select count(*)::integer as count from project_activity')
  assert.equal(result.rows[0]?.count, 1)
  console.log('PASS: project activity offline mutation IDs are idempotent')
} finally {
  await database.close()
}
