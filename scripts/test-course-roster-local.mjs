// Isolated local Auth/PostgREST proof. No hosted endpoints or email sending.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
const backend = process.env.SUPABASE_LOCAL_WORKDIR
assert.ok(backend, 'Set SUPABASE_LOCAL_WORKDIR to the isolated Docker project')
const container = 'supabase_db_devsched-agent-qa'
assert.equal(execFileSync('docker', ['inspect', container, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'], { encoding: 'utf8' }).trim(), 'devsched-agent-qa')
const config = execFileSync('supabase', ['status', '--workdir', backend, '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const values = Object.fromEntries([...config.matchAll(/^([A-Z_]+)="([^"]*)"$/gm)].map(m => [m[1], m[2]]))
assert.equal(values.API_URL, 'http://127.0.0.1:55421')
const sql = text => new Promise((resolve, reject) => {
  const child = spawn('docker', ['exec', '-i', container, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { stdio: ['pipe', 'pipe', 'pipe'] })
  let out = '', err = ''; child.stdout.on('data', x => { out += x }); child.stderr.on('data', x => { err += x })
  child.on('error', reject); child.on('close', code => code === 0 ? resolve(out.trim()) : reject(new Error(err.slice(-800)))); child.stdin.end(text)
})
const check = result => { if (result.error) throw new Error(result.error.message); return result.data }
assert.equal(await sql('select enabled from private.email_delivery_config where id;'), 'f', 'Real outbound email must be disabled')
await sql("notify pgrst,'reload schema';")
const admin = createClient(values.API_URL, values.SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const users = [], clients = [], first = randomUUID(), second = randomUUID()
const password = `QAa1!${randomUUID()}`
const originalGate = await sql('select strict_joining from private.course_access_config where id;')
try {
  for (const role of ['instructor', 'student', 'student']) {
    const email = `roster-qa-${randomUUID()}@bisu.edu.ph`
    const { user } = check(await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Roster QA' } }))
    users.push(user)
    await sql(`update profiles set role='${role}',onboarding_completed=true where id='${user.id}'; insert into private.account_admissions(user_id,state) values('${user.id}','active') on conflict(user_id) do update set state='active';`)
    const client = createClient(values.API_URL, values.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
    check(await client.auth.signInWithPassword({ email, password })); clients.push(client)
  }
  const [teacher, student, stranger] = clients
  await sql(`insert into course_sections(id,name,instructor_id,created_by,source,class_code) values('${first}','Roster QA source','${users[0].id}','${users[0].id}','instructor','R${first.slice(0,7)}'),('${second}','Roster QA destination','${users[0].id}','${users[0].id}','instructor','R${second.slice(0,7)}');`)
  const entry = check(await teacher.rpc('save_course_roster_entry', { p_course_id: first, p_email: users[1].email, p_full_name: 'Roster QA Student', p_student_id: '123456' }))
  const visitor = createClient(values.API_URL, values.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const confirmation = check(await visitor.functions.invoke('course-lookup', { body: { code: `R${first.slice(0,7)}` } }))
  assert.equal(confirmation.courseId, first, 'Anonymous Edge lookup returns only course confirmation')
  assert.equal(check(await student.rpc('get_course_join_context', { p_course_id: first })).courseId, first)
  assert.equal(check(await stranger.rpc('get_course_join_context', { p_course_id: first })), null)
  assert.ok(check(await teacher.rpc('list_roster_source_courses')).some(row => row.id === first))
  assert.deepEqual(check(await student.rpc('list_roster_source_courses')), [])
  assert.ok((await stranger.rpc('join_approved_course', { p_class_code: `R${first.slice(0,7)}` })).error)
  await sql('update private.course_access_config set strict_joining=true where id;')
  assert.ok((await stranger.rpc('join_course_by_code', { p_class_code: `R${first.slice(0,7)}` })).error, 'Legacy endpoint cannot bypass the active strict-joining gate')
  assert.equal(check(await student.rpc('join_approved_course', { p_class_code: `R${first.slice(0,7)}` })), first)
  assert.equal(check(await student.from('course_roster').select('id').eq('section_id', first)).length, 0, 'Students cannot enumerate roster emails')
  assert.ok((await stranger.rpc('list_course_roster', { p_course_id: first })).error)
  const args = { p_source_course_id: first, p_destination_course_id: second, p_entry_ids: [entry.id], p_operation_id: randomUUID() }
  assert.deepEqual(check(await teacher.rpc('import_course_roster', args)), { added: 1, skipped: 0 })
  assert.deepEqual(check(await teacher.rpc('import_course_roster', args)), { added: 1, skipped: 0 })
  assert.equal(await sql(`select count(*) from enrollments where section_id='${second}';`), '0')
  check(await teacher.rpc('remove_course_roster_entry', { p_course_id: first, p_entry_id: entry.id }))
  assert.equal(check(await student.rpc('join_approved_course', { p_class_code: `R${second.slice(0,7)}` })), second)
  assert.equal(await sql(`select count(*) from enrollments where section_id='${first}' and student_id='${users[1].id}';`), '1', 'Roster removal does not delete existing enrollment')
  console.log('PASS: real local Auth/PostgREST strict roster joining, independent import/retry, role privacy and enrollment preservation; no mail sent')
} finally {
  await sql(`update private.course_access_config set strict_joining=${originalGate === 't' ? 'true' : 'false'} where id;`)
  for (const client of clients) await client.auth.signOut()
  await sql(`delete from course_sections where id in('${first}','${second}');`)
  for (const user of users) check(await admin.auth.admin.deleteUser(user.id))
}
