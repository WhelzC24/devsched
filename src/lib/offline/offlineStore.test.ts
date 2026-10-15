import 'fake-indexeddb/auto'

import { afterEach, describe, expect, it } from 'vitest'
import { deleteDB } from 'idb'

import {
  createOfflineStore,
  type PendingMutationInput,
} from './offlineStore'

const databaseNames: string[] = []

function createStore() {
  const databaseName = `devsched-offline-test-${crypto.randomUUID()}`
  databaseNames.push(databaseName)
  return createOfflineStore({ databaseName })
}

function mutation(overrides: Partial<PendingMutationInput> = {}): PendingMutationInput {
  return {
    id: crypto.randomUUID(),
    accountId: 'student-a',
    kind: 'personal-task',
    operation: 'update',
    resourceId: 'task-1',
    payload: { title: 'Draft task' },
    ...overrides,
  }
}

afterEach(async () => {
  await Promise.all(databaseNames.splice(0).map(databaseName => deleteDB(databaseName)))
})

describe('OfflineStore', () => {
  it('keeps cached resources partitioned by account', async () => {
    const store = createStore()

    await store.saveResource('student-a', 'tasks', [{ id: 'task-a' }])
    await store.saveResource('student-b', 'tasks', [{ id: 'task-b' }])

    await expect(store.loadResource('student-a', 'tasks')).resolves.toMatchObject({
      value: [{ id: 'task-a' }],
    })
    await expect(store.loadResource('student-b', 'tasks')).resolves.toMatchObject({
      value: [{ id: 'task-b' }],
    })
    await expect(store.loadResource('student-c', 'tasks')).resolves.toBeUndefined()
  })

  it('removes only the requested cached resource', async () => {
    const store = createStore()
    await store.saveResource('student-a', 'project-workspace:one', { id: 'one' })
    await store.saveResource('student-a', 'project-workspace:two', { id: 'two' })

    await store.removeResource('student-a', 'project-workspace:one')

    await expect(store.loadResource('student-a', 'project-workspace:one')).resolves.toBeUndefined()
    await expect(store.loadResource('student-a', 'project-workspace:two')).resolves.toMatchObject({ value: { id: 'two' } })
  })

  it('returns pending mutations in their enqueue order for one account', async () => {
    const store = createStore()

    await store.enqueueMutation('student-a', mutation({ id: 'first' }))
    await store.enqueueMutation('student-a', mutation({ id: 'second' }))
    await store.enqueueMutation('student-b', mutation({ id: 'other', accountId: 'student-b' }))

    await expect(store.listMutations('student-a')).resolves.toMatchObject([
      { id: 'first' },
      { id: 'second' },
    ])
  })

  it('keeps one sync owner across tabs and lets another recover an expired lease', async () => {
    const databaseName = `devsched-offline-test-${crypto.randomUUID()}`
    databaseNames.push(databaseName)
    let time = 1_000
    const firstTab = createOfflineStore({ databaseName, now: () => time })
    const secondTab = createOfflineStore({ databaseName, now: () => time })

    await expect(firstTab.acquireSyncLease('student-a', 'first-tab', 100)).resolves.toBe(true)
    await expect(secondTab.acquireSyncLease('student-a', 'second-tab', 100)).resolves.toBe(false)
    time = 1_101
    await expect(secondTab.acquireSyncLease('student-a', 'second-tab', 100)).resolves.toBe(true)
    await firstTab.releaseSyncLease('student-a', 'first-tab')
    await expect(firstTab.acquireSyncLease('student-a', 'first-tab', 100)).resolves.toBe(false)
    await secondTab.releaseSyncLease('student-a', 'second-tab')
    await expect(firstTab.acquireSyncLease('student-a', 'first-tab', 100)).resolves.toBe(true)
  })

  it('rejects a mutation whose account scope does not match the caller', async () => {
    const store = createStore()

    await expect(
      store.enqueueMutation('student-a', mutation({ accountId: 'student-b' })),
    ).rejects.toThrow('account scope')
  })

  it('persists an optimistic resource snapshot and its mutation together', async () => {
    const databaseName = `devsched-offline-test-${crypto.randomUUID()}`
    databaseNames.push(databaseName)
    const store = createOfflineStore({ databaseName })

    await store.saveResourceAndEnqueueMutation(
      'student-a',
      'tasks',
      [{ id: 'task-1', title: 'Edited while offline' }],
      mutation({ id: 'edit-task-1' }),
    )

    const reloadedStore = createOfflineStore({ databaseName })
    await expect(reloadedStore.loadResource('student-a', 'tasks')).resolves.toMatchObject({
      value: [{ id: 'task-1', title: 'Edited while offline' }],
    })
    await expect(reloadedStore.listMutations('student-a')).resolves.toMatchObject([
      { id: 'edit-task-1' },
    ])
  })

  it('updates an optimistic snapshot and its existing mutation in one transaction', async () => {
    const store = createStore()
    await store.saveResourceAndEnqueueMutation('student-a', 'tasks', [{ id: 'task-1', title: 'Draft' }], mutation({ id: 'edit-task-1' }))

    await store.saveResourceAndUpdateMutation(
      'student-a',
      'tasks',
      [{ id: 'task-1', title: 'Edited offline' }],
      'edit-task-1',
      { payload: { title: 'Edited offline' } },
    )

    await expect(store.loadResource('student-a', 'tasks')).resolves.toMatchObject({
      value: [{ id: 'task-1', title: 'Edited offline' }],
    })
    await expect(store.listMutations('student-a')).resolves.toMatchObject([
      { id: 'edit-task-1', payload: { title: 'Edited offline' } },
    ])
  })

  it('removes a folded mutation while saving the matching optimistic snapshot', async () => {
    const store = createStore()
    await store.saveResourceAndEnqueueMutation('student-a', 'tasks', [{ id: 'task-1', title: 'Draft' }], mutation({ id: 'create-task-1' }))

    await store.saveResourceAndRemoveMutation('student-a', 'tasks', [], 'create-task-1')

    await expect(store.loadResource('student-a', 'tasks')).resolves.toMatchObject({ value: [] })
    await expect(store.listMutations('student-a')).resolves.toEqual([])
  })

  it('atomically replaces a rejected mutation with a local draft and snapshot', async () => {
    const store = createStore()
    await store.saveResourceAndEnqueueMutation(
      'student-a',
      'tasks',
      [{ id: 'rejected-task', title: 'Rejected draft' }],
      mutation({ id: 'rejected-change' }),
    )
    await store.updateMutation('student-a', 'rejected-change', { state: 'needs-attention' })

    const replacement = await store.saveResourceAndReplaceMutation(
      'student-a',
      'tasks',
      [{ id: 'draft-copy', title: 'Rejected draft' }],
      'rejected-change',
      mutation({ id: 'draft-copy-change', operation: 'create', resourceId: 'draft-copy' }),
    )

    expect(replacement).toMatchObject({ id: 'draft-copy-change', state: 'pending' })
    await expect(store.loadResource('student-a', 'tasks')).resolves.toMatchObject({
      value: [{ id: 'draft-copy', title: 'Rejected draft' }],
    })
    await expect(store.listMutations('student-a')).resolves.toMatchObject([
      { id: 'draft-copy-change', operation: 'create', resourceId: 'draft-copy' },
    ])
  })

  it('purges every cached resource and mutation for a signed-out account only', async () => {
    const store = createStore()

    await store.saveResource('student-a', 'tasks', [{ id: 'task-a' }])
    await store.saveResource('student-b', 'tasks', [{ id: 'task-b' }])
    await store.enqueueMutation('student-a', mutation({ id: 'a' }))
    await store.enqueueMutation('student-b', mutation({ id: 'b', accountId: 'student-b' }))

    await store.purgeAccount('student-a')

    await expect(store.loadResource('student-a', 'tasks')).resolves.toBeUndefined()
    await expect(store.listMutations('student-a')).resolves.toEqual([])
    await expect(store.loadResource('student-b', 'tasks')).resolves.toMatchObject({
      value: [{ id: 'task-b' }],
    })
    await expect(store.listMutations('student-b')).resolves.toMatchObject([{ id: 'b' }])
  })

  it('can purge an account before it has written an offline record', async () => {
    const store = createStore()

    await expect(store.purgeAccount('student-a')).resolves.toBeUndefined()
  })
})
