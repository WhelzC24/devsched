// Disposable local Auth/Realtime notification fixtures; never hosted.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

import { createClient } from '@supabase/supabase-js'

const backend = process.env.SUPABASE_LOCAL_WORKDIR
assert.ok(backend, 'Set SUPABASE_LOCAL_WORKDIR to the isolated local project')
const container = 'supabase_db_devsched-agent-qa'
assert.equal(execFileSync('docker', ['inspect', container, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'], { encoding: 'utf8' }).trim(), 'devsched-agent-qa')
const status = JSON.parse(execFileSync('supabase', ['status', '--workdir', backend, '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
assert.equal(status.API_URL, 'http://127.0.0.1:55421')
const sql = input => execFileSync('docker', ['exec', '-i', container, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input, encoding: 'utf8' }).trim()
assert.equal(sql('select enabled from private.email_delivery_config where id;'), 'f', 'External email must be disabled')
const checked = result => { if (result.error) throw new Error(result.error.message); return result.data }
const client = key => createClient(status.API_URL, key, { auth: { persistSession: false, autoRefreshToken: false } })
const admin = client(status.SERVICE_ROLE_KEY), users = [], clients = [], channels = [], ids = []
const password = `QAa1!${randomUUID()}`
const failures = []
async function until(predicate, label, timeout = 15000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) { if (await predicate()) return; await new Promise(resolve => setTimeout(resolve, 40)) }
  throw new Error('Timed out: ' + label)
}
async function insert(userId, audience, title) {
  const row = { id: randomUUID(), user_id: userId, audience, type: 'info', title, message: 'Disposable local notification QA', read: false }
  ids.push(row.id); checked(await admin.from('notifications').insert(row)); return row
}
async function inbox(c) {
  const notifications = [], reads = new Set()
  for (let offset = 0; offset < ids.length; offset += 100) {
    notifications.push(...checked(await c.from('notifications').select('id,user_id,read,title').in('id', ids.slice(offset, offset + 100))))
  }
  const userId = checked(await c.auth.getSession()).session.user.id
  const broadcastIds = notifications.filter(row => row.user_id === null).map(row => row.id)
  for (let offset = 0; offset < broadcastIds.length; offset += 100) {
    const records = checked(await c.from('notification_reads').select('notification_id').eq('user_id', userId).in('notification_id', broadcastIds.slice(offset, offset + 100)))
    records.forEach(row => reads.add(row.notification_id))
  }
  return notifications.map(row => ({ ...row, read: row.user_id === null ? reads.has(row.id) : row.read }))
}
try {
  for (const role of ['student', 'student', 'instructor', 'admin']) {
    const user = checked(await admin.auth.admin.createUser({ email: `notification-${randomUUID()}@example.test`, password, email_confirm: true, user_metadata: { full_name: `QA Notification ${role}` } })).user
    users.push(user)
    sql(`update profiles set role='${role}',onboarding_completed=true where id='${user.id}'; insert into private.account_admissions(user_id,state) values('${user.id}','active') on conflict(user_id) do update set state='active';`)
    const c = client(status.ANON_KEY); checked(await c.auth.signInWithPassword({ email: user.email, password })); clients.push(c)
  }
  let startup
  if (process.argv.includes('--cold-start')) {
    const realtime = 'supabase_realtime_devsched-agent-qa'
    assert.equal(execFileSync('docker', ['inspect', realtime, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'], { encoding: 'utf8' }).trim(), 'devsched-agent-qa')
    execFileSync('docker', ['restart', realtime], { stdio: 'pipe' })
    startup = await insert(null, 'all', `Startup notification ${randomUUID()}`)
    await until(() => JSON.parse(execFileSync('docker', ['inspect', realtime], { encoding: 'utf8' }))[0].State.Health.Status === 'healthy', 'realtime health', 60000)
  }
  const logs = clients.map(() => [])
  for (const [i, c] of clients.entries()) {
    let joined = false, ready = false
    const ch = c.channel('notification-qa-' + randomUUID()).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, payload => logs[i].push(payload.new.id))
    channels.push([c, ch])
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Notification CDC readiness timed out')), 15000)
      const complete = () => { if (joined && ready) { clearTimeout(timer); resolve() } }
      ch.on('system', {}, payload => {
        if (payload.extension !== 'postgres_changes') return
        if (payload.status === 'error') { clearTimeout(timer); reject(new Error(payload.message)) }
        if (payload.status === 'ok') { ready = true; complete() }
      }).subscribe(state => {
        if (state === 'SUBSCRIBED') { joined = true; complete() }
        if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') { clearTimeout(timer); reject(new Error('Notification channel failed: ' + state)) }
      })
    })
  }
  if (startup) for (const c of clients) assert.equal((await inbox(c)).filter(row => row.id === startup.id).length, 1, 'Startup notification is persisted and recoverable')
  const a = await insert(users[0].id, null, 'Personal A ' + randomUUID()), b = await insert(users[1].id, null, 'Personal B ' + randomUUID())
  const students = await insert(null, 'students', 'Students ' + randomUUID()), instructors = await insert(null, 'instructors', 'Instructors ' + randomUUID()), all = await insert(null, 'all', 'All ' + randomUUID())
  const expected = [[a, students, all], [b, students, all], [instructors, all], [students, instructors, all]]
  const liveIds = [a, b, students, instructors, all].map(row => row.id)
  await until(() => logs.every(log => log.includes(all.id)), 'broadcast delivery barrier')
  for (const [i, c] of clients.entries()) {
    assert.deepEqual(logs[i].filter(id => liveIds.includes(id)).sort(), expected[i].map(row => row.id).sort(), 'Exactly-once delivery and role/personal privacy')
    assert.deepEqual((await inbox(c)).filter(row => liveIds.includes(row.id)).map(row => row.id).sort(), expected[i].map(row => row.id).sort())
  }
  checked(await clients[0].from('notification_reads').insert({ user_id: users[0].id, notification_id: students.id }))
  assert.equal((await inbox(clients[0])).find(row => row.id === students.id).read, true)
  assert.equal((await inbox(clients[1])).find(row => row.id === students.id).read, false)
  console.log('PASS: notification CDC readiness, exactly-once personal/broadcast delivery, role isolation, durable startup catch-up and per-user read state')

  if (process.argv.includes('--browser')) {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    try {
      for (const width of [1440, 390]) {
        checked(await admin.from('notification_reads').delete().eq('user_id', users[0].id))
        const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' })
        const allowedOrigins = new Set(['http://127.0.0.1:4192', status.API_URL])
        const blockedOrigins = new Set()
        await context.route('**/*', route => {
          const target = new URL(route.request().url())
          if (['http:', 'https:'].includes(target.protocol) && !allowedOrigins.has(target.origin)) {
            blockedOrigins.add(target.origin)
            return route.abort()
          }
          return route.continue()
        })
        await context.routeWebSocket('**/*', socket => {
          const origin = new URL(socket.url()).origin.replace(/^ws/, 'http')
          if (allowedOrigins.has(origin)) socket.connectToServer()
          else {
            blockedOrigins.add(origin)
            socket.close()
          }
        })
        const page = await context.newPage(), systemErrors = []
        const readyTopics = new Set(), pendingInboxReads = new Set()
        let lastInboxActivity = Date.now()
        page.on('request', request => {
          const target = new URL(request.url())
          if (request.method() === 'GET' && target.origin === status.API_URL &&
              ['/rest/v1/notifications', '/rest/v1/notification_reads'].includes(target.pathname)) {
            pendingInboxReads.add(request)
            lastInboxActivity = Date.now()
          }
        })
        page.on('requestfinished', request => {
          if (pendingInboxReads.delete(request)) lastInboxActivity = Date.now()
        })
        page.on('websocket', socket => socket.on('framereceived', frame => {
          try {
            const parsed = JSON.parse(String(frame.payload)), topic = Array.isArray(parsed) ? parsed[2] : parsed.topic, event = Array.isArray(parsed) ? parsed[3] : parsed.event, payload = Array.isArray(parsed) ? parsed[4] : parsed.payload
            if (String(topic).includes('ntf-') && event === 'system' && payload.status === 'error') systemErrors.push(payload.message)
            if (String(topic).includes('ntf-') && event === 'system' && payload.extension === 'postgres_changes' && payload.status === 'ok') {
              readyTopics.add(topic)
              lastInboxActivity = Date.now()
            }
          } catch { /* Frames from Vite and other channels are outside this check. */ }
        }))
        await page.goto('http://127.0.0.1:4192/auth?view=signin')
        await page.locator('#auth-email-input').fill(users[0].email); await page.locator('#auth-password-input').fill(password); await page.locator('button[type=submit]').click()
        await page.getByRole('heading', { name: 'Welcome to DevSched' }).waitFor(); await page.getByRole('button', { name: 'Open my workspace' }).click()
        await page.waitForURL(url => !url.pathname.startsWith('/auth') && url.pathname !== '/welcome')
        readyTopics.clear()
        pendingInboxReads.clear()
        await page.goto('http://127.0.0.1:4192/notifications')
        await page.getByRole('heading', { name: a.title, exact: true }).waitFor()
        // Let the 250ms readiness debounce and its reads settle before live writes.
        // This also handles one channel becoming ready before the other.
        await until(() => readyTopics.size >= 2 && pendingInboxReads.size === 0 && Date.now() - lastInboxActivity >= 500, 'both browser inbox subscriptions and settled readiness reads')
        const fresh = await insert(users[0].id, null, 'Browser personal ' + randomUUID()), shared = await insert(null, 'all', 'Browser broadcast ' + randomUUID())
        for (const row of [fresh, shared]) { await page.getByRole('heading', { name: row.title, exact: true }).waitFor(); assert.equal(await page.getByRole('heading', { name: row.title, exact: true }).count(), 1) }
        assert.equal(await page.getByRole('heading', { name: b.title, exact: true }).count(), 0)
        assert.equal(await page.getByRole('heading', { name: instructors.title, exact: true }).count(), 0)
        for (const row of [fresh, shared]) {
          await page.getByRole('button').filter({ has: page.getByRole('heading', { name: row.title, exact: true }) }).click()
          await until(async () => (await inbox(clients[0])).find(item => item.id === row.id)?.read === true, 'single acknowledgement persistence')
        }
        await page.getByRole('button', { name: 'Mark All Read', exact: true }).click()
        await page.getByText('0 unread notifications', { exact: true }).waitFor()
        const fixtureIds = new Set([...expected[0], fresh, shared, ...(startup ? [startup] : [])].map(row => row.id))
        await until(async () => {
          const rows = (await inbox(clients[0])).filter(row => fixtureIds.has(row.id))
          return rows.length === fixtureIds.size && rows.every(row => row.read)
        }, 'fixture read-all persistence')
        assert.equal((await inbox(clients[1])).find(row => row.id === students.id).read, false)
        const burstPrefix = `Browser burst ${randomUUID()}`
        const burst = Array.from({ length: 222 }, (_, index) => ({
          id: randomUUID(), user_id: index < 111 ? users[0].id : null,
          audience: index < 111 ? null : 'students', type: 'info',
          title: `${burstPrefix} ${index}`, message: 'Disposable burst verification', read: false,
        }))
        ids.push(...burst.map(row => row.id))
        checked(await admin.from('notifications').insert(burst))
        await until(async () => (await page.getByRole('heading', { name: new RegExp(burstPrefix) }).count()) === burst.length, 'all burst notifications outside both history windows')
        await page.getByText(`${burst.length} unread notifications`, { exact: true }).waitFor()
        await page.getByRole('button', { name: 'DevSched home', exact: true }).click()
        await page.waitForURL(url => url.pathname === '/dashboard')
        await page.getByRole('button', { name: `Notifications, ${burst.length} unread`, exact: true }).click()
        await page.waitForURL(url => url.pathname === '/notifications')
        await until(async () => (await page.getByRole('heading', { name: new RegExp(burstPrefix) }).count()) === burst.length, 'retained unread rows after inbox navigation')
        await page.getByRole('button', { name: 'Mark All Read', exact: true }).click()
        const burstIds = new Set(burst.map(row => row.id))
        await until(async () => {
          const rows = (await inbox(clients[0])).filter(row => burstIds.has(row.id))
          return rows.length === burst.length && rows.every(row => row.read)
        }, 'large-burst read-all persistence')
        for (let offset = 0; offset < burst.length; offset += 100) {
          checked(await admin.from('notifications').delete().in('id', burst.slice(offset, offset + 100).map(row => row.id)))
        }
        assert.deepEqual(systemErrors, [], 'Notification channel must not reject its filters')
        assert.deepEqual([...blockedOrigins], [], 'Browser must use only the isolated frontend and backend')
        console.log(`PASS: managed Chromium notification UI at ${width}px, live inserts, ${burst.length}-row burst, role privacy, read-all and no rejected filters`)
        await context.close()
      }
    } finally { await browser.close() }
  }
} catch (error) {
  failures.push(error)
} finally {
  const channelCleanup = await Promise.allSettled(channels.map(([c, ch]) => c.removeChannel(ch)))
  const sessionCleanup = await Promise.allSettled(clients.map(async c => checked(await c.auth.signOut())))
  const notificationCleanup = []
  for (let offset = 0; offset < ids.length; offset += 100) {
    notificationCleanup.push(admin.from('notifications').delete().in('id', ids.slice(offset, offset + 100)).then(checked))
  }
  const notificationResults = await Promise.allSettled(notificationCleanup)
  const userResults = await Promise.allSettled(users.map(async user => checked(await admin.auth.admin.deleteUser(user.id))))
  for (const result of [...channelCleanup, ...sessionCleanup, ...notificationResults, ...userResults]) {
    if (result.status === 'rejected') failures.push(result.reason)
  }
}
if (failures.length) throw new AggregateError(failures, 'Notification checks or fixture cleanup failed')
