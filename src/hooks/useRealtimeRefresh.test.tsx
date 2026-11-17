// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({ status: vi.fn<(status: string) => void>() as (status: string) => void, change: () => {}, system: (() => {}) as (payload: { extension: string; status: string }) => void, remove: vi.fn(async () => {}) }))
vi.mock('../lib/supabase', () => ({ supabase: {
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
  removeChannel: mock.remove,
} }))
import { useRealtimeRefresh } from './useRealtimeRefresh'

it('refreshes after initial subscription and reconnect, and ignores callbacks after cleanup', () => {
  vi.useFakeTimers()
  const refresh = vi.fn()
  const subscriptions = [{ table: 'tasks' }]
  const { unmount } = renderHook(() => useRealtimeRefresh({ channelName: 'test', subscriptions, onRefresh: refresh }))
  act(() => { mock.status('SUBSCRIBED'); vi.advanceTimersByTime(250) })
  expect(refresh).toHaveBeenCalledTimes(1)
  act(() => { mock.status('CHANNEL_ERROR'); vi.advanceTimersByTime(250) })
  expect(refresh).toHaveBeenCalledTimes(1)
  act(() => { mock.status('SUBSCRIBED'); mock.change(); vi.advanceTimersByTime(250) })
  expect(refresh).toHaveBeenCalledTimes(2)
  unmount()
  act(() => { mock.status('SUBSCRIBED'); mock.change(); vi.advanceTimersByTime(250) })
  expect(refresh).toHaveBeenCalledTimes(2)
  vi.useRealTimers()
})

it('refreshes again when PostgreSQL becomes ready after the websocket joins', () => {
  vi.useFakeTimers()
  const refresh = vi.fn()
  const { unmount } = renderHook(() => useRealtimeRefresh({ channelName: 'startup', subscriptions: [{ table: 'chat_messages' }], onRefresh: refresh }))
  act(() => { mock.status('SUBSCRIBED'); vi.advanceTimersByTime(250) })
  expect(refresh).toHaveBeenCalledTimes(1)
  // A committed message can fall between websocket join and CDC registration.
  act(() => { mock.system({ extension: 'postgres_changes', status: 'ok' }); vi.advanceTimersByTime(250) })
  expect(refresh).toHaveBeenCalledTimes(2)
  act(() => { mock.system({ extension: 'postgres_changes', status: 'error' }); mock.system({ extension: 'unrelated', status: 'ok' }); vi.advanceTimersByTime(250) })
  expect(refresh).toHaveBeenCalledTimes(2)
  // Reconnect readiness and a simultaneous live event coalesce into one read.
  act(() => { mock.system({ extension: 'postgres_changes', status: 'ok' }); mock.change(); vi.advanceTimersByTime(250) })
  expect(refresh).toHaveBeenCalledTimes(3)
  unmount()
  act(() => { mock.system({ extension: 'postgres_changes', status: 'ok' }); vi.advanceTimersByTime(250) })
  expect(refresh).toHaveBeenCalledTimes(3)
  vi.useRealTimers()
})
