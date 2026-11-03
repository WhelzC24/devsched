// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ get: vi.fn(), remove: vi.fn(), subscribe: vi.fn() }))
vi.mock('./accountAdmission', () => ({ getAccountAdmission: mock.get }))
vi.mock('../../lib/supabase', () => ({ supabase: {
  channel: () => ({ on: () => ({ subscribe: mock.subscribe }) }), removeChannel: mock.remove,
} }))
import { useInstructorRequest } from './useInstructorRequest'

beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key), setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) })
})
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals() })
it('does not cache active portal access for an invited account that still needs a password', async () => {
  mock.get.mockResolvedValue({ state: 'active', request: null, requiresPassword: true })
  const { result } = renderHook(() => useInstructorRequest('invited'))
  await waitFor(() => expect(result.current.admissionLoading).toBe(false))
  expect(localStorage.getItem('devsched.admission.v1.invited')).toBeUndefined()
})
it('fails closed on unavailable admission instead of activating an account', async () => {
  mock.get.mockRejectedValue(new Error('Unavailable'))
  const { result } = renderHook(() => useInstructorRequest('applicant'))
  await waitFor(() => expect(result.current.admissionLoading).toBe(false))
  expect(result.current.admission).toBeNull()
  expect(result.current.admissionError).toBeTruthy()
})
it('discards the previous account response after switching accounts', async () => {
  let release!: (value: unknown) => void
  mock.get.mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
    .mockResolvedValue({ state: 'instructor_pending', request: null })
  const { result, rerender } = renderHook(({ id }) => useInstructorRequest(id), { initialProps: { id: 'a' } })
  await waitFor(() => expect(mock.get).toHaveBeenCalledOnce())
  rerender({ id: 'b' })
  await waitFor(() => expect(result.current.admission?.state).toBe('instructor_pending'))
  await act(async () => release({ state: 'active', request: null }))
  expect(result.current.admission?.state).toBe('instructor_pending')
})
it('refreshes status on explicit retry without recording another login', async () => {
  mock.get.mockResolvedValueOnce({ state: 'instructor_pending', request: null })
    .mockResolvedValue({ state: 'active', request: null })
  const { result } = renderHook(() => useInstructorRequest('a'))
  await waitFor(() => expect(result.current.admission?.state).toBe('instructor_pending'))
  await act(async () => result.current.refreshAdmission())
  expect(result.current.admission?.state).toBe('active')
})
it('allows a previously confirmed active account to read its last-known status offline', async () => {
  mock.get.mockResolvedValue({ state: 'active', request: null })
  const { result } = renderHook(() => useInstructorRequest('a'))
  await waitFor(() => expect(result.current.admission?.state).toBe('active'))
  vi.stubGlobal('navigator', { onLine: false })
  await act(async () => result.current.refreshAdmission())
  expect(result.current.admission?.state).toBe('active')
  expect(result.current.admissionOffline).toBe(true)
})
it('never upgrades a pending account from an offline cache', async () => {
  mock.get.mockResolvedValue({ state: 'instructor_pending', request: null })
  const { result } = renderHook(() => useInstructorRequest('a'))
  await waitFor(() => expect(result.current.admission?.state).toBe('instructor_pending'))
  vi.stubGlobal('navigator', { onLine: false })
  await act(async () => result.current.refreshAdmission())
  expect(result.current.admission).toBeNull()
  expect(result.current.admissionError).toBeTruthy()
})
