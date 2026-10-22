// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  state: {
    pending: 1, needsAttention: 0, needsAttentionMutations: [], syncing: true,
    syncStartedAt: 0 as number | null, isOnline: true,
    sync: vi.fn(), discardMutation: vi.fn(), refreshMutation: vi.fn(),
    retryMutation: vi.fn(), keepMutationAsDraft: vi.fn(),
  },
}))
vi.mock('../hooks/useOfflineSync', () => ({ useOfflineSync: () => mock.state }))
vi.mock('../lib/supabase', () => ({ supabase: {} }))
import OfflineSyncPanel from './OfflineSyncPanel'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(0)
  Object.assign(mock.state, { pending: 1, needsAttention: 0, syncing: true, syncStartedAt: 0, isOnline: true })
  mock.state.sync.mockClear()
})
afterEach(() => { cleanup(); vi.useRealTimers() })

it('explains a ten-second server wait without enabling a concurrent retry', () => {
  render(<OfflineSyncPanel />)
  act(() => { vi.advanceTimersByTime(9999) })
  expect(screen.queryByText(/Still waiting for the server/)).toBeNull()
  act(() => { vi.advanceTimersByTime(1) })
  expect(screen.getByText(/Still waiting for the server.*saved on this device/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Syncing...' }))
  expect(mock.state.sync).not.toHaveBeenCalled()
})

it('resets the warning for a new operation and clears it after completion', () => {
  const { rerender } = render(<OfflineSyncPanel />)
  act(() => { vi.advanceTimersByTime(10000) })
  expect(screen.getByText(/Still waiting for the server/)).toBeTruthy()
  mock.state.syncStartedAt = Date.now()
  rerender(<OfflineSyncPanel />)
  expect(screen.queryByText(/Still waiting for the server/)).toBeNull()
  act(() => { vi.advanceTimersByTime(10000) })
  expect(screen.getByText(/Still waiting for the server/)).toBeTruthy()
  mock.state.pending = 0
  mock.state.syncing = false
  mock.state.syncStartedAt = null
  rerender(<OfflineSyncPanel />)
  expect(screen.queryByRole('complementary')).toBeNull()
})

it('keeps a failed saved change visible and offers retry only after sync ends', () => {
  mock.state.syncing = false
  mock.state.syncStartedAt = null
  render(<OfflineSyncPanel />)
  expect(screen.getByText(/waiting to sync/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Sync now' }))
  expect(mock.state.sync).toHaveBeenCalledOnce()
})
