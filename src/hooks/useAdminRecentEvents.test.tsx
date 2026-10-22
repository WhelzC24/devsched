// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  online: true,
  cache: new Map<string, unknown>(),
  query: vi.fn(),
  storageUnavailable: false,
}))
vi.mock('../lib/supabase', () => ({ supabase: {
  from: (table: string) => {
    if (table !== 'institutional_events') throw new Error('Wrong event source')
    return { select: (columns: string) => {
      if (columns !== 'id, title, event_date, created_at') throw new Error('Wrong fields')
      return { order: (field: string, options: { ascending: boolean }) => {
        if (field !== 'created_at' || options.ascending) throw new Error('Wrong event order')
        return { limit: (count: number) => {
          if (count !== 20) throw new Error('Wrong recent-event limit')
          return mock.query()
        } }
      } }
    } }
  },
} }))
vi.mock('./useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('../lib/offline/offlineStore', () => ({ offlineStore: {
  loadResource: async (account: string, key: string) => {
    if (mock.storageUnavailable) throw new Error('Storage unavailable')
    const value = mock.cache.get(`${account}:${key}`)
    return value === undefined ? undefined : { value }
  },
  saveResource: async (account: string, key: string, value: unknown) => {
    if (mock.storageUnavailable) throw new Error('Storage unavailable')
    mock.cache.set(`${account}:${key}`, value)
  },
} }))

import { useAdminRecentEvents } from './useAdminRecentEvents'

const events = Array.from({ length: 7 }, (_, i) => ({
  id: `event-${i}`, title: `Campus event ${i}`, event_date: '2026-10-21', created_at: null,
}))

beforeEach(() => {
  mock.online = true
  mock.storageUnavailable = false
  mock.cache.clear()
  mock.query.mockReset().mockResolvedValue({ data: events, error: null })
})
afterEach(cleanup)

it('restores seven saved events after an offline remount', async () => {
  const first = renderHook(() => useAdminRecentEvents('admin-a'))
  await waitFor(() => expect(first.result.current.status).toBe('fresh'))
  first.unmount()
  mock.online = false
  const second = renderHook(() => useAdminRecentEvents('admin-a'))
  await waitFor(() => expect(second.result.current.status).toBe('saved'))
  expect(second.result.current.events).toEqual(events)
})

it('reports unavailable rather than empty when offline without a cache', async () => {
  mock.online = false
  const { result } = renderHook(() => useAdminRecentEvents('admin-a'))
  await waitFor(() => expect(result.current.status).toBe('unavailable'))
  expect(result.current.events).toBeUndefined()
})

it('distinguishes a pending read, fresh empty data and saved empty data', async () => {
  let finish: (value: { data: typeof events, error: null }) => void = () => {}
  mock.query.mockImplementation(() => new Promise(resolve => { finish = resolve }))
  const first = renderHook(() => useAdminRecentEvents('admin-a'))
  expect(first.result.current.status).toBe('loading')
  await waitFor(() => expect(mock.query).toHaveBeenCalled())
  await act(async () => { finish({ data: [], error: null }) })
  expect(first.result.current.status).toBe('fresh')
  expect(first.result.current.events).toEqual([])
  first.unmount()
  mock.online = false
  const second = renderHook(() => useAdminRecentEvents('admin-a'))
  await waitFor(() => expect(second.result.current.status).toBe('saved'))
  expect(second.result.current.events).toEqual([])
})

it('retains saved data on a returned query error and can retry', async () => {
  const { result } = renderHook(() => useAdminRecentEvents('admin-a'))
  await waitFor(() => expect(result.current.status).toBe('fresh'))
  mock.query.mockResolvedValueOnce({ data: null, error: { message: 'Service unavailable' } })
  await act(async () => { await result.current.refresh() })
  expect(result.current.status).toBe('saved')
  expect(result.current.events).toEqual(events)
  expect(result.current.error?.message).toBe('Service unavailable')
  mock.query.mockResolvedValue({ data: [], error: null })
  await act(async () => { await result.current.refresh() })
  expect(result.current.status).toBe('fresh')
  expect(result.current.events).toEqual([])
})

it('does not expose the previous account events after an offline account switch', async () => {
  const { result, rerender } = renderHook(({ account }) => useAdminRecentEvents(account), {
    initialProps: { account: 'admin-a' },
  })
  await waitFor(() => expect(result.current.status).toBe('fresh'))
  mock.online = false
  rerender({ account: 'admin-b' })
  expect(result.current.events).toBeUndefined()
  await waitFor(() => expect(result.current.status).toBe('unavailable'))
})

it('refreshes the saved list when connectivity returns', async () => {
  const { result, rerender } = renderHook(() => useAdminRecentEvents('admin-a'))
  await waitFor(() => expect(result.current.status).toBe('fresh'))
  mock.online = false
  rerender()
  await waitFor(() => expect(result.current.status).toBe('saved'))
  mock.query.mockResolvedValue({ data: [], error: null })
  mock.online = true
  rerender()
  await waitFor(() => expect(result.current.status).toBe('fresh'))
  expect(result.current.events).toEqual([])
})

it('retains live rows across storage failure, failed refresh and offline transition without leaking accounts', async () => {
  mock.storageUnavailable = true
  const { result, rerender } = renderHook(({ account }) => useAdminRecentEvents(account), {
    initialProps: { account: 'admin-a' },
  })
  await waitFor(() => expect(result.current.status).toBe('fresh'))
  expect(result.current.events).toEqual(events)
  mock.query.mockResolvedValue({ data: null, error: { message: 'Network unavailable' } })
  await act(async () => { await result.current.refresh() })
  expect(result.current.status).toBe('saved')
  expect(result.current.events).toEqual(events)
  mock.online = false
  rerender({ account: 'admin-a' })
  await waitFor(() => expect(result.current.status).toBe('saved'))
  expect(result.current.events).toEqual(events)
  rerender({ account: 'admin-b' })
  expect(result.current.events).toBeUndefined()
  await waitFor(() => expect(result.current.status).toBe('unavailable'))
})
