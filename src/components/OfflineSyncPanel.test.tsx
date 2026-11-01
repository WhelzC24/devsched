// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  discardMutation: vi.fn(),
  refreshMutation: vi.fn(),
  retryMutation: vi.fn(),
  keepMutationAsDraft: vi.fn(),
  isOnline: true,
  staleFirstChange: false,
  projectFirstChange: false,
  needsAttention: 2,
}))

vi.mock('../hooks/useOfflineSync', () => ({
  useOfflineSync: () => ({
    pending: 0,
    needsAttention: mock.needsAttention,
    needsAttentionMutations: [
      {
        id: 'first-change',
        kind: mock.projectFirstChange ? 'project-task' : undefined,
        operation: 'update',
        lastError: mock.staleFirstChange ? 'Task changed or was deleted before this update could sync.' : undefined,
      },
      { id: 'second-change', operation: 'delete' },
    ],
    syncing: false,
    sync: vi.fn(),
    discardMutation: mock.discardMutation,
    refreshMutation: mock.refreshMutation,
    retryMutation: mock.retryMutation,
    keepMutationAsDraft: mock.keepMutationAsDraft,
    isOnline: mock.isOnline,
  }),
}))

vi.mock('../lib/supabase', () => ({ supabase: {} }))

import OfflineSyncPanel from './OfflineSyncPanel'

afterEach(() => {
  vi.clearAllMocks()
  mock.staleFirstChange = false
  mock.projectFirstChange = false
  mock.needsAttention = 2
  vi.unstubAllGlobals()
})

it('offers storage protection only after work is saved and never prompts automatically', async () => {
  const storage = { persisted: vi.fn().mockResolvedValue(false), persist: vi.fn().mockResolvedValue(true) }
  vi.stubGlobal('navigator', { storage })
  mock.needsAttention = 0
  const view = render(<OfflineSyncPanel />)
  expect(screen.queryByText(/storage protection/i)).toBeNull()
  expect(storage.persisted).not.toHaveBeenCalled()
  mock.needsAttention = 2
  view.rerender(<OfflineSyncPanel />)
  expect(await screen.findByRole('button', { name: 'Protect saved changes' })).toBeTruthy()
  expect(storage.persist).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Protect saved changes' }))
  expect(await screen.findByText(/Storage protection enabled/)).toBeTruthy()
})

it('offers recovery actions for each rejected personal-task change', () => {
  mock.isOnline = true
  render(<OfflineSyncPanel />)

  fireEvent.click(screen.getByRole('button', { name: 'Retry saved update change' }))
  fireEvent.click(screen.getByRole('button', { name: 'Refresh the latest task after saved delete change' }))
  fireEvent.click(screen.getByRole('button', { name: 'Keep saved update change as a new local draft' }))
  fireEvent.click(screen.getByRole('button', { name: 'Discard saved delete change' }))

  expect(mock.retryMutation).toHaveBeenCalledWith('first-change')
  expect(mock.refreshMutation).toHaveBeenCalledWith('second-change')
  expect(mock.keepMutationAsDraft).toHaveBeenCalledWith('first-change')
  expect(mock.discardMutation).toHaveBeenCalledWith('second-change')
  expect(mock.discardMutation).not.toHaveBeenCalledWith('first-change')
})

it('keeps local conflict resolutions available while offline', () => {
  mock.isOnline = false
  render(<OfflineSyncPanel />)

  expect((screen.getByRole('button', { name: 'Retry saved update change' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: 'Refresh the latest task after saved delete change' }) as HTMLButtonElement).disabled).toBe(true)

  fireEvent.click(screen.getByRole('button', { name: 'Keep saved update change as a new local draft' }))
  fireEvent.click(screen.getByRole('button', { name: 'Discard saved delete change' }))

  expect(mock.keepMutationAsDraft).toHaveBeenCalledWith('first-change')
  expect(mock.discardMutation).toHaveBeenCalledWith('second-change')
  expect(mock.refreshMutation).not.toHaveBeenCalled()
})

it('offers non-destructive resolution choices instead of retrying a stale task change', () => {
  mock.isOnline = true
  mock.staleFirstChange = true
  render(<OfflineSyncPanel />)

  expect(screen.queryByRole('button', { name: 'Retry saved update change' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Refresh the latest task after saved update change' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Keep saved update change as a new local draft' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Discard saved update change' })).toBeTruthy()
})

it('offers project conflicts refresh, retry, and discard without treating them as personal drafts', () => {
  mock.projectFirstChange = true
  mock.isOnline = true
  render(<OfflineSyncPanel />)

  expect(screen.getByRole('button', { name: 'Retry saved update change' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Refresh the latest task after saved update change' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Keep saved update change as a new local draft' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Discard saved update change' }))
  expect(mock.discardMutation).toHaveBeenCalledWith('first-change')
})
