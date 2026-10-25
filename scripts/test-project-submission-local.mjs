// Isolated Docker only. Creates and removes fictional users; never targets hosted Supabase.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'

const backend = process.env.SUPABASE_LOCAL_WORKDIR
assert.ok(backend, 'Set SUPABASE_LOCAL_WORKDIR to the dedicated local Docker project')
const container = 'supabase_db_devsched-agent-qa'
assert.equal(execFileSync('docker', ['inspect', container, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'], { encoding: 'utf8' }).trim(), 'devsched-agent-qa')
const status = execFileSync('supabase', ['status', '--workdir', backend, '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const env = Object.fromEntries([...status.matchAll(/^([A-Z_]+)="([^"]*)"$/gm)].map(match => [match[1], match[2]]))
assert.equal(env.API_URL, 'http://127.0.0.1:55421', 'Refuse a hosted or unknown endpoint')

function sqlSession(text, holdOpen = false) {
  const child = spawn('docker', ['exec', '-i', container, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { stdio: ['pipe', 'pipe', 'pipe'] })
  let out = '', err = '', readyResolve
  const ready = new Promise(resolve => { readyResolve = resolve })
  const done = new Promise((resolve, reject) => {
    child.stdout.on('data', data => { out += data; if (out.includes('QA_LOCK_HELD')) readyResolve() })
    child.stderr.on('data', data => { err += data })
    child.on('error', reject)
    child.on('close', code => code === 0 ? resolve(out.trim()) : reject(new Error(err.slice(-1000))))
  })
  // A failed lock holder rejects readiness rather than leaving the race hanging.
  const lockReady = Promise.race([ready, done.then(() => { throw new Error('Lock holder exited without its readiness marker') })])
  lockReady.catch(() => {})
  if (holdOpen) child.stdin.write(text)
  else child.stdin.end(text)
  return { done, ready: lockReady,
    pid: () => Number(out.match(/QA_BACKEND:(\d+)/)?.[1]),
    release: () => { if (!child.stdin.writableEnded) child.stdin.end('commit;\n') },
  }
}
const sql = text => sqlSession(text).done
const checked = result => { if (result.error) throw new Error(result.error.message); return result.data }
assert.equal(await sql('select enabled from private.email_delivery_config where id;'), 'f', 'Local external email delivery must remain disabled')
if (await sql("select count(*) from pg_proc where proname='set_project_submission' and pronamespace='public'::regnamespace;") === '0') {
  await sql(`begin;\n${await readFile(new URL('../supabase/migrations/20261025060000_project_submission.sql', import.meta.url), 'utf8')}\ncommit;`)
}
await sql("notify pgrst,'reload schema';")

const service = createClient(env.API_URL, env.SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const users = [], clients = []
const deletedUsers = new Set()
const holders = []
const course = randomUUID(), password = `QAa1!${randomUUID()}`
const userSql = (id, text) => `begin; set local role authenticated; select set_config('request.jwt.claim.sub','${id}',true); ${text}; commit;`
const held = text => {
  const session = sqlSession(`begin; select 'QA_BACKEND:'||pg_backend_pid(); ${text};\n\\echo QA_LOCK_HELD\n`, true)
  holders.push(session)
  return session
}
async function blockedBy(holder) {
  assert.ok(holder.pid(), 'The lock holder must identify its backend')
  const deadline = Date.now() + 10000
  while (Date.now() < deadline) {
    if (await sql(`select exists(select 1 from pg_stat_activity where ${holder.pid()}=any(pg_blocking_pids(pid)));`) === 't') return
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new Error('The competing operation did not demonstrably contend on the held transaction')
}
try {
  for (const role of ['instructor', 'student', 'student', 'student']) {
    const user = checked(await service.auth.admin.createUser({ email: `submission-${randomUUID()}@example.test`, password, email_confirm: true, user_metadata: { full_name: `QA Submission ${role}` } })).user
    users.push(user)
    await sql(`update public.profiles set role='${role}',onboarding_completed=true where id='${user.id}'; insert into private.account_admissions(user_id,state) values('${user.id}','active') on conflict(user_id) do update set state='active';`)
    const client = createClient(env.API_URL, env.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
    checked(await client.auth.signInWithPassword({ email: user.email, password }))
    clients.push(client)
  }
  const [teacher, leader, member] = users
  const [, leaderClient, memberClient] = clients
  await sql(`insert into course_sections(id,name,instructor_id,created_by,source) values('${course}','QA Submission Races','${teacher.id}','${teacher.id}','instructor'); insert into enrollments(section_id,student_id) values('${course}','${leader.id}'),('${course}','${member.id}');`)
  async function newProject() {
    const project = checked(await clients[0].rpc('create_course_project', { p_section_id: course, p_name: 'QA Transactional Submission', p_project_type: 'group', p_due_date: null, p_member_ids: [leader.id, member.id], p_leader_id: leader.id }))
    const task = randomUUID()
    await sql(`insert into tasks(id,project_id,title,status,created_by,assigned_to) values('${task}','${project}','Finished task','completed','${leader.id}','${leader.id}');`)
    return { project, task }
  }
  const call = (project, action = 'submit', revision = 0, operation = randomUUID(), client = leaderClient) => client.rpc('set_project_submission', { p_project_id: project, p_action: action, p_expected_revision: revision, p_operation_id: operation }).abortSignal(AbortSignal.timeout(15000))
  // An earlier task update must become visible before readiness is checked.
  {
    const { project, task } = await newProject()
    const hold = held(`set local role authenticated; select set_config('request.jwt.claim.sub','${leader.id}',true); update tasks set status='todo' where id='${task}'`)
    await hold.ready
    const submission = call(project)
    // PostgREST builders are lazy: start the competing request before observing locks.
    const result = Promise.resolve(submission)
    await blockedBy(hold); hold.release()
    await hold.done
    assert.match((await result).error?.message ?? '', /open task/i)
  }
  // A later mutation waits for the submission transaction, then gets rejected.
  {
    const { project, task } = await newProject()
    const hold = held(`set local role authenticated; select set_config('request.jwt.claim.sub','${leader.id}',true); select public.set_project_submission('${project}','submit',0,'${randomUUID()}')`)
    await hold.ready
    const mutation = sql(userSql(leader.id, `update tasks set title='Too late' where id='${task}'`))
    mutation.catch(() => {})
    await blockedBy(hold); hold.release()
    await hold.done
    await assert.rejects(mutation, /submitted|deadlock|serialization/i)
    assert.equal(await sql(`select title from tasks where id='${task}';`), 'Finished task')
    checked(await leaderClient.from('project_comments').insert({ project_id: project, author_id: leader.id, body: 'Feedback stays available after submission.' }))
    checked(await clients[0].from('project_announcements').insert({ project_id: project, author_id: teacher.id, title: 'Submitted project notice', body: 'Instructor monitoring remains available.' }))
  }
  {
    const { project } = await newProject()
    const forged = await memberClient.from('project_activity').insert({ project_id: project, actor_id: member.id, action: 'submitted', summary: 'Forged local test' })
    assert.equal(forged.error?.code, '42501')
    const results = await Promise.all([call(project), call(project)])
    assert.equal(results.filter(result => !result.error).length, 1)
    assert.ok(results.some(result => result.error?.code === 'PT409'), JSON.stringify(results.map(result => result.error ? { code: result.error.code, message: result.error.message } : { success: true })))
    assert.ok(results.some(result => result.status === 409))
    assert.equal(await sql(`select count(*) from project_submission_events where project_id='${project}';`), '1')
  }
  // Enrollment deletion and leader transfer must not authorize a stale submitter.
  {
    const { project } = await newProject()
    const hold = held(`delete from enrollments where section_id='${course}' and student_id='${leader.id}'`)
    await hold.ready
    const submission = Promise.resolve(call(project))
    await blockedBy(hold); hold.release()
    await hold.done
    assert.match((await submission).error?.message ?? '', /enrollment|access/i)
    await sql(`insert into enrollments(section_id,student_id) values('${course}','${leader.id}');`)
    const transfer = held(`set local role authenticated; select set_config('request.jwt.claim.sub','${teacher.id}',true); select public.update_course_project_roster('${project}',array['${leader.id}'::uuid,'${member.id}'::uuid],'${member.id}')`)
    await transfer.ready
    const stale = Promise.resolve(call(project))
    await blockedBy(transfer); transfer.release()
    await transfer.done
    assert.match((await stale).error?.message ?? '', /leader|owner/i)
    checked(await call(project, 'submit', 0, randomUUID(), memberClient))
    checked(await call(project, 'unsubmit', 1, randomUUID(), memberClient))
  }
  // A lost HTTP response is a retry, not another transition or activity event.
  {
    const { project } = await newProject()
    let dropped = false
    const lossy = createClient(env.API_URL, env.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: async (input, init) => {
      const response = await fetch(input, init)
      if (!dropped && String(input).includes('/rpc/set_project_submission')) { dropped = true; throw new TypeError('Failed to fetch') }
      return response
    } } })
    clients.push(lossy)
    checked(await lossy.auth.signInWithPassword({ email: leader.email, password }))
    const operation = randomUUID()
    assert.ok((await call(project, 'submit', 0, operation, lossy)).error)
    assert.equal(checked(await call(project, 'submit', 0, operation, lossy)).replayed, true)
    checked(await call(project, 'unsubmit', 1))
    const retry = checked(await call(project, 'submit', 0, operation))
    assert.equal(retry.submission_state, 'in_progress')
    assert.equal(retry.submission_revision, 2)
    assert.equal(await sql(`select count(*) from project_submission_events where project_id='${project}';`), '2')
    assert.ok((await call(project, 'unsubmit', 0, operation)).error)
  }
  {
    const author = users[3]
    await sql(`insert into enrollments(section_id,student_id) values('${course}','${author.id}');`)
    const project = checked(await clients[0].rpc('create_course_project', { p_section_id: course, p_name: 'QA Auth Cleanup', p_project_type: 'group', p_due_date: null, p_member_ids: [author.id, member.id], p_leader_id: author.id }))
    await sql(`insert into tasks(project_id,title,status,created_by) values('${project}','Auth cleanup authored task','completed','${author.id}');`)
    checked(await clients[0].rpc('update_course_project_roster', { p_project_id: project, p_member_ids: [author.id, member.id], p_leader_id: member.id }))
    await sql(`insert into tasks(project_id,title,status,created_by,assigned_to) values('${project}','Another students work','completed','${member.id}','${author.id}');`)
    checked(await call(project, 'submit', 0, randomUUID(), memberClient))
    checked(await service.auth.admin.deleteUser(author.id))
    deletedUsers.add(author.id)
    assert.equal(await sql(`select count(*) from tasks where project_id='${project}' and assigned_to is null and created_by='${member.id}';`), '1')
    assert.equal(await sql(`select submission_state from projects where id='${project}';`), 'submitted')
  }
  console.log('PASS: local PostgreSQL task/submission, enrollment and leader races; simultaneous transitions, lost responses and operation reuse')
} finally {
  for (const holder of holders) holder.release()
  await Promise.allSettled(holders.map(holder => holder.done))
  // Delete projects before their course: its project FK intentionally uses SET NULL.
  await sql(`delete from projects where section_id='${course}'; delete from course_sections where id='${course}';`)
  for (const client of clients) await client.auth.signOut()
  for (const user of users) if (!deletedUsers.has(user.id)) checked(await service.auth.admin.deleteUser(user.id))
}
