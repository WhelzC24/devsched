// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NOTIFICATION_TYPE_META } from '@/lib/notificationTypeMeta'
import useEmailNotifications from './useEmailNotifications'

const mock = vi.hoisted(() => ({ user: { id: 'a' } as { id: string } | null, online: true, rpc: vi.fn() }))
vi.mock('./useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('./useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('../lib/supabase', () => ({ supabase: { rpc: mock.rpc } }))
const settings = (changes = {}) => ({ enabled: false, prefs: Object.fromEntries(Object.keys(NOTIFICATION_TYPE_META).map(type => [type, true])), email: 'a@example.test', verified: true, suppressed: false, ...changes })
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}
beforeEach(() => { mock.user = { id: 'a' }; mock.online = true; mock.rpc.mockReset(); mock.rpc.mockResolvedValue({ data: settings(), error: null }) })
afterEach(cleanup)

it('loads off by default and all selected types independently of browser push', async () => {
  const { result } = renderHook(useEmailNotifications)
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.settings?.enabled).toBe(false)
  expect(Object.values(result.current.settings!.prefs)).toEqual(Array(13).fill(true))
})

it('saves master and type separately using the atomic RPC and server-confirmed values', async () => {
  const { result } = renderHook(useEmailNotifications)
  await waitFor(() => expect(result.current.settings).not.toBeNull())
  mock.rpc.mockResolvedValueOnce({ data: settings({ enabled: true }), error: null })
  await act(async () => { await result.current.setEnabled(true) })
  expect(result.current.settings?.enabled).toBe(true)
  expect(result.current.settings?.prefs.task_assigned).toBe(true)
  expect(mock.rpc).toHaveBeenLastCalledWith('set_email_notification_preference', { p_enabled: true, p_type: null })
  mock.rpc.mockResolvedValueOnce({ data: settings({ enabled: true, prefs: { ...settings().prefs, task_assigned: false } }), error: null })
  await act(async () => { await result.current.setType('task_assigned', false) })
  expect(result.current.settings?.enabled).toBe(true)
  expect(result.current.settings?.prefs.task_assigned).toBe(false)
  expect(mock.rpc).toHaveBeenLastCalledWith('set_email_notification_preference', { p_enabled: false, p_type: 'task_assigned' })
})

it('preserves confirmed settings on failed save and retries that save', async () => {
  const { result } = renderHook(useEmailNotifications)
  await waitFor(() => expect(result.current.settings).not.toBeNull())
  mock.rpc.mockResolvedValueOnce({ data: null, error: new Error('network') })
  await act(async () => { await result.current.setEnabled(true) })
  expect(result.current.settings?.enabled).toBe(false)
  expect(result.current.error).toBeTruthy()
  expect(result.current.saved).toBe(false)
  mock.rpc.mockResolvedValueOnce({ data: settings({ enabled: true }), error: null })
  await act(async () => { await result.current.retry() })
  expect(result.current.settings?.enabled).toBe(true)
  expect(result.current.saved).toBe(true)
})

it('makes no offline request and loads when connection returns', async () => {
  mock.online = false
  const { result, rerender } = renderHook(useEmailNotifications)
  expect(mock.rpc).not.toHaveBeenCalled()
  await act(async () => { await result.current.setEnabled(true) })
  expect(result.current.saved).toBe(false)
  expect(mock.rpc).not.toHaveBeenCalled()
  mock.online = true; rerender()
  await waitFor(() => expect(result.current.settings).not.toBeNull())
})

it('requires a verified address for opt-in but allows opting out', async () => {
  mock.rpc.mockResolvedValue({ data: settings({ enabled: true, verified: false }), error: null })
  const { result } = renderHook(useEmailNotifications)
  await waitFor(() => expect(result.current.settings).not.toBeNull())
  await act(async () => { await result.current.setEnabled(true) })
  expect(mock.rpc).toHaveBeenCalledTimes(1)
  await act(async () => { await result.current.setEnabled(false) })
  expect(mock.rpc).toHaveBeenCalledTimes(2)
})

it('hides former account settings immediately and ignores its pending save', async () => {
  const { result, rerender } = renderHook(useEmailNotifications)
  await waitFor(() => expect(result.current.settings).not.toBeNull())
  const pendingSave = deferred<{ data: ReturnType<typeof settings>; error: null }>()
  mock.rpc.mockReturnValueOnce(pendingSave.promise)
  let saving!: Promise<void>
  act(() => { saving = result.current.setEnabled(true) })
  mock.user = { id: 'b' }
  const pendingLoad = deferred<{ data: ReturnType<typeof settings>; error: null }>()
  mock.rpc.mockReturnValueOnce(pendingLoad.promise)
  rerender()
  expect(result.current.settings).toBeNull()
  await act(async () => { pendingSave.resolve({ data: settings({ enabled: true }), error: null }); await saving })
  expect(result.current.settings).toBeNull()
  expect(result.current.saved).toBe(false)
  await act(async () => { pendingLoad.resolve({ data: settings({ email: 'b@example.test' }), error: null }) })
  expect(result.current.settings?.email).toBe('b@example.test')
})

it('ignores a former account load even after switching back to that account', async () => {
  const first = deferred<{ data: ReturnType<typeof settings>; error: null }>()
  mock.rpc.mockReturnValueOnce(first.promise)
  const { result, rerender } = renderHook(useEmailNotifications)
  await waitFor(() => expect(mock.rpc).toHaveBeenCalledTimes(1))
  mock.user = { id: 'b' }; rerender()
  await waitFor(() => expect(result.current.settings).not.toBeNull())
  mock.user = { id: 'a' }; rerender()
  await waitFor(() => expect(result.current.loading).toBe(false))
  await act(async () => { first.resolve({ data: settings({ email: 'stale@example.test' }), error: null }) })
  expect(result.current.settings?.email).toBe('a@example.test')
})

it('reports a failed load and allows retry without showing success', async () => {
  mock.rpc.mockRejectedValueOnce(new Error('offline'))
  const { result } = renderHook(useEmailNotifications)
  await waitFor(() => expect(result.current.error).toBeTruthy())
  expect(result.current.settings).toBeNull()
  await act(async () => { await result.current.retry() })
  expect(result.current.settings?.enabled).toBe(false)
  expect(result.current.saved).toBe(false)
})
