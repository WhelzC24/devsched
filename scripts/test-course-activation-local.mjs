// Real local Auth + captured SMTP proof; never sends to an external inbox.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
const backend = process.env.SUPABASE_LOCAL_WORKDIR
assert.ok(backend, 'Set the isolated local Docker workdir')
const container = 'supabase_db_devsched-agent-qa'
assert.equal(execFileSync('docker', ['inspect', container, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'], { encoding: 'utf8' }).trim(), 'devsched-agent-qa')
const authConfig = JSON.parse(execFileSync('docker', ['inspect', 'supabase_auth_devsched-agent-qa'], { encoding: 'utf8' }))[0]
assert.ok(authConfig.Config.Env.includes('GOTRUE_SMTP_HOST=supabase_inbucket_devsched-agent-qa'), 'Refuse any real SMTP provider')
const config = execFileSync('supabase', ['status', '--workdir', backend, '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const values = Object.fromEntries([...config.matchAll(/^([A-Z_]+)="([^"]*)"$/gm)].map(m => [m[1], m[2]]))
assert.equal(values.API_URL, 'http://127.0.0.1:55421')
const sql = text => new Promise((resolve, reject) => {
  const child = spawn('docker', ['exec', '-i', container, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { stdio: ['pipe', 'pipe', 'pipe'] })
  let out = '', err = ''; child.stdout.on('data', x => { out += x }); child.stderr.on('data', x => { err += x })
  child.on('error', reject); child.on('close', code => code === 0 ? resolve(out.trim()) : reject(new Error(err.slice(-800)))); child.stdin.end(text)
})
const check = result => { if (result.error) throw new Error(result.error.message); return result.data }
assert.equal(await sql('select enabled from private.email_delivery_config where id;'), 'f')
await sql("notify pgrst,'reload schema';")
const admin = createClient(values.API_URL, values.SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const teacher = createClient(values.API_URL, values.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const recipient = createClient(values.API_URL, values.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const email = `activation-qa-${randomUUID()}@bisu.edu.ph`, teacherEmail = `teacher-activation-${randomUUID()}@bisu.edu.ph`
const password = `QAa1!${randomUUID()}`, course = randomUUID(), users = []
try {
  const { user } = check(await admin.auth.admin.createUser({ email: teacherEmail, password, email_confirm: true }))
  users.push(user.id)
  await sql(`update profiles set role='instructor',onboarding_completed=true where id='${user.id}';insert into private.account_admissions(user_id,state) values('${user.id}','active') on conflict(user_id) do update set state='active';
    insert into course_sections(id,name,instructor_id,created_by,source) values('${course}','Activation QA','${user.id}','${user.id}','instructor');`)
  const { session } = check(await teacher.auth.signInWithPassword({ email: teacherEmail, password }))
  const row = check(await teacher.rpc('save_course_roster_entry', { p_course_id: course, p_email: email, p_full_name: 'Activation QA', p_student_id: '123456' }))
  const request = () => fetch(`${values.API_URL}/functions/v1/course-activation`, { method: 'POST', headers: { apikey: values.ANON_KEY, Origin: 'http://127.0.0.1:4192', Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: course, entryId: row.id, operationId: randomUUID() }) })
  const response = await request()
  assert.equal(response.status, 200, `Edge HTTP ${response.status}: ${(await response.clone().text()).slice(0,200)}`); assert.equal((await response.json()).status, 'sent')
  const invitedId = await sql(`select id from auth.users where email='${email}';`)
  users.push(invitedId)
  assert.ok(invitedId)
  let mail
  for (let i = 0; i < 20; i++) {
    const { messages } = await (await fetch(`http://127.0.0.1:55424/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json()
    if (messages.length) { mail = await (await fetch(`http://127.0.0.1:55424/api/v1/message/${messages[0].ID}`)).json(); break }
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  assert.ok(mail, 'Invite reached the captured local inbox')
  const html = mail.HTML || mail.Text || ''
  const link = html.match(/https?:[^\s"<>]+\/auth\/v1\/verify\?[^\s"<>]+/)?.[0]?.replaceAll('&amp;', '&')
  assert.ok(link, 'Captured invite contains a verification link')
  const token = new URL(link).searchParams.get('token')
  assert.ok(token)
  check(await recipient.auth.verifyOtp({ token_hash: token, type: 'invite' }))
  assert.equal(check(await recipient.rpc('get_account_admission')).requiresPassword, true, 'Accepted invite still requires student-chosen password')
  await sql(`update private.account_admissions set state='active' where user_id='${invitedId}';`)
  assert.equal(await sql(`select private.is_active_account('${invitedId}');`), 'f', 'Direct setup cannot bypass password requirement')
  assert.ok((await recipient.rpc('complete_course_password_setup')).error, 'Cannot acknowledge before setting a password')
  check(await recipient.rpc('begin_course_password_setup'))
  check(await recipient.auth.updateUser({ password: `NewQAa1!${randomUUID()}` }))
  check(await recipient.rpc('complete_course_password_setup'))
  assert.equal(check(await recipient.rpc('get_account_admission')).requiresPassword, false, 'Password update must release activation')
  assert.equal(await sql(`select private.is_active_account('${invitedId}');`), 't')
  const retry = await request()
  assert.equal((await retry.json()).status, 'existing-account')
  console.log('PASS: actual local Edge Function, invite mail captured, email link exchanged, server password gate enforced/released and repeat invite did not reset account')
} catch (error) { console.error(error.message); process.exitCode = 1 }
finally {
  await teacher.auth.signOut(); await recipient.auth.signOut()
  await sql(`delete from course_sections where id='${course}';`)
  // Also remove an invited identity if an earlier assertion failed before it was tracked.
  const invited = await sql(`select id from auth.users where email='${email}';`)
  if (invited && !users.includes(invited)) users.push(invited)
  for (const id of users) check(await admin.auth.admin.deleteUser(id))
  await fetch(`http://127.0.0.1:55424/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`, { method: 'DELETE' }).catch(() => {})
}
