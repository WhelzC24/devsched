// Real concurrent PostgreSQL sessions, restricted to the named local QA stack.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'

const container = 'supabase_db_devsched-agent-qa'
function docker(args, input = '') {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] })
    let out = '', err = ''
    child.stdout.on('data', value => { out += value })
    child.stderr.on('data', value => { err += value })
    child.on('error', reject)
    child.on('close', code => code === 0 ? resolve(out.trim()) : reject(new Error(err.slice(-700))))
    child.stdin.end(input)
  })
}
const sql = query => docker(['exec', '-i', container, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], query)
const as = (id, command) => `begin;set local role authenticated;set local request.jwt.claim.sub='${id}';${command};commit;`
const admin = randomUUID(), applicants = Array.from({ length: 5 }, randomUUID), section = randomUUID(), legacyProject = randomUUID()
const ids = [admin, ...applicants].map(id => `'${id}'`).join(',')
let originalEnabled
try {
  assert.equal(await docker(['inspect', container, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}']), 'devsched-agent-qa')
  assert.equal(await sql('select enabled from private.email_delivery_config where id;'), 'f', 'Refuse a local stack with enabled mail')
  originalEnabled = await sql('select enabled from private.account_admission_config where id;')
  await sql(`begin;insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values ${[admin, ...applicants].map(id => `('${id}','admission-race-${id}@bisu.edu.ph',now(),'{}')`).join(',')};
    update profiles set role='admin',onboarding_completed=true where id='${admin}';
    update private.account_admissions set state='active' where user_id='${admin}';
    update private.account_admission_config set enabled=true where id;
    insert into course_sections(id,name,instructor_id) values('${section}','Synthetic admission races','${admin}');commit;`)
  const requests = []
  for (const id of applicants) {
    const data = JSON.parse(await sql(as(id, `select public.submit_instructor_request('Synthetic Race Faculty','CS')`)))
    requests.push(data.request.id)
  }
  // Two copies of the same approval must return one terminal decision.
  await Promise.all([1, 2].map(() => sql(as(admin, `select public.decide_instructor_request('${requests[0]}',1,'approved',null)`))))
  assert.equal(await sql(`select count(*) from private.instructor_request_history where request_id='${requests[0]}';`), '1')
  // Different terminal decisions: one succeeds and the other reports a conflict.
  const competing = await Promise.allSettled([
    sql(as(admin, `select public.decide_instructor_request('${requests[1]}',1,'approved',null)`)),
    sql(as(admin, `select public.decide_instructor_request('${requests[1]}',1,'rejected','Synthetic rejection reason')`)),
  ])
  assert.equal(competing.filter(result => result.status === 'fulfilled').length, 1)
  // Withdrawal races approval with the same profile-before-request lock order.
  const withdrawal = await Promise.allSettled([
    sql(as(applicants[2], `select public.withdraw_instructor_request('${requests[2]}',1)`)),
    sql(as(admin, `select public.decide_instructor_request('${requests[2]}',1,'approved',null)`)),
  ])
  assert.equal(withdrawal.filter(result => result.status === 'fulfilled').length, 1)
  // Either enrollment wins (approval blocked), or promotion wins (enrollment
  // denied). No ordering can leave an instructor enrolled as a student.
  await sql(`update private.account_admissions set state='active' where user_id='${applicants[3]}';`)
  const enrollment = await Promise.allSettled([
    sql(`begin;insert into enrollments(student_id,section_id) values('${applicants[3]}','${section}');select pg_sleep(0.15);commit;`),
    sql(as(admin, `select public.decide_instructor_request('${requests[3]}',1,'approved',null)`)),
  ])
  assert.equal(enrollment.filter(result => result.status === 'fulfilled').length, 1)
  assert.equal(await sql(`select count(*) from enrollments e join profiles p on p.id=e.student_id where e.student_id='${applicants[3]}' and p.role='instructor';`), '0')
  // Legacy sectionless membership must serialize against the same profile lock.
  await sql(`update private.account_admissions set state='active' where user_id='${applicants[4]}';insert into projects(id,name,created_by) values('${legacyProject}','Synthetic legacy admission race','${admin}');`)
  const membership = await Promise.allSettled([
    sql(`begin;insert into project_members(project_id,user_id,role) values('${legacyProject}','${applicants[4]}','owner');select pg_sleep(0.15);commit;`),
    sql(as(admin, `select public.decide_instructor_request('${requests[4]}',1,'approved',null)`)),
  ])
  assert.equal(membership.filter(result => result.status === 'fulfilled').length, 1)
  assert.equal(await sql(`select count(*) from project_members m join profiles p on p.id=m.user_id where m.project_id='${legacyProject}' and p.role='instructor';`), '0')
  for (const request of requests.slice(0, 3)) assert.equal(await sql(`select count(*) from private.instructor_request_history where request_id='${request}';`), '1')
  console.log('PASS: concurrent approval retries, conflicting decisions, withdrawal/approval, enrollment/promotion and legacy-membership/promotion isolation')
} finally {
  if (originalEnabled !== undefined) {
    await sql(`begin;
      delete from private.instructor_request_history where request_id in(select id from private.instructor_requests where user_id in(${ids}));
      delete from private.instructor_requests where user_id in(${ids});
      delete from notifications where user_id in(${ids}) or source_student_id in(${ids});
      delete from audit_logs where user_id in(${ids});
      delete from projects where id='${legacyProject}';
      delete from course_sections where id='${section}';
      delete from auth.users where id in(${ids});
      update private.account_admission_config set enabled=${originalEnabled === 't'} where id;
      commit;`)
    console.log('Synthetic admission race fixtures removed; local mail remains disabled.')
  }
}
