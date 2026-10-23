// Local integration: real Supabase Auth/Postgres + Edge worker, fake mail provider.
import { execFile,spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'

const exec = promisify(execFile)
const backend = process.env.SUPABASE_LOCAL_WORKDIR
const workerEnv = process.env.EMAIL_WORKER_ENV_FILE
if (!backend || !workerEnv) throw new Error('Set SUPABASE_LOCAL_WORKDIR and EMAIL_WORKER_ENV_FILE for the local capture stack')
const sql = text => new Promise((resolve,reject)=>{
  const child=spawn('docker',['exec','-i','supabase_db_devsched-agent-qa','psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],{stdio:['pipe','pipe','pipe']})
  let out='',err='';child.stdout.on('data',x=>{out+=x});child.stderr.on('data',x=>{err+=x})
  child.on('error',reject);child.on('close',code=>code===0?resolve(out.trim()):reject(new Error('Local SQL failed: '+err.slice(-300))))
  child.stdin.end(text)
})
const local = (await exec('supabase',['status','--workdir',backend,'-o','env'])).stdout
const values = Object.fromEntries([...local.matchAll(/^([A-Z_]+)="([^"]*)"$/gm)].map(m=>[m[1],m[2]]))
assert.equal(values.API_URL,'http://127.0.0.1:55421','Refuse hosted or unexpected API')
assert.equal(await sql('select enabled from private.email_delivery_config where id;'),'f','Sending must initially be disabled')
assert.equal(await sql(`select count(*) from private.email_deliveries where status in ('pending','retry','processing');`),'0','Refuse unrelated pending jobs')
const envText=await readFile(workerEnv,'utf8')
const secret=envText.match(/^EMAIL_WORKER_SECRET=(.+)$/m)?.[1]?.trim()
assert.ok(secret&&secret.length>=32)
assert.match(envText,/^EMAIL_CAPTURE_URL=http:\/\/host\.docker\.internal:55991\/capture$/m)
assert.doesNotMatch(envText,/^RESEND_API_KEY=/m,'No live provider key in capture configuration')
const admin=createClient(values.API_URL,values.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
const users=[], notifications=[],vaultIds=[]
const previousAllowlist=await sql('select coalesce(recipient_allowlist::text,\'null\') from private.email_delivery_config where id;')
const capture='http://127.0.0.1:55991'
const result = async response => {
  const body=await response.json()
  if(response.status!==200)throw new Error(`Local endpoint failed (${response.status}): ${JSON.stringify(body)}`)
  return body
}
const callWorker=()=>fetch(`${values.API_URL}/functions/v1/send-email-notifications`,{method:'POST',headers:{'X-Webhook-Secret':secret}}).then(result)
const putNotification=async(user,audience,type='info')=>{
  const id=randomUUID();notifications.push(id)
  await sql(`insert into public.notifications(id,user_id,type,title,message,link,audience) values('${id}',${user?`'${user}'`:'null'},'${type}','Synthetic email QA','<strong>Escaped synthetic content</strong>','/notifications',${audience?`'${audience}'`:'null'});`)
}
try {
  await fetch(`${capture}/messages`,{method:'DELETE'}).then(result)
  for(const role of ['student','instructor','admin']) {
    const email=`email-qa-${randomUUID()}@example.test`,password=`QA-${randomUUID()}-aA1!`
    const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true})
    if(error||!data.user)throw new Error('Unable to create local synthetic account')
    const id=data.user.id;users.push({id,role})
    await sql(`insert into public.profiles(id,email,full_name,role) values('${id}','${email}','Synthetic email QA','${role}') on conflict(id) do update set role=excluded.role;
      begin;select set_config('request.jwt.claim.sub','${id}',true);select public.set_email_notification_preference(true);commit;`)
  }
  await sql(`update private.email_delivery_config set recipient_allowlist=array[${users.map(u=>`'${u.id}'::uuid`).join(',')}],enabled=true,next_batch_at='-infinity';`)
  for(const user of users)await putNotification(user.id,null,'info')
  await putNotification(null,'students','announcement')
  await putNotification(null,'instructors','announcement')
  await putNotification(null,'all','new_event')
  for(const user of users)await putNotification(user.id,null)
  assert.equal(await sql(`select count(*) from private.email_deliveries where notification_id in (${notifications.map(id=>`'${id}'`).join(',')});`),'11')
  assert.equal((await callWorker()).accepted,10)
  assert.equal(await sql(`select count(*) from vault.decrypted_secrets where name in ('devsched_email_worker_url','devsched_email_worker_secret');`),'0','Refuse to overwrite existing worker wiring')
  vaultIds.push(await sql(`select vault.create_secret('http://kong:8000/functions/v1/send-email-notifications','devsched_email_worker_url');`))
  vaultIds.push(await sql(`select vault.create_secret('${secret}','devsched_email_worker_secret');`))
  await sql(`update private.email_delivery_config set next_batch_at='-infinity';`)
  console.log('Waiting for the installed periodic drain to deliver the remaining queued email...')
  const until=Date.now()+75000
  while((await fetch(`${capture}/counts`).then(result)).count<11&&Date.now()<until)await new Promise(resolve=>setTimeout(resolve,1000))
  const captured=await fetch(`${capture}/messages`).then(result)
  assert.equal(captured.length,11,'Periodic scheduler must recover the second batch without another insert/manual wake-up')
  assert.ok(captured.every(x=>x.payload.to.length===1&&x.payload.to[0].endsWith('@example.test')))
  assert.ok(captured.every(x=>x.payload.html.includes('&lt;strong&gt;')))
  let accepted='0'
  for(let n=0;n<10&&accepted!=='11';n++){
    accepted=await sql(`select count(*) from private.email_deliveries where status='accepted' and notification_id in (${notifications.map(id=>`'${id}'`).join(',')});`)
    if(accepted!=='11')await new Promise(resolve=>setTimeout(resolve,100))
  }
  assert.equal(accepted,'11')
  await sql(`update private.email_delivery_config set next_batch_at='-infinity';`)
  assert.equal((await callWorker()).processed,0)
  assert.equal((await fetch(`${capture}/counts`).then(result)).count,11,'Replayed worker must not resend accepted jobs')
  const unsubscribe=captured[0].payload.headers['List-Unsubscribe'].slice(1,-1)
  const confirmation=await fetch(unsubscribe,{redirect:'manual'})
  assert.equal(confirmation.status,303,'GET redirects to the application confirmation without mutation')
  assert.match(confirmation.headers.get('location'),/^http:\/\/(?:127\.0\.0\.1|localhost):4181\/email-unsubscribe#token=/)
  const token=new URL(unsubscribe).searchParams.get('token')
  assert.equal(await sql(`select s.email_enabled from public.notification_settings s join private.email_subscriptions t on t.user_id=s.user_id where t.token='${token}';`),'t')
  assert.equal((await fetch(unsubscribe,{method:'POST',body:'List-Unsubscribe=One-Click'})).status,200)
  assert.equal(await sql(`select s.email_enabled from public.notification_settings s join private.email_subscriptions t on t.user_id=s.user_id where t.token='${token}';`),'f')
  console.log('PASS: real local Auth/Postgres/Edge worker delivered 11 captures across three roles, scheduled second-batch recovery, isolated audiences, escaped HTML, replay dedupe and GET/POST unsubscribe')
} finally {
  // Only synthetic fixture IDs created by this invocation are removed.
  await sql(`update private.email_delivery_config set enabled=false,next_batch_at='-infinity',recipient_allowlist=${previousAllowlist==='null'?'null':`'${previousAllowlist}'::uuid[]`};`)
  if(vaultIds.length)await sql(`delete from vault.secrets where id in (${vaultIds.map(id=>`'${id}'`).join(',')});`)
  if(notifications.length)await sql(`delete from public.notifications where id in (${notifications.map(id=>`'${id}'`).join(',')});`)
  for(const user of users) {
    await sql(`delete from public.notification_settings where user_id='${user.id}';delete from public.profiles where id='${user.id}';`)
    const {error}=await admin.auth.admin.deleteUser(user.id)
    if(error)throw new Error('Synthetic Auth cleanup failed')
  }
  await fetch(`${capture}/messages`,{method:'DELETE'}).then(result)
  console.log('Synthetic captures/accounts removed; local email sending disabled.')
}
