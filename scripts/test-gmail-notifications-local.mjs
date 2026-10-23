// Local Docker-only queue race checks. No network email transport is invoked.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'

const container = 'supabase_db_devsched-agent-qa'
function docker(args, input = '') {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] })
    let output = '', error = ''
    child.stdout.on('data', value => { output += value })
    child.stderr.on('data', value => { error += value })
    child.on('error', reject)
    child.on('close', code => code === 0 ? resolve(output.trim()) : reject(new Error(`Local check failed: ${error.slice(-500)}`)))
    child.stdin.end(input)
  })
}
const sql = text => docker(['exec', '-i', container, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], text)
const user = randomUUID(), first = randomUUID(), second = randomUUID()
let originalAllowlist, created = false
try {
  assert.equal(await docker(['inspect', container, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}']), 'devsched-agent-qa')
  assert.equal(await sql('select enabled from private.email_delivery_config where id;'), 'f')
  assert.equal(await sql("select count(*) from private.email_deliveries where status in ('pending','retry','processing');"), '0', 'Refuse unrelated queued work')
  if (await sql("select to_regprocedure('public.begin_gmail_email_delivery(uuid,uuid)') is null;") === 't') {
    const migration = await readFile(new URL('../supabase/migrations/20261023130031_gmail_notification_sender.sql', import.meta.url), 'utf8')
    await sql(`begin;${migration}commit;`)
  }
  assert.equal(await sql('select count(*) from private.gmail_send_attempts;'), '0', 'Refuse to alter another local sending budget')
  originalAllowlist = await sql("select coalesce(recipient_allowlist::text,'null') from private.email_delivery_config where id;")
  await sql(`begin;
    insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,aud,role)
    values('${user}','smtp-qa-${user}@example.test',now(),'{}','{}','authenticated','authenticated');
    insert into public.profiles(id,email,full_name,role) values('${user}','smtp-qa-${user}@example.test','Synthetic Gmail QA','student') on conflict(id) do nothing;
    select set_config('request.jwt.claim.sub','${user}',true);
    select public.set_email_notification_preference(true);
    update private.email_delivery_config set enabled=true,recipient_allowlist=array['${user}'::uuid],next_batch_at='-infinity';
    insert into public.notifications(id,user_id,type,title,message,link) values
    ('${first}','${user}','info','Synthetic Gmail QA','Local only','/'),('${second}','${user}','info','Synthetic Gmail QA','Local only','/');commit;`)
  created = true
  const jobs = JSON.parse(await sql('select public.claim_email_deliveries(2);'))
  assert.equal(jobs.length, 2)
  const job = jobs[0]
  const reserve = job => sql(`select public.begin_gmail_email_delivery('${job.id}','${job.lease_token}');`)
  const races = await Promise.all([reserve(job), reserve(job)])
  assert.deepEqual(races.sort(), ['f', 't'], 'only one racing worker may enter SMTP')
  await sql(`update private.email_deliveries set lease_until=now()-interval '1 minute' where id='${job.id}';update private.email_delivery_config set next_batch_at='-infinity';`)
  assert.deepEqual(JSON.parse(await sql('select public.claim_email_deliveries(10);')), [], 'a crashed SMTP reservation must not be reclaimed')
  await sql(`insert into private.gmail_send_attempts(delivery_id,lease_token) select '${job.id}',gen_random_uuid() from generate_series(1,449);
    update private.email_send_budget set next_send_at='-infinity';`)
  assert.equal(await reserve(jobs[1]), 'f', 'other workers must share the 450-attempt budget')
  assert.equal(await sql(`select status from private.email_deliveries where id='${jobs[1].id}';`), 'retry')
  assert.equal(await sql(`select public.finish_gmail_email_delivery('${job.id}','${job.lease_token}','accepted','local-smtp-${first}');`), 't')
  assert.equal(await sql(`select public.finish_gmail_email_delivery('${job.id}','${job.lease_token}','retry',null,60);`), 'f')
  console.log('PASS: local PostgreSQL racing Gmail reservations, crash protection, shared quota and stale finalization')
} finally {
  if (created) {
    await sql(`begin;
      delete from private.gmail_send_attempts where delivery_id in(select id from private.email_deliveries where user_id='${user}');
      update private.email_delivery_config set enabled=false,next_batch_at='-infinity',recipient_allowlist=${originalAllowlist === 'null' ? 'null' : `'${originalAllowlist}'::uuid[]`};
      delete from public.notifications where id in('${first}','${second}');
      delete from public.notification_settings where user_id='${user}';
      delete from public.profiles where id='${user}';delete from auth.users where id='${user}';commit;`)
    console.log('Synthetic Gmail fixtures removed; sending remains disabled.')
  }
}
