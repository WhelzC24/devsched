// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ read: false, status: (_status: string) => { void _status } }))
vi.mock('../lib/supabase', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'student' } } } }) },
  from: (table: string) => {
    let broadcast = false
    const query = {
      select: () => query, eq: () => query, order: () => query, limit: () => query,
      is: () => { broadcast = true; return query },
      then: (resolve: (value: unknown) => void) => resolve({ data:
        table === 'notifications' && !broadcast
          ? [{ id: 'notice', user_id: 'student', read: state.read, title: 'Assignment', created_at: '2026-09-14T00:00:00Z' }]
          : [], error: null }),
    }
    return query
  },
  channel: () => {
    const channel = { on: () => channel, subscribe: (callback: (status: string) => void) => { state.status = callback } }
    return channel
  },
  removeChannel: async () => {},
} }))
import useNotifications from './useNotifications'

class TestBroadcastChannel {
  static receivers: TestBroadcastChannel[] = []
  onmessage: (() => void) | null = null
  constructor() { TestBroadcastChannel.receivers.push(this) }
  close() { TestBroadcastChannel.receivers = TestBroadcastChannel.receivers.filter(c => c !== this) }
}
beforeEach(() => {
  state.read = false
  vi.stubGlobal('BroadcastChannel', TestBroadcastChannel)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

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
  expect(result.current.unreadCount).toBe(0)
  state.read = false
  await act(async () => { window.dispatchEvent(new Event('focus')) })
  expect(result.current.unreadCount).toBe(1)
})
