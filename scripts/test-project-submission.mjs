import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
const db = new PGlite()
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const teacher = '00000000-0000-0000-0000-000000000010'
const leader = '00000000-0000-0000-0000-000000000020'
const member = '00000000-0000-0000-0000-000000000021'
const individualOwner = '00000000-0000-0000-0000-000000000022'
const outsider = '00000000-0000-0000-0000-000000000030'
const admin = '00000000-0000-0000-0000-000000000040'
const group = '10000000-0000-0000-0000-000000000001'
const individual = '10000000-0000-0000-0000-000000000002'
const personal = '10000000-0000-0000-0000-000000000003'
const section = '30000000-0000-0000-0000-000000000001'
async function asUser(id, operation) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id ?? ''])
  try { return await operation() }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub','',false)") }
}
const transition = (actor, action = 'submit', revision = 0, operation = randomUUID(), project = group) => asUser(actor, async () => (await db.query('select public.set_project_submission($1,$2,$3,$4) result', [project, action, revision, operation])).rows[0].result)
try {
  await db.exec(await read('supabase/tests/fixtures/project_authority_schema.sql'))
  await db.exec(await read('supabase/migrations/20260920_002_enforce_project_task_authority.sql'))
  await db.exec(await read('supabase/migrations/20260920_003_project_announcements.sql'))
  const activityPolicy = await read('supabase/migrations/20260718_007_project_workspace_performance_advisor_fixes.sql')
  await db.exec(activityPolicy.slice(activityPolicy.indexOf('create policy "project_activity_members_insert"')).split(';')[0] + ';')
  // Match the real author FK; the shared fixture otherwise references profiles.
  await db.exec(`create table auth.users(id uuid primary key);
    insert into auth.users select id from public.profiles;
    alter table public.tasks drop constraint tasks_created_by_fkey;
    alter table public.tasks add constraint tasks_created_by_fkey foreign key(created_by) references auth.users(id) on delete cascade;
    alter table public.tasks drop constraint tasks_assigned_to_fkey;
    alter table public.tasks add constraint tasks_assigned_to_fkey foreign key(assigned_to) references public.profiles(id) on delete set null;`)
  await db.exec(`create table private.inactive_accounts(id uuid primary key);
    create function private.is_active_account(u uuid) returns boolean language sql stable security definer set search_path='' as $$ select u is not null and not exists(select 1 from private.inactive_accounts where id=u) $$;
    grant execute on function private.is_active_account(uuid) to authenticated;`)
  await db.exec(await read('supabase/migrations/20261025060000_project_submission.sql'))
  await db.exec(await read('supabase/migrations/20261125060000_project_task_progress_direction.sql'))
  const progressTask = randomUUID()
  await db.query("insert into tasks(id, project_id, title, status, created_by, assigned_to) values($1,$2,'Transferred work','todo',$3,$4)", [progressTask, group, teacher, member])
  const move = (actor, status) => asUser(actor, () => db.query('update tasks set status=$1 where id=$2 returning status', [status, progressTask]))
  assert.equal((await move(member, 'under_review')).rows[0].status, 'under_review')
  await assert.rejects(move(member, 'in_progress'), /leader/i)
  assert.equal((await move(member, 'completed')).rows[0].status, 'completed')
  await assert.rejects(move(member, 'todo'), /leader/i)
  assert.equal((await move(leader, 'todo')).rows[0].status, 'todo')
  await db.query('delete from tasks where id=$1', [progressTask])
  for (const actor of [member, outsider, teacher, admin, null]) await assert.rejects(transition(actor), /leader|owner|active account|permission/i)
  await assert.rejects(asUser(member, () => db.query("insert into project_activity(project_id,actor_id,action,summary) values($1,$2,'submitted','Forged submission')", [group, member])), /policy|permission/i)
  await assert.rejects(transition(leader), /open task/i)
  await asUser(leader, () => db.query("update tasks set status='completed' where project_id=$1 and status='todo'", [group]))
  await db.query("insert into tasks(project_id,title,status,created_by) values($1,'Cancelled scope','cancelled',$2)", [group, leader])
  const operation = randomUUID()
  const submitted = await transition(leader, 'submit', 0, operation)
  assert.equal(submitted.submission_state, 'submitted')
  assert.equal(submitted.submission_revision, 1)
  assert.equal(submitted.completed_tasks, 2)
  assert.equal(submitted.cancelled_tasks, 1)
  assert.equal(submitted.submitted_by, leader)
  assert.ok(submitted.submitted_at)
  await assert.rejects(asUser(admin, () => db.query('update projects set submission_revision=50 where id=$1', [group])), /submission|transition/i)
  await asUser(admin, () => db.query("update projects set name='Administrative metadata edit' where id=$1", [group]))
  const repeated = await transition(leader, 'submit', 0, operation)
  assert.equal(repeated.replayed, true)
  assert.equal(repeated.outcome.id, submitted.outcome.id)
  await assert.rejects(transition(leader, 'unsubmit', 0, operation), /different request/i)
  await assert.rejects(transition(leader, 'unsubmit', 0), /revision|changed/i)
  await assert.rejects(asUser(leader, () => db.query("insert into tasks(project_id,title,created_by) values($1,'Late task',$2)", [group, leader])), /submitted/i)
  await assert.rejects(asUser(leader, () => db.query("update tasks set title='Late edit' where project_id=$1", [group])), /submitted/i)
  await assert.rejects(asUser(member, () => db.query("update tasks set status='todo' where project_id=$1 and assigned_to=$2", [group, member])), /submitted/i)
  await assert.rejects(asUser(leader, () => db.query('delete from tasks where project_id=$1', [group])), /submitted/i)
  await asUser(teacher, () => db.query("update tasks set title='Personal still editable' where project_id is null and section_id is null and created_by=$1", [teacher]))
  await asUser(teacher, () => db.query("update tasks set title='Assignment still editable' where section_id=$1", [section]))
  const reopened = await transition(leader, 'unsubmit', 1)
  assert.equal(reopened.submission_state, 'in_progress')
  assert.equal(reopened.submission_revision, 2)
  assert.equal(reopened.submitted_at, null)
  const oldRetry = await transition(leader, 'submit', 0, operation)
  assert.equal(oldRetry.submission_state, 'in_progress', 'old retries return the CURRENT state')
  assert.equal(oldRetry.submission_revision, 2)
  assert.equal(oldRetry.outcome.submission_revision, 1)
  assert.equal((await db.query('select count(*)::int n from project_submission_events where project_id=$1', [group])).rows[0].n, 2)
  assert.equal((await db.query("select count(*)::int n from project_activity where project_id=$1 and action in ('submitted','unsubmitted')", [group])).rows[0].n, 2)
  await assert.rejects(asUser(leader, () => db.query("update projects set submission_state='submitted' where id=$1", [personal])), /submission|transition/i)
  await assert.rejects(asUser(leader, () => db.query("insert into projects(name,created_by,project_type,submission_state) values('Forged',$1,'individual','submitted')", [leader])), /submission|transition/i)
  assert.equal((await db.query("select has_table_privilege('authenticated','project_submission_events','INSERT') allowed")).rows[0].allowed, false)
  await assert.rejects(transition(individualOwner, 'submit', 0, randomUUID(), individual), /completed task|empty/i)
  await db.query("insert into tasks(project_id,title,status,created_by) values($1,'Cancelled only','cancelled',$2)", [individual, individualOwner])
  await assert.rejects(transition(individualOwner, 'submit', 0, randomUUID(), individual), /completed task/i)
  await db.query("insert into tasks(project_id,title,status,created_by) values($1,'Finished','completed',$2)", [individual, individualOwner])
  await db.query("insert into tasks(project_id,title,status,created_by) select $1,'Historical '||n,'completed',$2 from generate_series(1,1001) n", [individual, individualOwner])
  const solo = await transition(individualOwner, 'submit', 0, randomUUID(), individual)
  assert.equal(solo.completed_tasks, 1002, 'server counts are not limited to the HTTP page size')
  await db.query('insert into private.inactive_accounts values($1)', [individualOwner])
  await assert.rejects(transition(individualOwner, 'unsubmit', 1, randomUUID(), individual), /active account/i)
  await db.query('delete from private.inactive_accounts')
  await db.query('delete from enrollments where section_id=$1 and student_id=$2', [section, individualOwner])
  await assert.rejects(transition(individualOwner, 'unsubmit', 1, randomUUID(), individual), /enrolled|access|permission/i)
  await db.query('insert into project_members(project_id,user_id,role) values($1,$2,$3)', [personal, member, 'manager'])
  await assert.rejects(transition(leader, 'submit', 0, randomUUID(), personal), /ambiguous|leader/i)
  await db.query("update project_members set role='member' where project_id=$1 and user_id=$2", [group, leader])
  await db.query("update project_members set role='manager' where project_id=$1 and user_id=$2", [group, member])
  await assert.rejects(transition(leader, 'unsubmit', 1, operation), /leader|owner/i)
  await db.query("update projects set archived_at=now() where id=$1", [group])
  await assert.rejects(transition(member, 'submit', 2), /archived|inactive/i)
  await db.query('update projects set archived_at=null where id=$1', [group])
  const final = await transition(member, 'submit', 2)
  assert.equal(final.submission_revision, 3)
  const deniedHistory = await asUser(outsider, () => db.query('select id from project_submission_events where project_id=$1', [group]))
  assert.equal(deniedHistory.rows.length, 0)
  await assert.rejects(asUser(admin, () => db.query('update tasks set assigned_to=null where project_id=$1', [group])), /submitted/i)
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [admin])
  await db.query('delete from public.profiles where id=$1', [member])
  await db.query("select set_config('request.jwt.claim.sub','',false)")
  assert.equal((await db.query("select assigned_to from tasks where id='20000000-0000-0000-0000-000000000003'")).rows[0].assigned_to, null)
  await db.query('delete from auth.users where id=$1', [leader])
  assert.equal((await db.query('select count(*)::int n from tasks where project_id=$1', [group])).rows[0].n, 0, 'trusted account deletion cascades authored submitted tasks')
  await asUser(teacher, () => db.query('delete from projects where id=$1', [group]))
  assert.equal((await db.query('select count(*)::int n from tasks where project_id=$1', [group])).rows[0].n, 0, 'authorized parent deletion still cascades submitted tasks')
  console.log('PASS: submission roles, readiness, revisions, retry immutability, history privacy, submitted task guards, >1000 tasks and authorized cascade')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally { await db.close() }
