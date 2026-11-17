// Dedicated local Docker only; fictional accounts, no outbound email or hosted mutations.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'

const started = Date.now()
const trace = (event, detail = {}) => { if (process.env.DEVSCHED_REALTIME_TRACE === '1') console.log(JSON.stringify({ ms: Date.now() - started, event, ...detail })) }
const backend = process.env.SUPABASE_LOCAL_WORKDIR
assert.ok(backend, 'Set SUPABASE_LOCAL_WORKDIR to the dedicated local Docker project')
const container = 'supabase_db_devsched-agent-qa'
assert.equal(execFileSync('docker', ['inspect', container, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'], { encoding: 'utf8' }).trim(), 'devsched-agent-qa')
const status = execFileSync('supabase', ['status', '--workdir', backend, '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const env = Object.fromEntries([...status.matchAll(/^([A-Z_]+)="([^"]*)"$/gm)].map(m => [m[1], m[2]]))
assert.equal(env.API_URL, 'http://127.0.0.1:55421', 'Refuse a hosted or unknown endpoint')
function session(text, held = false) {
  const child = spawn('docker', ['exec', '-i', container, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { stdio: ['pipe', 'pipe', 'pipe'] })
  let out = '', err = '', mark
  const ready = new Promise(resolve => { mark = resolve })
  const done = new Promise((resolve, reject) => {
    child.stdout.on('data', data => { out += data; if (out.includes('QA_LOCK_HELD')) mark() })
    child.stderr.on('data', data => { err += data })
    child.on('error', reject)
    child.on('close', code => code === 0 ? resolve(out.trim()) : reject(new Error(err.slice(-1000))))
  })
  const lockReady = Promise.race([ready, done.then(() => { throw new Error('Lock holder exited early') })])
  lockReady.catch(() => {})
  if (held) child.stdin.write(text); else child.stdin.end(text)
  return { done, ready: lockReady, pid: () => Number(out.match(/QA_BACKEND:(\d+)/)?.[1]), release: () => { if (!child.stdin.writableEnded) child.stdin.end('commit;\n') } }
}
const sql = text => session(text).done
const checked = result => { if (result.error) throw new Error(result.error.message); return result.data }
const rpc = (client, name, parameters) => client.rpc(name, parameters).abortSignal(AbortSignal.timeout(15000))
async function until(predicate, label, timeout = 15000) {
  const end = Date.now() + timeout
  while (Date.now() < end) { if (await predicate()) return; await new Promise(resolve => setTimeout(resolve, 40)) }
  throw new Error('Timed out: ' + label)
}
assert.equal(await sql('select enabled from private.email_delivery_config where id;'), 'f', 'External email must remain disabled')
const migration = await readFile(new URL('../supabase/migrations/20261025070000_workspace_chat.sql', import.meta.url), 'utf8')
const hash = createHash('sha256').update(migration).digest('hex')
await sql('create table if not exists private.qa_chat_migration(version text primary key,hash text not null);')
if (await sql("select to_regclass('public.chat_rooms') is null;") === 't') {
  await sql(`begin;\n${migration}\ninsert into private.qa_chat_migration values('20261025070000','${hash}');\ncommit;`)
} else {
  assert.equal(await sql("select hash from private.qa_chat_migration where version='20261025070000';"), hash, 'Local chat schema differs from source; reconcile explicitly before testing')
}
await sql("notify pgrst,'reload schema';")
const service = createClient(env.API_URL, env.SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const users = [], clients = [], holders = [], channels = []
const course = randomUUID(), password = `QAa1!${randomUUID()}`
const admissionEnabled = await sql('select enabled from private.account_admission_config where id;')
assert.ok(['t', 'f'].includes(admissionEnabled))
try {
  await sql('update private.account_admission_config set enabled=true where id;')
  for (const role of ['instructor', 'student', 'student', 'student', 'admin', 'instructor']) {
    const user = checked(await service.auth.admin.createUser({ email: `chat-${randomUUID()}@example.test`, password, email_confirm: true, user_metadata: { full_name: `QA Chat ${role}` } })).user
    users.push(user)
    await sql(`update public.profiles set role='${role}',onboarding_completed=true where id='${user.id}'; insert into private.account_admissions(user_id,state) values('${user.id}','active') on conflict(user_id) do update set state='active';`)
    const client = createClient(env.API_URL, env.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
    checked(await client.auth.signInWithPassword({ email: user.email, password }))
    assert.equal(checked(await client.auth.getUser()).user.id, user.id)
    trace('authenticated', { role })
    clients.push(client)
  }
  const [teacher, leader, member, classmate] = users
  const [tc, lc, mc, cc, ac, unrelatedTeacher] = clients
  await sql(`insert into course_sections(id,name,instructor_id,created_by,source) values('${course}','QA Chat Isolation','${teacher.id}','${teacher.id}','instructor'); insert into enrollments(section_id,student_id) values('${course}','${leader.id}'),('${course}','${member.id}'),('${course}','${classmate.id}');`)
  const group = checked(await rpc(tc, 'create_course_project', { p_section_id: course, p_name: 'QA Private Chat', p_project_type: 'group', p_due_date: null, p_member_ids: [leader.id, member.id], p_leader_id: leader.id }))
  const roomCalls = await Promise.all([lc, mc, tc, ac].map(client => rpc(client, 'get_or_create_chat_room', { p_kind: 'project', p_scope_id: group })))
  const roomId = checked(roomCalls[0]).id
  assert.ok(roomCalls.every(result => checked(result).id === roomId), 'Concurrent lazy creation must converge')
  const courseRoom = checked(await rpc(cc, 'get_or_create_chat_room', { p_kind: 'course', p_scope_id: course })).id
  const individual = checked(await rpc(tc, 'create_course_project', { p_section_id: course, p_name: 'QA Individual No Chat', p_project_type: 'individual', p_due_date: null, p_member_ids: [leader.id], p_leader_id: null }))
  assert.equal((await rpc(lc, 'get_or_create_chat_room', { p_kind: 'project', p_scope_id: individual })).error?.code, '42501')
  const send = (client, body, id = randomUUID(), room = roomId, reply = null, operation = id) => rpc(client, 'mutate_chat_message', { p_room_id: room, p_action: 'send', p_message_id: id, p_body: body, p_reply_to_id: reply, p_expected_revision: null, p_operation_id: operation })
  const messages = (client, after = null, before = null) => rpc(client, 'list_chat_messages', { p_room_id: roomId, p_after_sequence: after, p_before_sequence: before })
  const state = client => rpc(client, 'get_chat_room_state', { p_room_id: roomId })
  const acknowledge = (client, cursor) => rpc(client, 'update_chat_room_read', { p_room_id: roomId, p_through_sequence: cursor, p_muted: null, p_operation_id: randomUUID() })
  const subscribe = async (client, log, { onJoined, table = 'chat_messages', event = '*' } = {}) => {
    const ch = client.channel('qa-chat-' + randomUUID())
      .on('postgres_changes', { event, schema: 'public', table }, payload => log.push(payload))
    channels.push([client, ch])
    await new Promise((resolve, reject) => {
      let joined = false, postgresReady = false
      const timer = setTimeout(() => reject(new Error('PostgreSQL subscription readiness timed out')), 15000)
      const ready = () => { if (joined && postgresReady) { clearTimeout(timer); resolve() } }
      ch.on('system', {}, payload => {
        trace('postgres-status', { table, extension: payload.extension, status: payload.status })
        if (payload.extension !== 'postgres_changes') return
        if (payload.status === 'ok') { postgresReady = true; ready() }
        else if (payload.status === 'error') { clearTimeout(timer); reject(new Error('PostgreSQL subscription failed')) }
      })
      ch.subscribe(status => {
        trace('subscription-status', { table, status })
        if (status === 'SUBSCRIBED') { joined = true; onJoined?.(); ready() }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(timer); reject(new Error('Realtime subscription failed: ' + status)) }
      })
    })
    return ch
  }
  for (const client of [cc, unrelatedTeacher]) {
    assert.equal((await state(client)).error?.code, '42501')
    assert.deepEqual(checked(await client.from('chat_messages').select('*').eq('room_id', roomId)), [])
    assert.equal((await send(client, 'Guessed room')).error?.code, '42501')
  }
  for (const body of ['\u00a0', '\u2003', '\ufeff', '😀'.repeat(4001)]) assert.equal((await send(lc, body)).error?.code, '22023')
  const realtimeContainer = 'supabase_realtime_devsched-agent-qa'
  const health = () => JSON.parse(execFileSync('docker', ['inspect', realtimeContainer], { encoding: 'utf8' }))[0].State
  let startupMessage
  if (process.argv.includes('--cold-start')) {
    assert.equal(execFileSync('docker', ['inspect', realtimeContainer, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'], { encoding: 'utf8' }).trim(), 'devsched-agent-qa')
    execFileSync('docker', ['restart', realtimeContainer], { stdio: 'pipe' })
    trace('realtime-restarted', { health: health().Health?.Status })
    startupMessage = checked(await send(lc, 'Persisted while realtime starts'))
    assert.equal(checked(await messages(mc)).filter(row => row.id === startupMessage.id).length, 1)
    trace('startup-message-persisted', { count: 1 })
  }
  await until(() => { const state = health(); return state.Running && state.Health?.Status === 'healthy' }, 'realtime service health', 60000)
  trace('service-healthy')
  const memberEvents = [], teacherEvents = []
  let joiningMessage
  const memberChannel = await subscribe(mc, memberEvents, { onJoined: () => {
    joiningMessage = Promise.resolve(send(lc, 'Persisted during websocket join')).then(checked)
    joiningMessage.catch(() => {})
  } })
  const joinedMessage = await joiningMessage
  const startupHistory = checked(await messages(mc))
  for (const row of [startupMessage, joinedMessage].filter(Boolean)) assert.equal(startupHistory.filter(message => message.id === row.id).length, 1, 'Startup catch-up preserves each persisted message exactly once')
  trace('startup-catchup', { count: [startupMessage, joinedMessage].filter(Boolean).length })
  await subscribe(tc, teacherEvents)
  const firstId = randomUUID()
  const same = await Promise.all([send(lc, 'One accepted message', firstId), send(lc, 'One accepted message', firstId)])
  assert.equal(checked(same[0]).id, checked(same[1]).id)
  assert.equal(checked(await messages(mc)).filter(row => row.id === firstId).length, 1, 'First live message must persist exactly once')
  trace('first-live-message-persisted', { count: 1 })
  await until(() => memberEvents.some(e => e.new.id === firstId), 'member message delivery')
  assert.equal(memberEvents.filter(e => e.new.id === firstId && e.eventType === 'INSERT').length, 1)
  assert.equal((await send(lc, 'Changed retry', firstId)).error?.code, '22023')
  const concurrent = await Promise.all([send(lc, 'Parallel A'), send(mc, 'Parallel B'), send(tc, 'Parallel C')])
  const sequences = concurrent.map(result => checked(result).room_sequence)
  assert.equal(new Set(sequences).size, 3)

  // Hold an earlier send before commit. A later send must block on room order;
  // a read/ack cannot observe its uncommitted sequence and skip it permanently.
  const before = checked(await state(lc)).last_sequence
  const heldId = randomUUID(), heldOperation = randomUUID()
  const held = session(`begin; select 'QA_BACKEND:'||pg_backend_pid(); set local role authenticated; select set_config('request.jwt.claim.sub','${leader.id}',true); select public.mutate_chat_message('${roomId}','send','${heldId}','Held send',null,null,'${heldOperation}');\n\\echo QA_LOCK_HELD\n`, true)
  holders.push(held); await held.ready
  const later = Promise.resolve(send(mc, 'Later committed send'))
  await until(async () => await sql(`select exists(select 1 from pg_stat_activity where ${held.pid()}=any(pg_blocking_pids(pid)));`) === 't', 'later send must demonstrably block')
  assert.equal(checked(await state(tc)).last_sequence, before)
  assert.equal((await acknowledge(tc, before + 1)).error?.code, '22023')
  // The first read-state insert also waits on the room FK lock; do not hold
  // that awaited request open while withholding the transaction it depends on.
  const earlierRead = Promise.resolve(acknowledge(tc, before))
  held.release(); await held.done
  checked(await earlierRead)
  assert.equal(checked(await later).room_sequence, before + 2)
  const catchup = checked(await messages(tc, before))
  assert.deepEqual(catchup.map(m => m.room_sequence), [before + 1, before + 2])
  const cursors = await Promise.all([acknowledge(tc, before + 2), acknowledge(tc, before + 1), rpc(tc, 'update_chat_room_read', { p_room_id: roomId, p_through_sequence: null, p_muted: true, p_operation_id: randomUUID() })])
  cursors.forEach(checked)
  assert.equal(checked(await state(tc)).last_read_sequence, before + 2)
  assert.equal(checked(await state(tc)).muted, true, 'Concurrent acknowledgments cannot reset mute')

  // Drop an accepted HTTP response, then retry the exact operation identity.
  let dropped = false
  const lossy = createClient(env.API_URL, env.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: async (input, init) => {
    const response = await fetch(input, init)
    if (!dropped && String(input).includes('/rpc/mutate_chat_message')) { dropped = true; throw new TypeError('Failed to fetch') }
    return response
  } } })
  clients.push(lossy)
  checked(await lossy.auth.signInWithPassword({ email: leader.email, password }))
  const lostId = randomUUID()
  assert.ok((await send(lossy, 'Accepted before connection loss', lostId)).error)
  assert.equal(checked(await send(lossy, 'Accepted before connection loss', lostId)).id, lostId)
  assert.equal(checked(await messages(lc)).filter(message => message.id === lostId).length, 1)

  // Reconnect catches history that arrived while the websocket was absent.
  const cursor = checked(await state(mc)).last_sequence
  await mc.removeChannel(memberChannel)
  const gap = [checked(await send(lc, 'Disconnected A')), checked(await send(tc, 'Disconnected B'))]
  let reconnectingMessage
  await subscribe(mc, memberEvents, { onJoined: () => {
    reconnectingMessage = Promise.resolve(send(lc, 'Persisted during reconnect')).then(checked)
    reconnectingMessage.catch(() => {})
  } })
  gap.push(await reconnectingMessage)
  const reconnectHistory = checked(await messages(mc, cursor))
  assert.deepEqual(reconnectHistory.map(m => m.id), gap.map(m => m.id))
  assert.equal(new Set(reconnectHistory.map(m => m.id)).size, gap.length, 'Reconnect catch-up must not duplicate messages')
  trace('reconnect-catchup', { count: reconnectHistory.length })
  const reportId = randomUUID()
  const report = checked(await rpc(mc, 'report_chat_message', { p_room_id: roomId, p_message_id: firstId, p_reason: 'Review this message', p_operation_id: reportId }))
  assert.equal(checked(await rpc(mc, 'report_chat_message', { p_room_id: roomId, p_message_id: firstId, p_reason: 'Repeated report', p_operation_id: randomUUID() })).id, report.id)
  assert.deepEqual(checked(await lc.from('chat_reports').select('*')), [])
  const edit = checked(await rpc(lc, 'mutate_chat_message', { p_room_id: roomId, p_action: 'edit', p_message_id: firstId, p_body: 'Changed once', p_reply_to_id: null, p_expected_revision: 1, p_operation_id: randomUUID() }))
  assert.equal(edit.revision, 2)
  assert.equal((await rpc(lc, 'mutate_chat_message', { p_room_id: roomId, p_action: 'edit', p_message_id: firstId, p_body: 'Stale', p_reply_to_id: null, p_expected_revision: 1, p_operation_id: randomUUID() })).status, 409)
  checked(await rpc(tc, 'mutate_chat_message', { p_room_id: roomId, p_action: 'delete', p_message_id: firstId, p_body: null, p_reply_to_id: null, p_expected_revision: 2, p_operation_id: randomUUID() }))
  await until(() => memberEvents.some(e => e.new.id === firstId && e.new.deleted_at), 'tombstone delivery')
  const tombstone = memberEvents.find(e => e.new.id === firstId && e.new.deleted_at)
  assert.equal(tombstone.new.body, '')
  assert.equal(tombstone.old.body, undefined, 'Old bodies must not leak through realtime')
  checked(await rpc(tc, 'resolve_chat_report', { p_room_id: roomId, p_report_id: report.id, p_expected_revision: 1, p_resolution: 'content_removed', p_operation_id: randomUUID() }))

  // A live channel loses group visibility immediately after membership removal.
  await sql(`delete from project_members where project_id='${group}' and user_id='${member.id}';`)
  assert.equal((await state(mc)).error?.code, '42501')
  const hidden = checked(await send(tc, 'Revoked group message'))
  const barrier = checked(await send(tc, 'Still allowed course message', randomUUID(), courseRoom))
  await until(() => memberEvents.some(e => e.new.id === barrier.id), 'authorized event after revocation')
  await until(() => teacherEvents.some(e => e.new.id === hidden.id), 'moderator sees group message')
  assert.ok(!memberEvents.some(e => e.new.id === hidden.id), 'Revoked live member must receive no new group body')
  assert.equal((await send(mc, 'One accepted message', firstId)).error?.code, '42501', 'Recheck access before retry lookup')
  await sql(`delete from enrollments where section_id='${course}' and student_id='${classmate.id}';`)
  assert.equal((await rpc(cc, 'get_chat_room_state', { p_room_id: courseRoom })).error?.code, '42501')
  await sql(`update course_sections set instructor_id='${users[5].id}' where id='${course}';`)
  assert.equal((await state(tc)).error?.code, '42501')
  assert.equal((await rpc(tc, 'list_chat_reports', { p_room_id: roomId })).error?.code, '42501')
  await sql(`update private.account_admissions set state='setup_required' where user_id='${leader.id}';`)
  assert.equal((await state(lc)).error?.code, '42501')
  assert.equal((await send(lc, 'One accepted message', firstId)).error?.code, '42501')

  // DELETE bypasses Realtime RLS. Only an opaque row identity may be emitted;
  // an unrelated subscriber must not learn room/account participation keys.
  const readDeletes = []
  await subscribe(cc, readDeletes, { table: 'chat_room_reads', event: 'DELETE' })
  await sql(`insert into chat_room_reads(room_id,user_id) values('${roomId}','${member.id}') on conflict(room_id,user_id) do nothing; delete from chat_room_reads where room_id='${roomId}' and user_id='${member.id}';`)
  await until(() => readDeletes.length > 0, 'read-state deletion delivery')
  assert.deepEqual(Object.keys(readDeletes[0].old), ['id'], 'Read-state deletes must not expose room_id or user_id')

  // Quota is atomic across rooms, not a client debounce.
  const quota = await Promise.all(Array.from({ length: 35 }, (_, i) => send(ac, 'Quota ' + i, randomUUID(), i % 2 ? roomId : courseRoom)))
  assert.equal(quota.filter(result => !result.error).length, 30)
  assert.equal(quota.filter(result => result.error?.code === 'PT429').length, 5)
  const acceptedIndex = quota.findIndex(result => !result.error)
  const accepted = checked(quota[acceptedIndex])
  assert.equal(checked(await send(ac, 'Quota ' + acceptedIndex, accepted.id, acceptedIndex % 2 ? roomId : courseRoom)).id, accepted.id, 'An accepted retry is not charged again at the limit')
  assert.equal(await sql(`select count(*) from private.chat_send_events where actor_id='${users[4].id}';`), '30')
  console.log('PASS: local chat HTTP/websocket isolation, live revocation, tombstones, reconnect, transactional ordering, concurrent room/retry/quota and revision checks')
} finally {
  try {
  for (const holder of holders) holder.release()
  await Promise.allSettled(holders.map(holder => holder.done))
  await Promise.allSettled(channels.map(([client, channel]) => client.removeChannel(channel)))
  await sql(`delete from projects where section_id='${course}'; delete from course_sections where id='${course}';`)
  for (const client of clients) await client.auth.signOut()
  for (const user of users) checked(await service.auth.admin.deleteUser(user.id))
  assert.equal(await sql(`select count(*) from course_sections where id='${course}';`), '0')
  } finally {
    await sql(`update private.account_admission_config set enabled=${admissionEnabled === 't' ? 'true' : 'false'} where id;`)
  }
}
