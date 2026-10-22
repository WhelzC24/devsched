// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  sync: vi.fn(),
  listMutations: vi.fn(),
  removeMutation: vi.fn(),
  retry: vi.fn(),
  keepAsDraft: vi.fn(),
  discard: vi.fn(),
  refresh: vi.fn(),
  refreshProject: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  isOnline: true,
  userId: 'student-a',
}))

vi.mock('./useAuth', () => ({ default: () => ({ user: { id: mock.userId } }) }))
vi.mock('./useOnlineStatus', () => ({ default: () => mock.isOnline }))
vi.mock('../lib/offline/offlineStore', () => ({
  offlineStore: {
    listMutations: (...args: unknown[]) => mock.listMutations(...args),
    removeMutation: (...args: unknown[]) => mock.removeMutation(...args),
  },
}))
vi.mock('../features/tasks/offlineTaskCommands', () => ({
  syncPendingMutations: (...args: unknown[]) => mock.sync(...args),
  retryRejectedPersonalTaskMutation: (...args: unknown[]) => mock.retry(...args),
  discardRejectedPersonalTaskMutation: (...args: unknown[]) => mock.discard(...args),
  refreshRejectedPersonalTaskMutation: (...args: unknown[]) => mock.refresh(...args),
  keepRejectedPersonalTaskAsDraft: (...args: unknown[]) => mock.keepAsDraft(...args),
}))
vi.mock('../features/projects/offlineProjectCommands', () => ({
  refreshRejectedProjectMutation: (...args: unknown[]) => mock.refreshProject(...args),
  discardRejectedProjectMutation: vi.fn(),
  retryRejectedProjectMutation: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: {
  success: (...args: unknown[]) => mock.toastSuccess(...args),
  error: (...args: unknown[]) => mock.toastError(...args),
} }))

import { useOfflineSync } from './useOfflineSync'

describe('useOfflineSync', () => {
  beforeEach(() => {
    mock.isOnline = true
    mock.userId = 'student-a'
    mock.listMutations.mockReset().mockResolvedValue([])
    mock.sync.mockReset().mockResolvedValue({ completed: 0, pending: 0, needsAttention: 0 })
    mock.removeMutation.mockReset().mockResolvedValue(undefined)
    mock.retry.mockReset().mockResolvedValue(true)
    mock.keepAsDraft.mockReset().mockResolvedValue({ id: 'draft-copy' })
    mock.discard.mockReset().mockResolvedValue(true)
    mock.refresh.mockReset().mockResolvedValue(true)
    mock.refreshProject.mockReset().mockResolvedValue(false)
    mock.toastSuccess.mockReset()
    mock.toastError.mockReset()
  })

  afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })

  it('retries pending work after a competing tab lease is released without another user action', async () => {
    vi.useFakeTimers()
    mock.sync.mockResolvedValueOnce({ completed: 0, pending: 1, needsAttention: 0 })
      .mockResolvedValue({ completed: 1, pending: 0, needsAttention: 0 })
    const { result } = renderHook(() => useOfflineSync())
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(result.current.pending).toBe(1)
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(result.current.pending).toBe(0)
    expect(result.current.syncing).toBe(false)
  })

  it('does not automatically retry a queue blocked by a conflict', async () => {
    vi.useFakeTimers()
    mock.sync.mockResolvedValue({ completed: 0, pending: 1, needsAttention: 1 })
    const { result } = renderHook(() => useOfflineSync())
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(result.current.needsAttention).toBe(1)
    const attempts = mock.sync.mock.calls.length
    await act(async () => { await vi.advanceTimersByTimeAsync(20000) })
    expect(mock.sync).toHaveBeenCalledTimes(attempts)
  })

  it('refreshes and starts sync when a local command is queued while online', async () => {
    renderHook(() => useOfflineSync())
    await waitFor(() => expect(mock.sync).toHaveBeenCalledTimes(1))
    mock.sync.mockClear()
    mock.listMutations.mockClear()

    act(() => window.dispatchEvent(new Event('devsched-offline-mutation-enqueued')))

    await waitFor(() => expect(mock.listMutations).toHaveBeenCalled())
    await waitFor(() => expect(mock.sync).toHaveBeenCalledWith('student-a', expect.objectContaining({ isAccountActive: expect.any(Function) })))
  })

  it('drains a mutation queued while another sync is in flight', async () => {
    let releaseFirstSync: ((result: { completed: number, pending: number, needsAttention: number }) => void) | undefined
    mock.sync.mockImplementationOnce(() => new Promise(resolve => { releaseFirstSync = resolve }))

    renderHook(() => useOfflineSync())
    await waitFor(() => expect(mock.sync).toHaveBeenCalledTimes(1))
    mock.listMutations.mockClear()

    act(() => window.dispatchEvent(new Event('devsched-offline-mutation-enqueued')))
    await waitFor(() => expect(mock.listMutations).toHaveBeenCalled())

    await act(async () => releaseFirstSync?.({ completed: 1, pending: 0, needsAttention: 0 }))

    await waitFor(() => expect(mock.sync).toHaveBeenCalledTimes(2))
  })

  it('emits one refresh event for an empty sync and none on the obsolete completion channel', async () => {
    const updated = vi.fn()
    const completed = vi.fn()
    window.addEventListener('devsched-offline-sync-updated', updated)
    window.addEventListener('devsched-offline-sync-complete', completed)
    try {
      renderHook(() => useOfflineSync())
      await waitFor(() => expect(updated).toHaveBeenCalledTimes(1))
      expect(completed).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('devsched-offline-sync-updated', updated)
      window.removeEventListener('devsched-offline-sync-complete', completed)
    }
  })

  it('coalesces concurrent sync requests into one follow-up sync', async () => {
    let releaseFirstSync: ((result: { completed: number, pending: number, needsAttention: number }) => void) | undefined
    mock.sync.mockImplementationOnce(() => new Promise(resolve => { releaseFirstSync = resolve }))

    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(mock.sync).toHaveBeenCalledTimes(1))

    const firstFollowUp = result.current.sync()
    const secondFollowUp = result.current.sync()
    await act(async () => releaseFirstSync?.({ completed: 1, pending: 0, needsAttention: 0 }))
    await Promise.all([firstFollowUp, secondFollowUp])

    expect(mock.sync).toHaveBeenCalledTimes(2)
  })

  it('waits for the active sync cleanup before starting a requested follow-up', async () => {
    let releaseFirstSync: ((result: { completed: number, pending: number, needsAttention: number }) => void) | undefined
    let releaseResultRead: ((mutations: unknown[]) => void) | undefined
    mock.sync.mockImplementationOnce(() => new Promise(resolve => { releaseFirstSync = resolve }))

    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(mock.sync).toHaveBeenCalledTimes(1))
    mock.listMutations.mockClear()
    mock.listMutations.mockImplementationOnce(() => new Promise(resolve => { releaseResultRead = resolve }))

    void result.current.sync()
    act(() => releaseFirstSync?.({ completed: 1, pending: 0, needsAttention: 0 }))

    await new Promise(resolve => window.setTimeout(resolve, 0))
    act(() => releaseResultRead?.([]))

    await waitFor(() => expect(mock.sync).toHaveBeenCalledTimes(2))
  }, 1000)

  it('discards only the selected rejected offline change', async () => {
    const rejected = [
      { id: 'first-change', state: 'needs-attention' },
      { id: 'second-change', state: 'needs-attention' },
    ]
    mock.listMutations.mockResolvedValue(rejected)
    mock.sync.mockResolvedValue({ completed: 0, pending: 0, needsAttention: 2 })

    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(result.current.needsAttention).toBe(2))

    await act(async () => result.current.discardMutation('second-change'))

    expect(mock.discard).toHaveBeenCalledWith('student-a', 'second-change')
    expect(mock.discard).not.toHaveBeenCalledWith('student-a', 'first-change')
  })

  it('fetches and reconciles the selected rejected task when refreshed', async () => {
    const rejected = [{ id: 'first-change', kind: 'personal-task', state: 'needs-attention' }]
    mock.listMutations.mockResolvedValue(rejected)
    mock.sync.mockResolvedValue({ completed: 0, pending: 0, needsAttention: 1 })
    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(result.current.needsAttention).toBe(1))

    await act(async () => result.current.refreshMutation('first-change'))

    expect(mock.refresh).toHaveBeenCalledWith('student-a', 'first-change')
    expect(mock.discard).not.toHaveBeenCalled()
  })

  it('explains when a missing project record cannot be confirmed during refresh', async () => {
    mock.listMutations.mockResolvedValue([{ id: 'missing-comment', kind: 'project-comment', state: 'needs-attention' }])
    mock.sync.mockResolvedValue({ completed: 0, pending: 0, needsAttention: 1 })
    mock.refresh.mockResolvedValue(false)
    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(result.current.needsAttention).toBe(1))

    await act(async () => result.current.refreshMutation('missing-comment'))

    expect(mock.refreshProject).toHaveBeenCalledWith('student-a', 'missing-comment')
    expect(mock.toastError).toHaveBeenCalledWith('Could not refresh the saved change', expect.objectContaining({
      description: expect.stringContaining('Discard the saved change'),
    }))
  })

  it('requeues a selected rejected personal-task change before retrying sync', async () => {
    const rejected = [{ id: 'first-change', kind: 'personal-task', state: 'needs-attention' }]
    mock.listMutations.mockResolvedValue(rejected)
    mock.sync.mockResolvedValue({ completed: 0, pending: 0, needsAttention: 1 })
    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(result.current.needsAttention).toBe(1))
    mock.sync.mockClear()

    await act(async () => result.current.retryMutation('first-change'))

    expect(mock.retry).toHaveBeenCalledWith('student-a', 'first-change')
    expect(mock.sync).toHaveBeenCalledWith('student-a', expect.objectContaining({ isAccountActive: expect.any(Function) }))
  })

  it('turns a selected rejected change into a separate local draft without immediately syncing it', async () => {
    const rejected = [{ id: 'first-change', kind: 'personal-task', state: 'needs-attention' }]
    mock.listMutations.mockResolvedValue(rejected)
    mock.sync.mockResolvedValue({ completed: 0, pending: 0, needsAttention: 1 })
    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(result.current.needsAttention).toBe(1))
    mock.sync.mockClear()

    await act(async () => result.current.keepMutationAsDraft('first-change'))

    expect(mock.keepAsDraft).toHaveBeenCalledWith('student-a', 'first-change')
    expect(mock.sync).not.toHaveBeenCalled()
  })

  it('keeps local draft and discard resolution available while offline', async () => {
    const rejected = [
      { id: 'first-change', kind: 'personal-task', state: 'needs-attention' },
      { id: 'second-change', kind: 'personal-task', state: 'needs-attention' },
    ]
    mock.isOnline = false
    mock.listMutations.mockResolvedValue(rejected)

    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(result.current.needsAttention).toBe(2))

    await act(async () => result.current.keepMutationAsDraft('first-change'))
    await act(async () => result.current.discardMutation('second-change'))

    expect(mock.keepAsDraft).toHaveBeenCalledWith('student-a', 'first-change')
    expect(mock.discard).toHaveBeenCalledWith('student-a', 'second-change')
    expect(mock.sync).not.toHaveBeenCalled()
  })

  it('does not expose a previous account\'s pending state after the account changes', async () => {
    mock.isOnline = false
    let resolvePriorAccount: ((mutations: Array<{ id: string; state: string }>) => void) | undefined
    mock.listMutations.mockImplementation((accountId: string) => accountId === 'student-a'
      ? new Promise(resolve => { resolvePriorAccount = resolve })
      : Promise.resolve([]))

    const { result, rerender } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(mock.listMutations).toHaveBeenCalledWith('student-a'))

    mock.userId = 'student-b'
    rerender()
    await waitFor(() => expect(mock.listMutations).toHaveBeenCalledWith('student-b'))

    await act(async () => resolvePriorAccount?.([{ id: 'prior-change', state: 'needs-attention' }]))

    expect(result.current.needsAttention).toBe(0)
    expect(result.current.needsAttentionMutations).toEqual([])
  })

  it('reports how many saved changes sync successfully', async () => {
    mock.sync.mockResolvedValue({ completed: 2, pending: 0, needsAttention: 0 })

    renderHook(() => useOfflineSync())

    await waitFor(() => expect(mock.toastSuccess).toHaveBeenCalledWith('2 saved changes synced'))
  })

  it('does not crash when storage is unavailable before a queue has loaded', async () => {
    mock.listMutations.mockRejectedValue(new DOMException('Storage is unavailable', 'QuotaExceededError'))
    const hook = renderHook(() => useOfflineSync())
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    const { result } = hook

    await act(async () => { await result.current.refreshCounts() })
    await act(async () => { await result.current.sync() })
    await waitFor(() => expect(result.current.pending).toBe(0))
    expect(result.current.needsAttention).toBe(0)
  })

  it('retains pending queue counts after a failed synchronization', async () => {
    mock.listMutations.mockResolvedValue([{ id: 'saved-task', state: 'pending' }])
    mock.sync.mockRejectedValue(new Error('Temporary connection failure'))
    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(result.current.syncing).toBe(false))
    await act(async () => { await result.current.sync() })
    expect(result.current.pending).toBe(1)
  })

  it('does not erase a known saved queue when a later storage read fails', async () => {
    mock.isOnline = false
    mock.listMutations.mockResolvedValue([{ id: 'saved-task', state: 'pending' }])
    const { result } = renderHook(() => useOfflineSync())
    await waitFor(() => expect(result.current.pending).toBe(1))
    mock.listMutations.mockRejectedValue(new Error('Temporary storage failure'))
    await act(async () => { await result.current.refreshCounts() })
    expect(result.current.pending).toBe(1)
  })

  it('defers sync feedback until a guided tour finishes', async () => {
    mock.sync.mockResolvedValue({ completed: 2, pending: 0, needsAttention: 0 })

    const { rerender } = renderHook(
      ({ suppressFeedback }) => useOfflineSync({ suppressFeedback }),
      { initialProps: { suppressFeedback: true } },
    )

    await waitFor(() => expect(mock.sync).toHaveBeenCalledWith('student-a', expect.objectContaining({ isAccountActive: expect.any(Function) })))
    expect(mock.toastSuccess).not.toHaveBeenCalled()

    rerender({ suppressFeedback: false })

    await waitFor(() => expect(mock.toastSuccess).toHaveBeenCalledWith('2 saved changes synced'))
  })
})
