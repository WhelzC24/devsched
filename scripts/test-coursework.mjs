import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')
const instructor = '00000000-0000-0000-0000-000000000010'
const student = '00000000-0000-0000-0000-000000000020'
const other = '00000000-0000-0000-0000-000000000030'
const task = '20000000-0000-0000-0000-000000000002'
async function asUser(id, run) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
  try { return await run() } finally { await db.exec('reset role') }
}
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec('create function private.is_active_account(uuid) returns boolean language sql stable as $$ select true $$;')
  await db.exec(await read('supabase/migrations/20261025010000_coursework_editing.sql'))
  const initial = (await db.query('select updated_at::text from tasks where id=$1', [task])).rows[0].updated_at
  const edit = (revision, title = 'Revised') => db.query('select public.update_course_assignment($1,$2,$3,$4,$5,$6)', [task, revision, title, 'New instructions', null, 'high'])
  await assert.rejects(asUser(student, () => edit(initial)), /permission/i)
  await assert.rejects(asUser(other, () => edit(initial)), /permission/i)
  await assert.rejects(asUser(instructor, () => edit(initial, '   ')), /title/i)
  await asUser(instructor, () => edit(initial))
  await assert.rejects(asUser(instructor, () => edit(initial, 'Stale overwrite')), /changed/i)
  const row = (await db.query('select title, description, instructions_edited_at, section_id from tasks where id=$1', [task])).rows[0]
  assert.equal(row.title, 'Revised')
  assert.equal(row.description, 'New instructions')
  assert.ok(row.instructions_edited_at)
  assert.equal(row.section_id, '30000000-0000-0000-0000-000000000001')
  console.log('Coursework edit authorization, validation and revision assertions passed')
} finally { await db.close() }
