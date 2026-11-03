import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { verifyGmailQueue } from './gmail-notification-assertions.mjs'

const db = new PGlite()
const uid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const query = (sql, args = []) => db.query(sql, args)
const scalar = async (sql, args = []) => Object.values((await query(sql, args)).rows[0])[0]
const asUser = id => query(`select set_config('request.jwt.claim.sub', $1, false)`, [id])
// Advance only the batch budget, without sleeping or altering job leases/expiry.
const claim = async () => {
  await query(`update private.email_delivery_config set next_batch_at='-infinity'`)
  await query(`update private.email_send_budget set next_send_at='-infinity'`)
  return scalar('select claim_email_deliveries(10)')
}
const insert = async (id, user, audience = null, type = 'info', link = '/') => {
  await query(`insert into notifications(id,user_id,audience,type,title,message,link) values ($1,$2,$3,$4,'Test','Message',$5)`, [uid(id), user, audience, type, link])
}
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema private;
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,banned_until timestamptz,deleted_at timestamptz);
    create table profiles(id uuid primary key references auth.users(id),role text,full_name text,created_at timestamptz default now());
    create table notification_settings(user_id uuid primary key references profiles(id),push_enabled boolean default false,prefs jsonb default '{}',updated_at timestamptz default now());
    alter table notification_settings enable row level security;
    create policy own_settings on notification_settings to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
    grant usage on schema public,auth to authenticated;
    grant all on notification_settings to authenticated;
    create table notifications(id uuid primary key default gen_random_uuid(),user_id uuid references profiles(id),type text,title text,message text,link text,audience text,created_at timestamptz default now());
    create table projects(id uuid primary key,created_by uuid,section_id uuid);
    create table project_members(project_id uuid,user_id uuid);
    create table course_sections(id uuid primary key,instructor_id uuid);
    create table enrollments(section_id uuid,student_id uuid);
    create table tasks(id uuid primary key,created_by uuid,assigned_to uuid,project_id uuid,section_id uuid,due_date timestamptz,status text,title text);
    create function private.can_view_project(pid uuid) returns boolean language sql set search_path=public as $$
      select exists(select 1 from projects p where p.id=pid and (p.created_by=auth.uid() or exists(select 1 from project_members m where m.project_id=p.id and m.user_id=auth.uid())))
    $$;
  `)
  for (let n = 1; n <= 4; n++) {
    await query(`insert into auth.users values ($1,$2,case when $3 then now() else null end,null,null)`, [uid(n), `qa${n}@example.test`, n !== 4])
    await query(`insert into profiles(id,role) values($1,$2)`, [uid(n), n === 2 ? 'instructor' : n === 3 ? 'admin' : 'student'])
  }
  await db.exec(await readFile(new URL('../supabase/migrations/20261023091542_email_notification_delivery.sql', import.meta.url), 'utf8'))
  await db.exec(`alter table course_sections add archived_at timestamptz;
    create table assignment_submissions(task_id uuid,student_id uuid,status text,grade numeric);
    create function private.is_active_account(u uuid) returns boolean language sql stable as $$select u is not null$$;
    create schema cron; create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;`)
  await db.exec(await readFile(new URL('../supabase/migrations/20261103030000_assignment_followups.sql', import.meta.url), 'utf8'))
  await asUser(uid(1))
  assert.equal((await scalar('select get_email_notification_settings()')).enabled, false)
  await query(`insert into notification_settings(user_id,push_enabled,prefs) values($1,true,'{"info":false}') on conflict(user_id) do update set push_enabled=true,prefs=excluded.prefs`, [uid(1)])
  await scalar('select set_email_notification_preference(true)')
  await scalar(`select set_email_notification_preference(false,'task_assigned')`)
  assert.equal((await scalar('select get_email_notification_settings()')).prefs.task_assigned, false)
  assert.equal(await scalar(`select push_enabled from notification_settings where user_id=$1`, [uid(1)]), true)
  assert.deepEqual(await scalar(`select prefs from notification_settings where user_id=$1`, [uid(1)]), { info: false })
  await assert.rejects(query(`select set_email_notification_preference(true,'invented')`), /type/i)
  await asUser(uid(4))
  await assert.rejects(query('select set_email_notification_preference(true)'), /verified/i)
  await asUser(uid(1))
  await insert(10, uid(1))
  assert.equal(await scalar('select count(*)::int from private.email_deliveries'), 0, 'kill switch defaults off')
  await db.exec('update private.email_delivery_config set enabled=true')
  await insert(11, uid(1))
  assert.equal(await scalar('select count(*)::int from private.email_deliveries'), 1)
  await insert(12, null, 'students')
  assert.equal(await scalar(`select count(*)::int from private.email_deliveries where notification_id=$1`, [uid(12)]), 1, 'no admin history reader or unverified student')
  await asUser(uid(2)); await scalar('select set_email_notification_preference(true)')
  await insert(13, null, 'students')
  assert.equal(await scalar(`select count(*)::int from private.email_deliveries where notification_id=$1`, [uid(13)]), 1, 'instructor cannot join student audience')
  await insert(14, null, 'instructors')
  assert.equal(await scalar(`select user_id from private.email_deliveries where notification_id=$1`, [uid(14)]), uid(2))
  await db.exec('begin')
  await insert(15, uid(1))
  await db.exec('rollback')
  assert.equal(await scalar(`select count(*)::int from private.email_deliveries where notification_id=$1`, [uid(15)]), 0)
  await db.exec(`update private.email_deliveries set status='cancelled'`)
  await insert(16, uid(1))
  const jobs = await claim()
  assert.equal(jobs.length, 1)
  const job = jobs[0]
  assert.equal(job.payload.to, 'qa1@example.test')
  assert.equal(await scalar('select authorize_email_delivery($1,$2)', [job.id, job.lease_token]), true)
  assert.equal(await scalar('select authorize_email_delivery($1,$2)', [job.id, uid(90)]), false)
  await insert(160, uid(1))
  assert.deepEqual(await scalar('select claim_email_deliveries(10)'), [], 'no competing claim on live lease')
  await query(`update private.email_deliveries set status='cancelled' where notification_id=$1`, [uid(160)])
  assert.equal(await scalar(`select finish_email_delivery($1,$2,'accepted','provider-1')`, [job.id, uid(90)]), false, 'wrong lease cannot complete')
  await scalar(`select finish_email_delivery($1,$2,'retry',null,1)`, [job.id, job.lease_token])
  await db.exec(`update private.email_deliveries set next_attempt_at=now()-interval '1 second' where status='retry'`)
  const retry = (await claim())[0]
  assert.deepEqual(retry.payload, job.payload, 'retry payload and unsubscribe token immutable')
  await scalar(`select record_email_provider_event('event-1','provider-1','delivered')`)
  await scalar(`select finish_email_delivery($1,$2,'accepted','provider-1')`, [retry.id, retry.lease_token])
  assert.equal(await scalar(`select status from private.email_deliveries where id=$1`, [job.id]), 'delivered', 'early webhook reconciled')
  await scalar(`select record_email_provider_event('event-1','provider-1','delivered')`)
  await scalar(`select record_email_provider_event('event-2','provider-1','bounced')`)
  await scalar(`select record_email_provider_event('event-3','provider-1','delivered')`)
  assert.equal(await scalar(`select status from private.email_deliveries where id=$1`, [job.id]), 'bounced', 'late delivery cannot undo bounce')
  await insert(17, uid(1))
  assert.equal(await scalar(`select count(*)::int from private.email_deliveries where notification_id=$1`, [uid(17)]), 0, 'suppressed address not queued')
  await query(`update auth.users set email='new@example.test' where id=$1`, [uid(1)])
  await insert(18, uid(1))
  await query(`update auth.users set email='newer@example.test' where id=$1`, [uid(1)])
  assert.deepEqual(await claim(), [], 'address change cancels stale job')
  await insert(19, uid(1))
  await asUser(uid(1)); await scalar('select set_email_notification_preference(false)')
  assert.deepEqual(await claim(), [], 'opt-out cancels queued mail')
  await scalar('select set_email_notification_preference(true)')
  await insert(20, uid(1))
  const token = (await claim())[0].payload.unsubscribe_token
  await scalar('select unsubscribe_notification_email($1)', [token])
  await scalar('select unsubscribe_notification_email($1)', [token])
  assert.equal((await scalar('select get_email_notification_settings()')).enabled, false)
  assert.equal(await scalar(`select push_enabled from notification_settings where user_id=$1`, [uid(1)]), true)
  await scalar('select set_email_notification_preference(true)')
  await insert(21, uid(1))
  await db.exec(`update private.email_deliveries set expires_at=now()-interval '1 second' where status in ('pending','retry')`)
  assert.deepEqual(await claim(), [])
  // Losing access after enqueue must suppress private workspace mail. The
  // permission helper temporarily adopts the recipient UID and restores it.
  await query(`insert into projects(id,created_by) values($1,$2)`, [uid(900),uid(2)])
  await query(`insert into project_members values($1,$2)`, [uid(900),uid(1)])
  await insert(23, uid(1), null, 'project_update', `/projects/${uid(900)}`)
  await query('delete from project_members where project_id=$1', [uid(900)])
  assert.deepEqual(await claim(), [])
  assert.equal(await scalar('select auth.uid()'),uid(1))
  await query(`insert into course_sections values($1,$2)`, [uid(901),uid(2)])
  await query(`insert into enrollments values($1,$2)`, [uid(901),uid(1)])
  await insert(24,uid(1),null,'announcement',`/courses/${uid(901)}`)
  await query('delete from enrollments where section_id=$1', [uid(901)])
  assert.deepEqual(await claim(), [])
  await insert(245,uid(2),null,'new_enrollment','/instructor-dashboard?tab=students')
  await query('update course_sections set instructor_id=$1 where id=$2',[uid(3),uid(901)])
  assert.deepEqual(await claim(),[],'generic enrollment links cannot bypass source-course authorization')
  await query('update course_sections set instructor_id=$1 where id=$2',[uid(2),uid(901)])
  await db.exec(`create trigger test_notify_enrollment after insert on enrollments for each row execute function public.notify_new_enrollment()`)
  await query('insert into enrollments values($1,$2)',[uid(901),uid(1)])
  assert.equal(await scalar(`select source_section_id from notifications where type='new_enrollment' and source_section_id=$1 limit 1`,[uid(901)]),uid(901))
  const enrollmentJob=(await claim())[0]
  await query('update course_sections set instructor_id=$1 where id=$2',[uid(3),uid(901)])
  assert.equal(await scalar('select authorize_email_delivery($1,$2)',[enrollmentJob.id,enrollmentJob.lease_token]),false,'former instructor must lose queued enrollment details')
  await query('update course_sections set instructor_id=$1 where id=$2',[uid(2),uid(901)])
  await query('delete from enrollments where section_id=$1',[uid(901)])
  await query('insert into enrollments values($1,$2)',[uid(901),uid(1)])
  const removedEnrollment=(await claim())[0]
  await query('delete from enrollments where section_id=$1',[uid(901)])
  assert.equal(await scalar('select authorize_email_delivery($1,$2)',[removedEnrollment.id,removedEnrollment.lease_token]),false,'removed enrollment must cancel student details')
  await query(`insert into tasks(id,created_by,assigned_to,due_date,status) values($1,$2,$2,now()+interval '10 minutes','todo')`, [uid(902),uid(1)])
  await insert(25,uid(1),null,'task_due_soon',`/tasks?task=${uid(902)}`)
  assert.equal(await scalar(`select expires_at<(now()+interval '11 minutes') from private.email_deliveries where notification_id=$1`, [uid(25)]), true)
  await query(`update tasks set due_date=now()-interval '1 hour' where id=$1`, [uid(902)])
  assert.deepEqual(await claim(), [], 'changed/closed deadline invalidates a stale reminder')
  await query(`update tasks set due_date=now()+interval '1 hour' where id=$1`, [uid(902)])
  await insert(251,uid(1),null,'task_due_soon',`/tasks?task=${uid(902)}`)
  await query(`update tasks set due_date=now()+interval '24 hours' where id=$1`, [uid(902)])
  assert.deepEqual(await claim(), [], 'postponing within 25 hours cancels the original reminder')
  await insert(252,uid(1),null,'task_due_soon',`/tasks?task=${uid(902)}`)
  const rescheduledJob=(await claim())[0]
  await query(`update tasks set due_date=now()+interval '2 hours' where id=$1`, [uid(902)])
  assert.equal(await scalar('select authorize_email_delivery($1,$2)',[rescheduledJob.id,rescheduledJob.lease_token]),false,'deadline changes after claim cancel before sending')
  await insert(26,uid(1))
  const optedOutJob=(await claim())[0]
  await scalar('select set_email_notification_preference(false)')
  assert.equal(await scalar('select authorize_email_delivery($1,$2)',[optedOutJob.id,optedOutJob.lease_token]),false)
  await scalar('select set_email_notification_preference(true)')
  await insert(27,uid(1),null,'not_a_supported_type')
  assert.equal(await scalar(`select count(*)::int from private.email_deliveries where notification_id=$1`,[uid(27)]),0)
  await scalar(`select set_email_notification_preference(true,'task_assigned')`)
  await query(`insert into project_members values($1,$2)`,[uid(900),uid(1)])
  await db.exec(`create trigger test_notify_assignment after insert on public.tasks for each row execute function public.notify_task_assigned()`)
  await query(`insert into tasks(id,created_by,assigned_to,project_id,status,title) values($1,$2,$3,$4,'todo','Private project task')`,[uid(903),uid(2),uid(1),uid(900)])
  assert.equal(await scalar(`select source_task_id from notifications where type='task_assigned' and message like '%Private project task%'`),uid(903))
  await query(`delete from project_members where project_id=$1`,[uid(900)])
  assert.deepEqual(await claim(),[],'generic /tasks notification retains origin for access revocation')
  await query(`update private.email_deliveries set updated_at=now()-interval '31 days' where id=$1`,[job.id])
  await query('select private.email_housekeeping()')
  assert.equal(await scalar(`select recipient_email from private.email_deliveries where id=$1`,[job.id]),null)
  assert.equal(await scalar(`select payload from private.email_deliveries where id=$1`,[job.id]),null)
  await scalar(`select record_email_provider_event('late-retained-event','provider-1','delivered')`)
  assert.equal(await scalar(`select status from private.email_deliveries where id=$1`,[job.id]),'bounced','compact history retains suppression semantics')
  await query(`update private.email_delivery_config set recipient_allowlist=array[$1]::uuid[]`,[uid(2)])
  await insert(61,uid(1))
  assert.equal(await scalar(`select count(*)::int from private.email_deliveries where notification_id=$1`,[uid(61)]),0,'canary allowlist excludes unrelated opted-in users')
  await query(`update private.email_delivery_config set recipient_allowlist=null`)
  await insert(22, uid(1))
  await db.exec('update private.email_delivery_config set enabled=false')
  assert.equal(await scalar(`select status from private.email_deliveries where notification_id=$1`, [uid(22)]), 'cancelled')
  await db.exec(`update private.email_delivery_config set enabled=true`)
  await query(`update auth.users set email='lost-response@example.test' where id=$1`,[uid(1)])
  await insert(690,uid(1))
  const lost=(await claim())[0]
  assert.equal(await scalar('select authorize_email_delivery($1,$2)',[lost.id,lost.lease_token]),true)
  await scalar(`select finish_email_delivery($1,$2,'retry',null,60)`,[lost.id,lost.lease_token])
  await scalar('select set_email_notification_preference(false)')
  await scalar(`select record_email_provider_event('lost-response','lost-provider','bounced',$1)`,[lost.id])
  assert.equal(await scalar('select status from private.email_deliveries where id=$1',[lost.id]),'bounced','signed tag correlates acceptance even when the response was lost')
  await scalar('select set_email_notification_preference(true)')
  await insert(691,uid(1))
  assert.deepEqual(await claim(),[],'lost-response bounce must suppress future mail')
  await query(`update auth.users set email='early-tag@example.test' where id=$1`,[uid(1)])
  await insert(692,uid(1))
  const tagged=(await claim())[0]
  await scalar('select authorize_email_delivery($1,$2)',[tagged.id,tagged.lease_token])
  await scalar(`select record_email_provider_event('early-tag','tagged-provider','delivered',$1)`,[tagged.id])
  assert.equal(await scalar(`select finish_email_delivery($1,$2,'accepted','tagged-provider')`,[tagged.id,tagged.lease_token]),true,'early signed tag and worker completion reconcile')
  assert.equal(await scalar('select status from private.email_deliveries where id=$1',[tagged.id]),'delivered')
  await insert(693,uid(1))
  await insert(694,uid(1))
  const overlapping=await claim()
  assert.equal(overlapping.length,2)
  assert.equal(await scalar('select authorize_email_delivery($1,$2)',[overlapping[0].id,overlapping[0].lease_token]),true)
  assert.equal(await scalar('select authorize_email_delivery($1,$2)',[overlapping[1].id,overlapping[1].lease_token]),false,'all workers share one send budget')
  assert.equal(await scalar('select status from private.email_deliveries where id=$1',[overlapping[1].id]),'retry')
  assert.equal(await scalar('select attempts from private.email_deliveries where id=$1',[overlapping[1].id]),0,'rate contention must not consume a send attempt')
  await query(`update private.email_deliveries set status='cancelled' where id=any($1::uuid[])`,[overlapping.map(j=>j.id)])
  for (const [index,cancel] of [
    `select set_email_notification_preference(false)`,
    `select unsubscribe_notification_email((select token from private.email_subscriptions where user_id='${uid(1)}'))`,
    `update private.email_delivery_config set enabled=false`,
  ].entries()) {
    await db.exec(`update private.email_delivery_config set enabled=true`)
    await query('update auth.users set email=$1 where id=$2',[`inflight-${index}@example.test`,uid(1)])
    await scalar('select set_email_notification_preference(true)')
    await insert(700+index,uid(1))
    const flight=(await claim())[0]
    assert.equal(await scalar('select authorize_email_delivery($1,$2)',[flight.id,flight.lease_token]),true)
    await db.exec(cancel)
    assert.equal(await scalar(`select finish_email_delivery($1,$2,'retry',null,60)`,[flight.id,flight.lease_token]),false,'cancelled flight must never retry')
    await scalar('select record_email_provider_event($1,$2,\'bounced\')',[`inflight-event-${index}`,`inflight-provider-${index}`])
    assert.equal(await scalar(`select finish_email_delivery($1,$2,'accepted',$3)`,[flight.id,flight.lease_token,`inflight-provider-${index}`]),true,'cancelled flight must retain accepted provider correlation')
    assert.equal(await scalar('select status from private.email_deliveries where id=$1',[flight.id]),'bounced')
    await db.exec(`update private.email_delivery_config set enabled=true`)
    await scalar('select set_email_notification_preference(true)')
    await insert(710+index,uid(1))
    assert.deepEqual(await claim(),[],'re-enabling must retain suppression for cancelled in-flight sends')
  }
  await verifyGmailQueue(db, uid(1))
  await db.exec('update private.email_delivery_config set enabled=true,recipient_allowlist=null')
  await query('insert into course_sections(id,instructor_id) values($1,$2)', [uid(9001),uid(2)])
  const followupLink = `/courses/${uid(9001)}#assignment-${uid(9002)}`
  await asUser(uid(2)); await scalar('select set_email_notification_preference(false)')
  await insert(9003,uid(2),null,'assignment_follow_up',followupLink)
  assert.equal(await scalar('select count(*)::int from private.email_deliveries where notification_id=$1',[uid(9003)]),0,'follow-up email requires master opt-in')
  await scalar('select set_email_notification_preference(true)')
  await scalar("select set_email_notification_preference(false,'assignment_follow_up')")
  await insert(9004,uid(2),null,'assignment_follow_up',followupLink)
  assert.equal(await scalar('select count(*)::int from private.email_deliveries where notification_id=$1',[uid(9004)]),0,'per-type follow-up opt-out is honored')
  await scalar("select set_email_notification_preference(true,'assignment_follow_up')")
  await insert(9005,uid(2),null,'assignment_follow_up',followupLink)
  assert.equal(await scalar('select count(*)::int from private.email_deliveries where notification_id=$1',[uid(9005)]),1,'opted-in follow-up enters the existing outbox once')
  await query('update course_sections set instructor_id=$1 where id=$2',[uid(3),uid(9001)])
  assert.equal(await scalar('select private.email_can_access($1,$2)',[uid(2),followupLink]),false,'reassignment removes delivery access')
  await query(`set role authenticated`)
  await assert.rejects(query('select claim_email_deliveries(10)'), /permission denied/)
  await assert.rejects(query('select * from private.email_deliveries'), /permission denied/)
  await query('reset role')
  await asUser('')
  await assert.rejects(query('select get_email_notification_settings()'), /Authentication/)
  console.log('PASS: email opt-in, atomic settings, role audiences, rollback, leases, retry immutability, callbacks, suppression, address changes, expiry, unsubscribe and privilege denial')
} finally { await db.close() }
