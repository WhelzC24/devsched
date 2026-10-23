import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function verifyGmailQueue(db, userId) {
  const query = (text, args = []) => db.query(text, args)
  const scalar = async (text, args = []) => Object.values((await query(text, args)).rows[0])[0]
  await db.exec(await readFile(new URL('../supabase/migrations/20261023130031_gmail_notification_sender.sql', import.meta.url), 'utf8'))
  await query(`select set_config('request.jwt.claim.sub',$1,false)`, [userId])
  await query(`update auth.users set email='gmail-fixture@example.test' where id=$1`, [userId])
  await query(`update private.email_delivery_config set enabled=true,recipient_allowlist=null`)
  await query(`select set_email_notification_preference(true)`)
  const claim = async () => {
    await db.exec(`update private.email_delivery_config set next_batch_at='-infinity'; update private.email_send_budget set next_send_at='-infinity'`)
    return scalar('select claim_email_deliveries(10)')
  }
  const createJob = async () => {
    await query(`insert into notifications(user_id,type,title,message,link) values($1,'info','Gmail queue QA','Synthetic','/')`, [userId])
    const jobs = await claim()
    assert.equal(jobs.length, 1)
    return jobs[0]
  }
  const begin = job => scalar('select begin_gmail_email_delivery($1,$2)', [job.id, job.lease_token])
  const finish = (job, outcome, provider = null) => scalar('select finish_gmail_email_delivery($1,$2,$3,$4,60)', [job.id, job.lease_token, outcome, provider])
  const uncertain = await createJob()
  assert.equal(await begin(uncertain), true)
  assert.equal(await begin(uncertain), false, 'a duplicate worker must never reserve the same SMTP attempt twice')
  assert.equal(await scalar('select status from private.email_deliveries where id=$1', [uncertain.id]), 'uncertain')
  await query(`update private.email_deliveries set lease_until=now()-interval '1 minute' where id=$1`, [uncertain.id])
  assert.deepEqual(await claim(), [], 'a process crash after SMTP reservation must not reclaim or resend')
  assert.equal(await finish(uncertain, 'accepted', 'gmail-late-accepted'), true, 'an expired but unreplaced reservation can still record actual SMTP acceptance')
  assert.equal(await finish(uncertain, 'retry'), false, 'a stale completion cannot overwrite acceptance')
  const rejected = await createJob()
  assert.equal(await begin(rejected), true)
  assert.equal(await finish(rejected, 'retry'), true, 'explicit non-acceptance permits a later attempt')
  await query(`update private.email_deliveries set next_attempt_at=now() where id=$1`, [rejected.id])
  const retry = (await claim())[0]
  assert.notEqual(retry.lease_token, rejected.lease_token)
  assert.equal(await begin(retry), true)
  assert.equal(await finish(rejected, 'accepted', 'stale-lease'), false)
  assert.equal(await finish(retry, 'uncertain'), true)
  assert.deepEqual(await claim(), [])
  const optedOut = await createJob()
  await query('select set_email_notification_preference(false)')
  assert.equal(await begin(optedOut), false, 'opt-out is rechecked inside the reservation transaction')
  await query('select set_email_notification_preference(true)')
  for (const cancel of [
    'select set_email_notification_preference(false); select set_email_notification_preference(true);',
    `select unsubscribe_notification_email((select token from private.email_subscriptions where user_id='${userId}')); select set_email_notification_preference(true);`,
    `select set_email_notification_preference(false,'info'); select set_email_notification_preference(true,'info');`,
    'update private.email_delivery_config set enabled=false; update private.email_delivery_config set enabled=true;',
    `update private.email_delivery_config set recipient_allowlist='{}'; update private.email_delivery_config set recipient_allowlist=null;`,
  ]) {
    const flight = await createJob()
    assert.equal(await begin(flight), true)
    await db.exec(cancel)
    assert.equal(await finish(flight, 'retry'), true)
    assert.equal(await scalar('select status from private.email_deliveries where id=$1', [flight.id]), 'cancelled', 'disable/re-enable must not resurrect an in-flight notification')
  }
  const cancelledAcceptance = await createJob()
  assert.equal(await begin(cancelledAcceptance), true)
  await db.exec('select set_email_notification_preference(false); select set_email_notification_preference(true);')
  assert.equal(await finish(cancelledAcceptance, 'accepted', 'gmail-cancelled-acceptance'), true)
  assert.equal(await scalar('select status from private.email_deliveries where id=$1', [cancelledAcceptance.id]), 'accepted', 'cancellation must preserve evidence of actual in-flight SMTP acceptance')
  const quotaJob = await createJob()
  await query(`insert into private.gmail_send_attempts(delivery_id,lease_token) select $1,gen_random_uuid() from generate_series(1,450)`, [uncertain.id])
  assert.equal(await begin(quotaJob), false, 'the shared rolling-day budget must block the next SMTP attempt')
  assert.equal(await scalar('select status from private.email_deliveries where id=$1', [quotaJob.id]), 'retry')
  assert.equal(await scalar('select attempts from private.email_deliveries where id=$1', [quotaJob.id]), 0)
  await query(`update private.gmail_send_attempts set started_at=now()-interval '25 hours'`)
  await query(`update private.email_deliveries set next_attempt_at=now() where id=$1`, [quotaJob.id])
  const afterWindow = (await claim())[0]
  assert.equal(await begin(afterWindow), true, 'old send reservations do not exhaust the next rolling window')
  await query('update private.email_delivery_config set enabled=false')
  assert.equal(await finish(afterWindow, 'retry'), true)
  assert.equal(await scalar('select status from private.email_deliveries where id=$1', [afterWindow.id]), 'cancelled', 'pause must not resurrect an unsent job')
  await query('set role authenticated')
  await assert.rejects(query('select begin_gmail_email_delivery($1,$2)', [quotaJob.id, quotaJob.lease_token]), /permission denied/)
  await assert.rejects(query('select finish_gmail_email_delivery($1,$2,\'uncertain\')', [quotaJob.id, quotaJob.lease_token]), /permission denied/)
  await assert.rejects(query('select * from private.gmail_send_attempts'), /permission denied/)
  await query('reset role')
  console.log('PASS: Gmail atomic reservation, crash ambiguity, stale leases, opt-out, rolling quota and private privileges')
}
