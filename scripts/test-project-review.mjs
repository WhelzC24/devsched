import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
const db = new PGlite()
const teacher = '00000000-0000-0000-0000-000000000010', leader = '00000000-0000-0000-0000-000000000020', member = '00000000-0000-0000-0000-000000000021', other = '00000000-0000-0000-0000-000000000030', admin = '00000000-0000-0000-0000-000000000040'
const project = '10000000-0000-0000-0000-000000000001', personal = '10000000-0000-0000-0000-000000000003', course = '30000000-0000-0000-0000-000000000001'
const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8')
async function asUser(id, run) {
  await db.exec('set role authenticated'); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id])
  try { return await run() } finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub','',false)") }
}
const review = (actor, action, revision, operation = randomUUID(), feedback = 'Review feedback', target = project) => asUser(actor, async () => (await db.query('select public.review_course_project($1,$2,$3,$4,$5) result', [target, action, revision, operation, feedback])).rows[0].result)
const submit = (action, revision) => asUser(leader, () => db.query('select public.set_project_submission($1,$2,$3,$4)', [project, action, revision, randomUUID()]))
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(await read('supabase/migrations/20260920_002_enforce_project_task_authority.sql'))
  await db.exec(`alter table course_sections add archived_at timestamptz;
    create function private.is_active_account(u uuid) returns boolean language sql stable security definer as $$select u is not null$$;
    create function private.require_course_manager(p_id uuid) returns course_sections language plpgsql security definer set search_path='' as $$declare c public.course_sections;begin
      select * into c from public.course_sections where id=p_id for update;
      if c.id is null or not exists(select 1 from public.profiles where id=auth.uid() and (role='admin' or (role='instructor' and c.instructor_id=id))) then raise exception 'Course review permission required' using errcode='42501';end if;return c;end$$;`)
  await db.exec(await read('supabase/migrations/20261025060000_project_submission.sql'))
  await db.exec(await read('supabase/migrations/20261102060000_project_review.sql'))
  await asUser(leader, () => db.query("update tasks set status='completed' where project_id=$1", [project]))
  await submit('submit', 0)
  const initialNotifications = (await db.query('select count(*)::int n from notifications')).rows[0].n
  for (const actor of [leader, member, other]) await assert.rejects(review(actor, 'accept', 1), /permission/i)
  await assert.rejects(review(teacher, 'accept', 0), /revision|changed/i)
  await assert.rejects(review(teacher, 'accept', 1, randomUUID(), '', personal), /course|permission/i)
  const operation = randomUUID()
  const accepted = await review(teacher, 'accept', 1, operation, 'Accepted')
  assert.equal(accepted.review_outcome, 'accepted'); assert.equal(accepted.submission_revision, 2)
  assert.equal(accepted.outcome.reviewed_revision, 1); assert.equal(accepted.outcome.applied_revision, 2)
  assert.equal((await db.query('select count(*)::int n from notifications')).rows[0].n, initialNotifications + 3)
  assert.deepEqual((await db.query("select user_id from notifications where title='Project accepted' order by user_id")).rows.map(row => row.user_id), [leader, member, '00000000-0000-0000-0000-000000000022'])
  await assert.rejects(review(teacher, 'accept', 2), /already|changed/i)
  await assert.rejects(review(teacher, 'accept', 1, operation, 'Changed on retry'), /different/i)
  await assert.rejects(asUser(admin, () => db.query("update projects set review_outcome='returned' where id=$1", [project])), /review|transition/i)
  await submit('unsubmit', 2)
  const retry = await review(teacher, 'accept', 1, operation, 'Accepted')
  assert.equal(retry.replayed, true); assert.equal(retry.submission_revision, 3); assert.equal(retry.submission_state, 'in_progress')
  assert.equal((await db.query('select count(*)::int n from notifications')).rows[0].n, initialNotifications + 3, 'Retry emits no second notification')
  await submit('submit', 3)
  const returned = await review(teacher, 'return', 4)
  assert.equal(returned.submission_state, 'in_progress'); assert.equal(returned.review_outcome, 'returned'); assert.equal(returned.review_revision, 5)
  await asUser(leader, () => db.query("update tasks set title='Student can revise' where project_id=$1 and created_by=$2", [project, leader]))
  await db.query('update course_sections set archived_at=now() where id=$1', [course])
  await assert.rejects(review(teacher, 'accept', 5), /archived/i)
  await db.query('update course_sections set archived_at=null,instructor_id=$1 where id=$2', [other, course])
  await assert.rejects(review(teacher, 'accept', 1, operation, 'Accepted'), /permission/i)
  await assert.rejects(asUser(leader, () => db.query('delete from project_review_events where project_id=$1', [project])), /permission/i)
  assert.equal((await db.query('select count(*)::int n from project_review_events')).rows[0].n, 2)
  console.log('PASS: authorized revision-bound project review, acceptance/return, stale and mismatched retries, preserved newer state, notification deduplication and student revision unlock')
} catch (error) { console.error(error.code === 'ERR_ASSERTION' ? error.stack : error.message); process.exitCode = 1 }
finally { await db.close() }
