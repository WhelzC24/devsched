// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ load: vi.fn(), online: true }))
vi.mock('./studentSigninService', () => ({ loadStudentSignins: mock.load }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => {} }))
import { useStudentSignins } from './useStudentSignins'
const ids = ['student']
beforeEach(() => { vi.clearAllMocks(); mock.online = true; mock.load.mockResolvedValue(new Map([['student', null]])) })
afterEach(cleanup)
it('distinguishes an unknown sign-in from an unavailable read', async () => {
  const { result } = renderHook(() => useStudentSignins('teacher', ids))
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.times.get('student')).toBeNull()
  expect(result.current.unavailable).toBe(false)
  mock.load.mockRejectedValueOnce(new Error('Permission changed'))
  await act(async () => { await result.current.refresh() })
  expect(result.current.times.size).toBe(0)
  expect(result.current.unavailable).toBe(true)
})
it('discards an old teacher response and never shows sign-in timestamps offline', async () => {
  let resolve!: (value: Map<string, string | null>) => void
  mock.load.mockImplementationOnce(() => new Promise<Map<string, string | null>>(done => { resolve = done }))
  const { result, rerender } = renderHook(({ account }) => useStudentSignins(account, ids), { initialProps: { account: 'teacher' } })
  await waitFor(() => expect(mock.load).toHaveBeenCalledOnce())
  rerender({ account: 'other' })
  await waitFor(() => expect(mock.load).toHaveBeenCalledTimes(2))
  await act(async () => { resolve(new Map([['student', '2026-11-03T00:00:00Z']])) })
  expect(result.current.times.get('student')).toBeNull()
  mock.online = false; rerender({ account: 'other' })
  expect(result.current.times.size).toBe(0)
  expect(result.current.unavailable).toBe(true)
})
