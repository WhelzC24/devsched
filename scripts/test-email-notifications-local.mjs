// Explicit local-only concurrency check. Never accepts a hosted connection URL.
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'

const container = 'supabase_db_devsched-agent-qa'
function docker(args, input = '') {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] })
    let out = '', err = ''
    child.stdout.on('data', chunk => { out += chunk })
    child.stderr.on('data', chunk => { err += chunk })
    child.on('error', reject)
    child.on('close', code => code === 0 ? resolve(out.trim()) : reject(new Error(`Local Docker check failed (${code}): ${err.slice(-700)}`)))
    child.stdin.end(input)
  })
}
const sql = text => docker(['exec', '-i', container, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], text)
const user = randomUUID(), first = randomUUID(), second = randomUUID(), third = randomUUID(), fourth = randomUUID(), fifth = randomUUID()
const callbackEvents=[]
const pauseTrigger=`qa_pause_${user.replaceAll('-','')}`
const statements = output => output.split('\n').filter(line => line.startsWith('[')).map(line => JSON.parse(line))
let originalEnabled, originalAllowlist, fixtureCreated = false
try {
  const label = await docker(['inspect', container, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'])
  assert.equal(label, 'devsched-agent-qa', 'Refuse to touch any non-QA Docker project')
  originalEnabled = await sql('select enabled from private.email_delivery_config where id;')
  originalAllowlist = await sql("select coalesce(recipient_allowlist::text,'null') from private.email_delivery_config where id;")
  assert.equal(originalEnabled,'f','Disable sending before running this isolated fixture test')
  assert.equal(await sql(`select count(*) from private.email_deliveries where status in ('pending','retry','processing');`),'0','Refuse to claim unrelated local jobs')
  await sql(`
    begin;
    insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,aud,role)
      values('${user}','email-qa-${user}@example.test',now(),'{}','{}','authenticated','authenticated');
    insert into public.profiles(id,email,full_name,role)
      values('${user}','email-qa-${user}@example.test','Temporary email QA','student') on conflict(id) do nothing;
    select set_config('request.jwt.claim.sub','${user}',true);
    select public.set_email_notification_preference(true);
    update private.email_delivery_config set recipient_allowlist=array['${user}'::uuid],enabled=true,next_batch_at='-infinity';
    insert into public.notifications(id,user_id,type,title,message,link) values
      ('${first}','${user}','info','Local email concurrency QA','Synthetic fixture','/'),
      ('${second}','${user}','info','Local email concurrency QA','Synthetic fixture','/');
    commit;
  `)
  fixtureCreated = true
  // Worker A holds its claim transaction open; B must not receive A's job or
  // bypass the database-wide batch budget after A commits.
  const a = sql('begin; select public.claim_email_deliveries(1); select pg_sleep(1); commit;')
  await new Promise(resolve => setTimeout(resolve, 100))
  const b = sql('select public.claim_email_deliveries(1);')
  const [outA, outB] = await Promise.all([a, b])
  const jobsA = statements(outA)[0], jobsB = statements(outB)[0]
  assert.equal(jobsA.length + jobsB.length, 1, 'Concurrent invocations must share the pacing/lease budget')
  const job = [...jobsA, ...jobsB][0]
  assert.ok([first, second].includes(await sql(`select notification_id from private.email_deliveries where id='${job.id}';`)))
  await sql(`update private.email_deliveries set status='cancelled' where user_id='${user}' and id<>'${job.id}';
    update private.email_deliveries set lease_until=now()-interval '1 second' where id='${job.id}';
    update private.email_delivery_config set next_batch_at='-infinity';`)
  const reclaimed = JSON.parse(await sql('select public.claim_email_deliveries(1);'))[0]
  assert.equal(reclaimed.id, job.id)
  assert.notEqual(reclaimed.lease_token, job.lease_token)
  assert.deepEqual(reclaimed.payload, job.payload)
  assert.equal(await sql(`select public.finish_email_delivery('${job.id}','${job.lease_token}','accepted','stale-worker');`), 'f')
  assert.equal(await sql(`select public.authorize_email_delivery('${job.id}','${reclaimed.lease_token}');`), 't')
  await sql(`begin; select set_config('request.jwt.claim.sub','${user}',true); select public.set_email_notification_preference(false); commit;`)
  assert.equal(await sql(`select public.authorize_email_delivery('${job.id}','${reclaimed.lease_token}');`), 'f')
  assert.equal(await sql(`select count(*) from private.email_deliveries where user_id='${user}' and status='cancelled';`), '2')
  const cancelledProvider=`local-${randomUUID()}`,cancelledEvent=`event-${randomUUID()}`
  callbackEvents.push(cancelledEvent)
  assert.equal(await sql(`select public.finish_email_delivery('${job.id}','${reclaimed.lease_token}','retry',null,60);`),'f')
  assert.equal(await sql(`select public.finish_email_delivery('${job.id}','${reclaimed.lease_token}','accepted','${cancelledProvider}');`),'t','In-flight cancellation retains provider correlation without allowing retry')
  await sql(`select public.record_email_provider_event('${cancelledEvent}','${cancelledProvider}','bounced');`)
  assert.equal(await sql(`select status from private.email_deliveries where id='${job.id}';`),'bounced')
  await sql(`update auth.users set email='new-${user}@example.test' where id='${user}';`)
  await sql(`begin;select set_config('request.jwt.claim.sub','${user}',true);select public.set_email_notification_preference(true);commit;
    insert into public.notifications(id,user_id,type,title,message,link) values('${third}','${user}','info','Callback race fixture','Synthetic fixture','/');
    update private.email_delivery_config set next_batch_at='-infinity';`)
  const callbackJob=JSON.parse(await sql('select public.claim_email_deliveries(1);'))[0]
  const provider=`local-${randomUUID()}`,event=`event-${randomUUID()}`
  callbackEvents.push(event)
  const callback=sql(`begin;select public.record_email_provider_event('${event}','${provider}','bounced');select pg_sleep(0.5);commit;`)
  await new Promise(resolve=>setTimeout(resolve,100))
  const acceptance=sql(`select public.finish_email_delivery('${callbackJob.id}','${callbackJob.lease_token}','accepted','${provider}');`)
  await Promise.all([callback,acceptance])
  assert.equal(await sql(`select status from private.email_deliveries where id='${callbackJob.id}';`),'bounced','Callback/acceptance interleaving must reconcile')
  assert.equal(await sql(`select count(*) from private.email_suppressions where user_id='${user}';`),'2')
  await sql(`update auth.users set email='rate-${user}@example.test' where id='${user}';
    insert into public.notifications(id,user_id,type,title,message,link) values
      ('${fourth}','${user}','info','Shared rate QA','Synthetic fixture','/'),
      ('${fifth}','${user}','info','Shared rate QA','Synthetic fixture','/');
    update private.email_delivery_config set next_batch_at='-infinity';
    update private.email_send_budget set next_send_at='-infinity';`)
  const rateJobs=JSON.parse(await sql('select public.claim_email_deliveries(2);'))
  const authorizations=await Promise.all(rateJobs.map(j=>sql(`select public.authorize_email_delivery('${j.id}','${j.lease_token}');`)))
  assert.equal(authorizations.filter(x=>x==='t').length,1,'Concurrent workers share the atomic send slot')
  assert.equal(await sql(`select count(*) from private.email_deliveries where user_id='${user}' and status='retry' and attempts=0;`),'1','Rate-limited job stays retryable without burning an attempt')
  await sql(`update private.email_deliveries set status='cancelled' where user_id='${user}';
    update private.email_deliveries set status='pending',next_attempt_at=now() where notification_id='${fourth}';
    update private.email_delivery_config set next_batch_at='-infinity';
    create function private.${pauseTrigger}() returns trigger language plpgsql as $$ begin
      if new.user_id='${user}' and new.status='processing' then perform pg_sleep(1); end if;
      return new; end $$;
    create trigger ${pauseTrigger} before update on private.email_deliveries for each row execute function private.${pauseTrigger}();`)
  const slowClaim=sql('select public.claim_email_deliveries(1);')
  await new Promise(resolve=>setTimeout(resolve,100))
  const pause=sql('update private.email_delivery_config set enabled=false where id;')
  const paused=await Promise.allSettled([slowClaim,pause])
  assert.ok(paused.every(x=>x.status==='fulfilled'),'Claim and operator pause must not deadlock')
  assert.equal(await sql('select enabled from private.email_delivery_config where id;'),'f','Pause must take effect after an in-flight claim')
  assert.equal(await sql(`select count(*) from cron.job where jobname='devsched-email-drain' and schedule='* * * * *' and active;`),'1')
  console.log('PASS: local PostgreSQL concurrent claims, pacing, lease recovery, pre-send opt-out, callback/acceptance serialization and scheduled recovery')
} finally {
  if (fixtureCreated) {
    await sql(`drop trigger if exists ${pauseTrigger} on private.email_deliveries;drop function if exists private.${pauseTrigger}();`)
    if(callbackEvents.length)await sql(`delete from private.email_provider_events where event_id in (${callbackEvents.map(id=>`'${id}'`).join(',')});`)
    await sql(`begin;
      delete from public.notifications where id in ('${first}','${second}','${third}','${fourth}','${fifth}');
      delete from public.notification_settings where user_id='${user}';
      delete from public.profiles where id='${user}';
      delete from auth.users where id='${user}';
      update private.email_delivery_config set enabled=${originalEnabled === 't' ? 'true' : 'false'},next_batch_at='-infinity',
        recipient_allowlist=${originalAllowlist==='null'?'null':`'${originalAllowlist}'::uuid[]`};
      commit;`)
    console.log('Local fixture removed; previous sending switch restored.')
  }
}
