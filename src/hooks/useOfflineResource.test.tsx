// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { PendingMutation } from '../lib/offline/offlineStore'

import { useOfflineResource } from './useOfflineResource'

it('does not restore a signed-out account cache after its pending read resolves', async () => {
  let resolveLoad: ((value: string[]) => void) | undefined
  const load = vi.fn(() => new Promise<string[]>(resolve => { resolveLoad = resolve }))
  const store = {
    loadResource: vi.fn(async () => undefined),
    saveResource: vi.fn(),
  }

  const initialProps: { accountId?: string } = { accountId: 'student-a' }
  const { rerender } = renderHook(
    ({ accountId }: { accountId?: string }) => useOfflineResource({
      accountId,
      resourceKey: 'tasks:all:student',
      load,
      store,
    }),
    { initialProps },
  )

  await waitFor(() => expect(load).toHaveBeenCalledOnce())
  rerender({ accountId: undefined })

  await act(async () => { resolveLoad?.(['fresh task']) })

  expect(store.saveResource).not.toHaveBeenCalled()
})

it('shows a cached snapshot while a refreshed request fails', async () => {
  const store = {
    loadResource: vi.fn(async () => ({ value: ['cached task'] })),
    saveResource: vi.fn(),
  }

  const { result } = renderHook(() => useOfflineResource({
    accountId: 'student-a',
    resourceKey: 'tasks:all:student',
    load: async () => { throw new Error('Network unavailable') },
    store,
  }))

  await waitFor(() => expect(result.current.data).toEqual(['cached task']))
  expect(result.current.error?.message).toBe('Network unavailable')
  expect(store.saveResource).not.toHaveBeenCalled()
})

it('replaces a cached snapshot with a fresh response and persists it for the account', async () => {
  const store = {
    loadResource: vi.fn(async () => ({ value: ['stale task'] })),
    saveResource: vi.fn(),
  }

  const { result } = renderHook(() => useOfflineResource({
    accountId: 'student-a',
    resourceKey: 'tasks:all:student',
    load: async () => ['fresh task'],
    store,
  }))

  await waitFor(() => expect(result.current.data).toEqual(['fresh task']))
  expect(store.saveResource).toHaveBeenCalledWith('student-a', 'tasks:all:student', ['fresh task'])
})

it('saves a refreshed snapshot with mutations inside the atomic cache write', async () => {
  let atomicWrites = 0
  const pending: PendingMutation = {
    id: 'edit-1', accountId: 'student-a', kind: 'personal-task', operation: 'update',
    resourceId: 'task-1', payload: {}, createdAt: 1, updatedAt: 1,
    queueOrder: 1, retryCount: 0, state: 'pending',
  }
  const store = {
    loadResource: vi.fn(async () => ({ value: ['older task'] })),
    saveResource: vi.fn(),
    saveResourceWithMutations: async <T,>(_accountId: string, _key: string, fresh: T, apply: (fresh: T, mutations: PendingMutation[], cached?: T) => T) => {
      atomicWrites++
      return { value: apply(fresh, [pending], ['saved local edit'] as T) }
    },
  }
  const { result } = renderHook(() => useOfflineResource({
    accountId: 'student-a', resourceKey: 'tasks:all:student',
    load: async () => ['older server task'], store,
    mergeFresh: (fresh, mutations, cached) => mutations.length ? cached ?? fresh : fresh,
  }))

  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.data).toEqual(['saved local edit'])
  expect(atomicWrites).toBe(1)
  expect(store.saveResource).not.toHaveBeenCalled()
})

it('keeps a fresh response visible when its cache write fails', async () => {
  const store = {
    loadResource: vi.fn(async () => ({ value: ['stale task'] })),
    saveResource: vi.fn(async () => { throw new Error('Storage quota exceeded') }),
  }

  const { result } = renderHook(() => useOfflineResource({
    accountId: 'student-a',
    resourceKey: 'tasks:all:student',
    load: async () => ['fresh task'],
    store,
  }))

  await waitFor(() => expect(result.current.data).toEqual(['fresh task']))
  expect(result.current.error).toBeNull()
})

it('uses the cached snapshot without fetching while synchronization is pending', async () => {
  const load = vi.fn(async () => ['fresh task'])
  const { result } = renderHook(() => useOfflineResource({
    accountId: 'student-a',
    resourceKey: 'tasks:all:student',
    load,
    canLoadFresh: () => false,
    store: {
      loadResource: vi.fn(async () => ({ value: ['saved locally'] })),
      saveResource: vi.fn(),
    },
  }))

  await waitFor(() => expect(result.current.data).toEqual(['saved locally']))
  expect(load).not.toHaveBeenCalled()
})
