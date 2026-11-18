// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

type TestNotification = { id: string; user_id: string | null; read: boolean; title: string; created_at: string }
type Binding = { type: string; filter: { event?: string; table?: string; filter?: string }; callback: (payload?: unknown) => unknown }
const state = vi.hoisted(() => ({ read: false, queryCount: 0, failure: null as null | 'personal' | 'broadcast' | 'reads', deferBroadcastOnce: false, release: null as null | (() => void), extras: [] as TestNotification[], broadcasts: [] as TestNotification[], readBroadcasts: [] as { notification_id: string }[], bindings: [] as Binding[], status: (_status: string) => { void _status } }))
const writes = vi.hoisted(() => ({ batches: [] as string[][], readBatches: [] as string[][], failBatch: 0, defer: false, release: null as null | (() => void) }))
const sessionLookup = vi.hoisted(() => ({ error: null as Error | null }))
vi.mock('../lib/supabase', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'student' } } }, error: sessionLookup.error }) },
  from: (table: string) => {
    let broadcast = false
    let limit = Infinity
    let selectedIds: Set<string> | null = null
    let ordered = false
    let updating = false
    let upserting: { notification_id: string; user_id: string }[] | null = null
    const query = {
      select: () => query,
      eq: (column: string, value: string) => { if (updating && column === 'id') selectedIds = new Set([value]); return query },
      order: () => { ordered = true; return query },
      limit: (value: number) => { limit = value; return query },
      in: (_column: string, ids: string[]) => { selectedIds = new Set(ids); return query },
      update: () => { updating = true; return query },
      upsert: (values: { notification_id: string; user_id: string }[] | { notification_id: string; user_id: string }, options: { ignoreDuplicates: boolean }) => {
        expect(options.ignoreDuplicates).toBe(true)
        upserting = Array.isArray(values) ? values : [values]
        return query
      },
      is: () => { broadcast = true; return query },
      then: (resolve: (value: unknown) => void) => {
        if (upserting) {
          writes.readBatches.push(upserting.map(row => row.notification_id))
          const ids = new Set(state.readBroadcasts.map(row => row.notification_id))
          upserting.forEach(row => ids.add(row.notification_id))
          state.readBroadcasts = [...ids].map(notification_id => ({ notification_id }))
          return resolve({ data: null, error: null })
        }
        if (updating) {
          const ids = [...selectedIds!]
          writes.batches.push(ids)
          if (writes.failBatch === writes.batches.length) return resolve({ data: null, error: new Error('Update failed') })
          const complete = () => {
            state.extras = state.extras.map(row => selectedIds!.has(row.id) ? { ...row, read: true } : row)
            if (selectedIds!.has('notice')) state.read = true
            resolve({ data: null, error: null })
          }
          if (writes.defer) { writes.defer = false; writes.release = complete }
          else complete()
          return
        }
        if (table === 'notifications' && !broadcast) state.queryCount++
        const source = table === 'notification_reads' ? 'reads' : broadcast ? 'broadcast' : 'personal'
        const rows = table === 'notification_reads' ? state.readBroadcasts
          : table === 'notifications' && !broadcast
            ? [{ id: 'notice', user_id: 'student', read: state.read, title: 'Assignment', created_at: '2026-09-14T00:00:00Z' }, ...state.extras]
            : state.broadcasts
        const orderedRows = ordered ? [...rows as TestNotification[]].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)) : rows
        const result = { data: selectedIds
          ? table === 'notification_reads'
            ? state.readBroadcasts.filter(row => selectedIds!.has(row.notification_id))
            : [{ id: 'notice', user_id: 'student', read: state.read, title: 'Assignment', created_at: '2026-09-14T00:00:00Z' }, ...state.extras, ...state.broadcasts].filter(row => selectedIds!.has(row.id))
          : orderedRows.slice(0, limit), error: state.failure === source ? new Error('Temporary query failure') : null }
        if (broadcast && state.deferBroadcastOnce) {
          state.deferBroadcastOnce = false
          state.release = () => resolve(result)
        } else resolve(result)
      },
    }
    return query
  },
  channel: () => {
    const channel = { on: (type: string, filter: Binding['filter'], callback: Binding['callback']) => { state.bindings.push({ type, filter, callback }); return channel }, subscribe: (callback: (status: string) => void) => { state.status = callback } }
    return channel
  },
  removeChannel: async () => {},
} }))
import useNotifications from './useNotifications'

class TestBroadcastChannel {
  static receivers: TestBroadcastChannel[] = []
  onmessage: (() => void) | null = null
  constructor() { TestBroadcastChannel.receivers.push(this) }
  postMessage() {
    for (const receiver of TestBroadcastChannel.receivers) {
      if (receiver !== this) queueMicrotask(() => receiver.onmessage?.())
    }
  }
  close() { TestBroadcastChannel.receivers = TestBroadcastChannel.receivers.filter(c => c !== this) }
}
beforeEach(() => {
  sessionLookup.error = null
  writes.batches = []; writes.readBatches = []; writes.failBatch = 0; writes.defer = false; writes.release = null
  state.read = false; state.queryCount = 0; state.failure = null; state.deferBroadcastOnce = false; state.release = null; state.extras = []; state.broadcasts = []; state.readBroadcasts = []; state.bindings = []
  vi.stubGlobal('BroadcastChannel', TestBroadcastChannel)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })

it('reports an unsuccessful initial load and clears it on retry', async () => {
  state.failure = 'broadcast'
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.loadFailed).toBe(true)
  state.failure = null
  await act(async () => { await result.current.refresh() })
  expect(result.current.loadFailed).toBe(false)
  expect(result.current.unreadCount).toBe(1)
})

it('keeps a session lookup failure distinct from a signed-out inbox', async () => {
  sessionLookup.error = new Error('Temporary session lookup error')
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.loadFailed).toBe(true)
  expect(state.queryCount).toBe(0)
  state.broadcasts = [{ id: 'retry-broadcast', user_id: null, read: false, title: 'Shared', created_at: '2026-09-15T00:00:00Z' }]
  sessionLookup.error = null
  await act(async () => { await result.current.refresh() })
  expect(result.current.loadFailed).toBe(false)
  await act(async () => { await result.current.markRead('retry-broadcast') })
  expect(state.readBroadcasts).toContainEqual({ notification_id: 'retry-broadcast' })
})

it('reconciles the inbox and unread badge when another tab marks a notification read', async () => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  state.read = true
  await act(async () => { TestBroadcastChannel.receivers.forEach(c => c.onmessage?.()) })
  expect(result.current.unreadCount).toBe(0)
  expect(result.current.notifications[0].read).toBe(true)
})

it('reconciles missed changes after reconnect and when the tab regains focus', async () => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  state.read = true
  await act(async () => { state.status('SUBSCRIBED') })
  await waitFor(() => expect(result.current.unreadCount).toBe(0))
  state.read = false
  await act(async () => { window.dispatchEvent(new Event('focus')) })
  expect(result.current.unreadCount).toBe(1)
})

it('uses one RLS-scoped notification insert subscription without an unsupported null filter', async () => {
  renderHook(() => useNotifications())
  await waitFor(() => expect(state.bindings.length).toBeGreaterThan(0))
  const inserts = state.bindings.filter(binding => binding.type === 'postgres_changes' && binding.filter.table === 'notifications' && binding.filter.event === 'INSERT')
  expect(inserts).toHaveLength(1)
  expect(inserts[0].filter.filter).toBeUndefined()
})

it('reconciles duplicate insert events with authoritative per-user broadcast read state', async () => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  const broadcast: TestNotification = { id: 'public', user_id: null, read: false, title: 'Broadcast', created_at: '2026-09-15T00:00:00Z' }
  state.extras = [{ id: 'personal', user_id: 'student', read: false, title: 'Personal', created_at: '2026-09-16T00:00:00Z' }]
  state.broadcasts = [broadcast]; state.readBroadcasts = [{ notification_id: 'public' }]
  const insert = state.bindings.find(binding => binding.type === 'postgres_changes' && binding.filter.table === 'notifications' && binding.filter.event === 'INSERT' && (!binding.filter.filter || binding.filter.filter === 'user_id=is.null'))!
  await act(async () => { await insert.callback({ new: broadcast }); await insert.callback({ new: broadcast }) })
  await waitFor(() => expect(result.current.notifications.map(row => row.id)).toEqual(['personal', 'public', 'notice']))
  expect(result.current.notifications.find(row => row.id === 'public')?.read).toBe(true)
  expect(result.current.unreadCount).toBe(2)
})

it('catches notifications committed after websocket join but before PostgreSQL readiness', async () => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  await act(async () => { state.status('SUBSCRIBED') })
  state.extras = [{ id: 'startup', user_id: 'student', read: false, title: 'Startup', created_at: '2026-09-16T00:00:00Z' }]
  const system = state.bindings.find(binding => binding.type === 'system')
  expect(system).toBeDefined()
  await act(async () => { await system!.callback({ extension: 'postgres_changes', status: 'ok' }) })
  await waitFor(() => expect(result.current.notifications.map(row => row.id)).toEqual(['startup', 'notice']))
  expect(result.current.unreadCount).toBe(2)
})

it('does not let a slower older refresh overwrite a newer inbox', async () => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  state.deferBroadcastOnce = true
  let older!: Promise<void>
  act(() => { older = result.current.refresh() })
  await waitFor(() => expect(state.release).toBeTypeOf('function'))
  state.extras = [{ id: 'latest', user_id: 'student', read: false, title: 'Latest', created_at: '2026-09-16T00:00:00Z' }]
  await act(async () => { await result.current.refresh() })
  expect(result.current.notifications.map(row => row.id)).toEqual(['latest', 'notice'])
  await act(async () => { state.release!(); await older })
  expect(result.current.notifications.map(row => row.id)).toEqual(['latest', 'notice'])
})

it.each(['personal', 'broadcast', 'reads'] as const)('preserves the confirmed inbox when the %s query fails', async source => {
  state.broadcasts = [{ id: 'broadcast', user_id: null, read: false, title: 'Shared', created_at: '2026-09-15T00:00:00Z' }]
  state.readBroadcasts = [{ notification_id: 'broadcast' }]
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.notifications).toHaveLength(2))
  const confirmed = result.current.notifications
  expect(result.current.unreadCount).toBe(1)

  state.failure = source
  state.extras = [{ id: 'incoming', user_id: 'student', read: false, title: 'Incoming', created_at: '2026-09-16T00:00:00Z' }]
  state.readBroadcasts = []
  await act(async () => { await result.current.refresh() })

  expect(result.current.notifications).toEqual(confirmed)
  expect(result.current.unreadCount).toBe(1)
  expect(result.current.loading).toBe(false)
})

it('coalesces insert bursts and catches changes received during an active read', async () => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  const initialQueries = state.queryCount
  const insert = state.bindings.find(binding => binding.filter.event === 'INSERT')!
  state.deferBroadcastOnce = true
  act(() => { for (let i = 0; i < 10; i++) insert.callback({ new: {} }) })
  await waitFor(() => expect(state.release).toBeTypeOf('function'))
  expect(state.queryCount).toBe(initialQueries + 1)
  state.broadcasts = [{ id: 'trailing', user_id: null, read: false, title: 'Trailing', created_at: '2026-09-17T00:00:00Z' }]
  act(() => { for (let i = 0; i < 10; i++) insert.callback({ new: {} }) })
  expect(state.queryCount).toBe(initialQueries + 1)
  await act(async () => { state.release!() })
  await waitFor(() => expect(result.current.notifications[0]?.id).toBe('trailing'))
  expect(state.queryCount).toBe(initialQueries + 2)
})

it('retries a failed realtime read without losing the confirmed inbox', async () => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  vi.useFakeTimers()
  state.failure = 'personal'
  state.extras = [{ id: 'retry', user_id: 'student', read: false, title: 'Retry', created_at: '2026-09-18T00:00:00Z' }]
  act(() => { state.bindings.find(binding => binding.filter.event === 'INSERT')!.callback({ new: {} }) })
  await act(async () => { await vi.advanceTimersByTimeAsync(250) })
  expect(result.current.unreadCount).toBe(1)
  state.failure = null
  await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
  expect(result.current.notifications[0]?.id).toBe('retry')
  expect(result.current.unreadCount).toBe(2)
})

it('bounds realtime retries and cancels queued work on unmount', async () => {
  const { result, unmount } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  const initialQueries = state.queryCount
  vi.useFakeTimers()
  state.failure = 'personal'
  const insert = state.bindings.find(binding => binding.filter.event === 'INSERT')!
  act(() => { insert.callback({ new: {} }) })
  await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
  expect(state.queryCount).toBe(initialQueries + 4)
  await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
  expect(state.queryCount).toBe(initialQueries + 4)
  act(() => { insert.callback({ new: {} }) })
  unmount()
  await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
  expect(state.queryCount).toBe(initialQueries + 4)
})

it('retains realtime reconciliation when a newer manual refresh fails', async () => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  vi.useFakeTimers()
  state.deferBroadcastOnce = true
  act(() => { state.bindings.find(binding => binding.filter.event === 'INSERT')!.callback({ new: {} }) })
  await act(async () => { await vi.advanceTimersByTimeAsync(250) })
  expect(state.release).toBeTypeOf('function')
  state.failure = 'personal'
  await act(async () => { await result.current.refresh() })
  state.failure = null
  state.extras = [{ id: 'superseded-retry', user_id: 'student', read: false, title: 'Retry', created_at: '2026-09-18T00:00:00Z' }]
  await act(async () => { state.release!() })
  await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
  expect(result.current.notifications[0]?.id).toBe('superseded-retry')
})

it.each([61, 421])('keeps all %i delivered notifications beyond the history window', async count => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  state.extras = Array.from({ length: count }, (_, index) => ({ id: `burst-${index}`, user_id: 'student', read: false, title: 'Burst', created_at: '2026-09-18T00:00:00Z' }))
  const insert = state.bindings.find(binding => binding.filter.event === 'INSERT')!
  act(() => { for (const row of state.extras) insert.callback({ new: row }) })
  await waitFor(() => expect(result.current.notifications).toHaveLength(count + 1))
  expect(result.current.unreadCount).toBe(count + 1)
  expect(new Set(result.current.notifications.map(row => row.id)).size).toBe(count + 1)
  state.extras = []
  await act(async () => { await result.current.refresh() })
  expect(result.current.notifications.map(row => row.id)).toEqual(['notice'])
  expect(result.current.unreadCount).toBe(1)
})

it.each([false, true])('marks a large inbox read with safe batches and recovery (partial failure %s)', async partialFailure => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  state.extras = Array.from({ length: 421 }, (_, index) => ({ id: `read-${index}`, user_id: 'student', read: false, title: 'Read', created_at: '2026-09-18T00:00:00Z' }))
  const insert = state.bindings.find(binding => binding.filter.event === 'INSERT')!
  act(() => { for (const row of state.extras) insert.callback({ new: row }) })
  await waitFor(() => expect(result.current.notifications).toHaveLength(422))
  writes.failBatch = partialFailure ? 2 : 0
  await act(async () => { await result.current.markAllRead() })
  expect(writes.batches.every(batch => batch.length <= 100)).toBe(true)
  if (partialFailure) {
    expect(result.current.unreadCount).toBe(322)
    writes.failBatch = 0
    await act(async () => { await result.current.markAllRead() })
  }
  expect(result.current.unreadCount).toBe(0)
  await act(async () => { await result.current.refresh() })
  expect(result.current.notifications).toHaveLength(50)
  expect(result.current.unreadCount).toBe(0)
})

it('acknowledges large broadcast bursts in idempotent batches', async () => {
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  state.broadcasts = Array.from({ length: 201 }, (_, index) => ({ id: `shared-${index}`, user_id: null, read: false, title: 'Shared', created_at: '2026-09-18T00:00:00Z' }))
  state.readBroadcasts = [{ notification_id: 'shared-0' }]
  const insert = state.bindings.find(binding => binding.filter.event === 'INSERT')!
  act(() => { state.broadcasts.forEach(row => insert.callback({ new: row })) })
  await waitFor(() => expect(result.current.notifications).toHaveLength(202))
  expect(result.current.unreadCount).toBe(201)
  state.readBroadcasts.push({ notification_id: 'shared-1' })
  await act(async () => { await result.current.markAllRead() })
  expect(writes.readBatches).toHaveLength(2)
  expect(writes.readBatches.every(batch => batch.length <= 100)).toBe(true)
  expect(state.readBroadcasts).toHaveLength(201)
  expect(result.current.unreadCount).toBe(0)
})

it('shares unread session deliveries between the badge and a newly opened inbox', async () => {
  const badge = renderHook(() => useNotifications())
  await waitFor(() => expect(badge.result.current.unreadCount).toBe(1))
  state.extras = Array.from({ length: 61 }, (_, index) => ({ id: `navigation-${index}`, user_id: 'student', read: false, title: 'Navigation', created_at: '2026-09-18T00:00:00Z' }))
  const insert = state.bindings.find(binding => binding.filter.event === 'INSERT')!
  act(() => { state.extras.forEach(row => insert.callback({ new: row })) })
  await waitFor(() => expect(badge.result.current.unreadCount).toBe(62))
  const inbox = renderHook(() => useNotifications())
  await waitFor(() => expect(inbox.result.current.notifications).toHaveLength(62))
  await act(async () => { await inbox.result.current.markAllRead() })
  await waitFor(() => expect(badge.result.current.unreadCount).toBe(0))
  expect(inbox.result.current.unreadCount).toBe(0)
})

it.each([
  { timing: 'before', single: false }, { timing: 'during', single: false },
  { timing: 'before', single: true }, { timing: 'during', single: true },
])('keeps acknowledgements when a read started $timing the mutation (single $single)', async ({ timing, single }) => {
  vi.stubGlobal('BroadcastChannel', undefined)
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  const acknowledge = () => single ? result.current.markRead('notice') : result.current.markAllRead()
  let mutation: Promise<void> | undefined
  if (timing === 'during') {
    writes.defer = true
    act(() => { mutation = acknowledge() })
    await waitFor(() => expect(writes.release).toBeTypeOf('function'))
  }
  state.deferBroadcastOnce = true
  let older!: Promise<void>
  act(() => { older = result.current.refresh() })
  await waitFor(() => expect(state.release).toBeTypeOf('function'))
  await act(async () => {
    if (mutation) { writes.release!(); await mutation }
    else await acknowledge()
  })
  expect(result.current.unreadCount).toBe(0)
  await act(async () => { state.release!(); await older })
  expect(result.current.unreadCount).toBe(0)
})

it('releases a single acknowledged row outside the history window', async () => {
  vi.stubGlobal('BroadcastChannel', undefined)
  const first = renderHook(() => useNotifications())
  await waitFor(() => expect(first.result.current.unreadCount).toBe(1))
  state.extras = Array.from({ length: 61 }, (_, index) => ({ id: `single-${index}`, user_id: 'student', read: false, title: 'Single', created_at: '2026-09-18T00:00:00Z' }))
  const insert = state.bindings.find(binding => binding.filter.event === 'INSERT')!
  act(() => { state.extras.forEach(row => insert.callback({ new: row })) })
  await waitFor(() => expect(first.result.current.notifications).toHaveLength(62))
  await act(async () => { await first.result.current.markRead('notice') })
  first.unmount()
  const reopened = renderHook(() => useNotifications())
  await waitFor(() => expect(reopened.result.current.notifications).toHaveLength(61))
  expect(reopened.result.current.notifications.some(row => row.id === 'notice')).toBe(false)
  expect(reopened.result.current.unreadCount).toBe(61)
})

it.each(['single', 'all'])('signals %s acknowledgement before a slow source reconciliation', async action => {
  const postMessage = vi.fn()
  vi.stubGlobal('BroadcastChannel', class {
    onmessage = null
    postMessage = postMessage
    close() {}
  })
  const { result } = renderHook(() => useNotifications())
  await waitFor(() => expect(result.current.unreadCount).toBe(1))
  state.deferBroadcastOnce = true
  let mutation!: Promise<void>
  act(() => { mutation = action === 'single' ? result.current.markRead('notice') : result.current.markAllRead() })
  await waitFor(() => expect(state.release).toBeTypeOf('function'))
  try {
    expect(postMessage).toHaveBeenCalledWith('changed')
  } finally {
    await act(async () => { state.release!(); await mutation })
  }
})
