// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ChatMessageRecord } from './chatTypes'

const mock = vi.hoisted(() => ({
  rows: [] as ChatMessageRecord[],
  status: (() => {}) as (status: string) => void,
  system: (() => {}) as (payload: { extension: string; status: string }) => void,
  change: () => {},
  load: vi.fn(),
}))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => true }))
vi.mock('../../lib/profilePii', () => ({ getProfiles: async () => new Map() }))
vi.mock('../../lib/supabase', () => ({ supabase: {
  channel: () => {
    const channel = {
      on: (type: string, _filter: unknown, callback: () => void) => {
        if (type === 'system') mock.system = callback
        else mock.change = callback
        return channel
      },
      subscribe: (callback: (status: string) => void) => { mock.status = callback },
    }
    return channel
  },
  removeChannel: async () => {},
} }))
vi.mock('./chatService', () => ({
  getChatRoom: async () => ({ id: 'room', course_id: 'course', project_id: null, last_sequence: 0 }),
  getChatRoomState: async () => ({ room_id: 'room', last_sequence: mock.rows.length, last_read_sequence: 0, muted: false, unread_count: mock.rows.length, badge_count: mock.rows.length, can_moderate: false, writable: true }),
  loadChatMessages: () => { mock.load(); return Promise.resolve([...mock.rows].reverse()) },
}))
import { useChatRoom } from './useChatRoom'

const message = (sequence: number): ChatMessageRecord => ({ id: `m${sequence}`, room_id: 'room', room_sequence: sequence, author_id: 'student', body: `Message ${sequence}`, reply_to_id: null, revision: 1, created_at: '2026-11-16T00:00:00Z', edited_at: null, deleted_at: null })
afterEach(cleanup)

it('catches startup and reconnect gaps at PostgreSQL readiness without losing the first message or duplicating echoes', async () => {
  mock.rows = []; mock.load.mockClear()
  const { result } = renderHook(() => useChatRoom({ accountId: 'student', scope: { kind: 'course', id: 'course' }, active: true }))
  await waitFor(() => expect(result.current.historyLoaded).toBe(true))
  act(() => { mock.status('SUBSCRIBED') })
  await waitFor(() => expect(mock.load).toHaveBeenCalledTimes(2))
  act(() => result.current.setDraft('Preserve my unsent draft'))

  // The row is committed after the join refresh but before CDC registration.
  mock.rows = [message(1)]
  act(() => { mock.system({ extension: 'postgres_changes', status: 'ok' }) })
  await waitFor(() => expect(result.current.messages.map(row => row.id)).toEqual(['m1']))
  expect(result.current.draft).toBe('Preserve my unsent draft')

  act(() => { mock.status('CHANNEL_ERROR') })
  mock.rows = [message(1), message(2)]
  act(() => { mock.status('SUBSCRIBED') })
  await waitFor(() => expect(result.current.messages.map(row => row.id)).toEqual(['m1', 'm2']))
  mock.rows = [message(1), message(2), message(3)]
  act(() => { mock.system({ extension: 'postgres_changes', status: 'ok' }); mock.change() })
  await waitFor(() => expect(result.current.messages.map(row => row.id)).toEqual(['m1', 'm2', 'm3']))
  act(() => { mock.change() })
  await waitFor(() => expect(mock.load).toHaveBeenCalledTimes(6))
  expect(result.current.messages.filter(row => row.id === 'm1')).toHaveLength(1)
  expect(new Set(result.current.messages.map(row => row.id)).size).toBe(3)
})
