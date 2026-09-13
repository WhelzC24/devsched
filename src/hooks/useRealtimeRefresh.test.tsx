// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({ status: vi.fn<(status: string) => void>() as (status: string) => void, change: () => {}, remove: vi.fn(async () => {}) }))
vi.mock('../lib/supabase', () => ({ supabase: {
  channel: () => {
    const channel = {
      on: (_type: string, _filter: unknown, callback: () => void) => { mock.change = callback; return channel },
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
