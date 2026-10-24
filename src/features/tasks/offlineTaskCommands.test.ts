import 'fake-indexeddb/auto'

import { afterEach, describe, expect, it, vi } from 'vitest'
import { deleteDB } from 'idb'
import { createOfflineStore } from '../../lib/offline/offlineStore'
import type { Task } from '../../hooks/useTasks'
import {
  discardRejectedPersonalTaskMutation,
  isTransientError,
  refreshRejectedPersonalTaskMutation,
  keepRejectedPersonalTaskAsDraft,
  personalTaskSyncClient,
  publishPersonalTaskDraft,
  queuePersonalTaskCreate,
  queuePersonalTaskDelete,
  queuePersonalTaskUpdate,
  retryRejectedPersonalTaskMutation,
  syncPendingMutations,
} from './offlineTaskCommands'

const { supabaseFrom } = vi.hoisted(() => ({ supabaseFrom: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: supabaseFrom } }))

const databaseNames: string[] = []

function store() {
  const databaseName = `offline-personal-task-${crypto.randomUUID()}`
  databaseNames.push(databaseName)
  return createOfflineStore({ databaseName })
}

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1', title: 'Read', description: null, status: 'todo', priority: 'medium', due_date: null,
    assigned_to: null, created_by: 'student-a', course: null, section_id: null, project_id: null,
    created_at: '2026-10-01T00:00:00.000Z', updated_at: '2026-10-01T00:00:00.000Z', ...overrides,
  }
}

afterEach(async () => {
  await Promise.all(databaseNames.splice(0).map(databaseName => deleteDB(databaseName)))
  supabaseFrom.mockReset()
})

describe('offline personal task commands', () => {
  it('retries server outages without treating authorization failures as transient', () => {
    expect(isTransientError({ status: 503, code: 'PGRST000', message: 'Database unavailable' })).toBe(true)
    expect(isTransientError({ status: 502, message: 'Bad Gateway' })).toBe(true)
    expect(isTransientError({ code: 'XX000', message: 'Internal error' })).toBe(true)
    expect(isTransientError({ code: 'PGRST003', message: 'Pool acquisition timed out' })).toBe(true)
    expect(isTransientError({ status: 403, code: '42501', message: 'Permission denied' })).toBe(false)
  })

  it('creates a local task and durable pending mutation while offline', async () => {
    const offlineStore = store()

    const result = await queuePersonalTaskCreate({
      accountId: 'student-a', title: 'Draft offline', store: offlineStore,
    })

    expect(result.task).toMatchObject({ title: 'Draft offline', created_by: 'student-a', project_id: null, section_id: null })
    expect(result.task.id).not.toBe('')
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { kind: 'personal-task', operation: 'create', resourceId: result.task.id, state: 'pending' },
    ])
  })

  it('leaves client timestamps out of a synced create payload', async () => {
    const offlineStore = store()
    const queued = await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Timestamp source', store: offlineStore })
    const insert = vi.fn<(record: Record<string, unknown>) => { select: () => { single: () => Promise<{ data: Task; error: null }> } }>(() => ({
      select: () => ({ single: async () => ({ data: task({ id: queued.task.id, created_at: 'server-created', updated_at: 'server-updated' }), error: null }) }),
    }))
    const upsert = vi.fn(() => ({
      select: () => ({ single: async () => ({ data: task({ id: queued.task.id }), error: null }) }),
    }))
    supabaseFrom.mockReturnValue({ insert, upsert })

    await expect(syncPendingMutations('student-a', { store: offlineStore })).resolves.toEqual({ completed: 1, pending: 0, needsAttention: 0 })

    const record = insert.mock.calls[0]?.[0]
    expect(record).toBeDefined()
    expect(record).toMatchObject({ id: queued.task.id, title: 'Timestamp source' })
    expect(record).not.toHaveProperty('created_at')
    expect(record).not.toHaveProperty('updated_at')
  })

  it('does not recreate a signed-out account queue when a paused edit resumes after purge', async () => {
    const offlineStore = store()
    let releaseLookup!: () => void
    const lookup = new Promise<void>(resolve => { releaseLookup = resolve })
    const delayedStore = {
      ...offlineStore,
      listMutations: async (...args: Parameters<typeof offlineStore.listMutations>) => {
        await lookup
        return offlineStore.listMutations(...args)
      },
    }
    const edit = queuePersonalTaskUpdate({
      accountId: 'student-a', task: task(), updates: { title: 'After sign-out' },
      store: delayedStore,
      persistence: { resourceKey: 'tasks:all:student', snapshot: { tasks: [task()], submissions: {} } },
    })

    await offlineStore.purgeAccount('student-a')
    offlineStore.allowAccountWrites('student-a')
    releaseLookup()

    await expect(edit).rejects.toThrow('signed-out account')
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource('student-a', 'tasks:all:student')).resolves.toBeUndefined()
  })

  it('keeps an unconfirmed personal delete for conflict resolution', async () => {
    const offlineStore = store()
    const original = task()
    await queuePersonalTaskDelete({ accountId: 'student-a', task: original, store: offlineStore })
    const builder = {
      delete: () => builder,
      select: () => builder,
      eq: () => builder,
      maybeSingle: async () => ({ data: null, error: null }),
    }
    supabaseFrom.mockReturnValue(builder)

    await expect(syncPendingMutations('student-a', { store: offlineStore })).resolves.toEqual({ completed: 0, pending: 0, needsAttention: 1 })
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ operation: 'delete', state: 'needs-attention' }])
  })

  it('preserves newer remote fields after a create response is lost', async () => {
    const pendingTask = task({ id: 'client-generated-id', title: 'Offline title' })
    const remotelyEditedTask = task({
      id: pendingTask.id,
      title: 'Edited from another session',
      status: 'completed',
      updated_at: '2026-10-01T01:00:00.000Z',
    })
    const lostResponse = {
      select: () => ({ single: async () => ({ data: null, error: new TypeError('Failed to fetch') }) }),
    }
    const insert = vi.fn(() => lostResponse)
    const upsert = vi.fn(() => lostResponse)
    supabaseFrom
      .mockReturnValueOnce({ insert, upsert })
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: remotelyEditedTask, error: null }) }),
        }),
      })

    await expect(personalTaskSyncClient.insertTask(pendingTask)).resolves.toEqual({
      data: remotelyEditedTask,
      error: null,
    })
  })

  it('coalesces sequential updates and folds a later delete into one conflict-safe command', async () => {
    const offlineStore = store()
    const original = task()

    await queuePersonalTaskUpdate({ accountId: 'student-a', task: original, updates: { title: 'Edited' }, store: offlineStore })
    await queuePersonalTaskUpdate({ accountId: 'student-a', task: { ...original, title: 'Edited' }, updates: { priority: 'high' }, store: offlineStore })
    await queuePersonalTaskDelete({ accountId: 'student-a', task: original, store: offlineStore })

    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { operation: 'delete', baseUpdatedAt: original.updated_at, payload: {} },
    ])
  })

  it('rebases a later command after the first server write advances the task revision', async () => {
    const offlineStore = store()
    const original = task()
    await offlineStore.enqueueMutation('student-a', {
      id: 'first-update', accountId: 'student-a', kind: 'personal-task', operation: 'update', resourceId: original.id,
      payload: { updates: { title: 'First edit' } }, baseUpdatedAt: original.updated_at,
    })
    await offlineStore.enqueueMutation('student-a', {
      id: 'second-update', accountId: 'student-a', kind: 'personal-task', operation: 'update', resourceId: original.id,
      payload: { updates: { priority: 'high' } }, baseUpdatedAt: original.updated_at,
    })
    const revisions: Array<string | null | undefined> = []
    const client = {
      insertTask: vi.fn(),
      updateTask: vi.fn(async (_id: string, _updates: unknown, baseUpdatedAt: string | null | undefined) => {
        revisions.push(baseUpdatedAt)
        return { data: task({ updated_at: revisions.length === 1 ? '2026-10-01T00:01:00.000Z' : '2026-10-01T00:02:00.000Z' }), error: null }
      }),
      deleteTask: vi.fn(),
    }

    await expect(syncPendingMutations('student-a', { store: offlineStore, client })).resolves.toEqual({ completed: 2, pending: 0, needsAttention: 0 })
    expect(revisions).toEqual([original.updated_at, '2026-10-01T00:01:00.000Z'])
  })

  it('replays each accepted command once in FIFO order and removes it', async () => {
    const offlineStore = store()
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'First', store: offlineStore })
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Second', store: offlineStore })
    const inserted: string[] = []
    const client = {
      insertTask: vi.fn(async (row: Task) => { inserted.push(row.title); return { data: row, error: null } }),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    await expect(syncPendingMutations('student-a', { store: offlineStore, client })).resolves.toEqual({ completed: 2, pending: 0, needsAttention: 0 })
    expect(inserted).toEqual(['First', 'Second'])
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
  })

  it('stops before replaying another command when its account is no longer active', async () => {
    const offlineStore = store()
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'First', store: offlineStore })
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Second', store: offlineStore })
    let active = true
    const client = {
      insertTask: vi.fn(async (row: Task) => {
        active = false
        return { data: row, error: null }
      }),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    await syncPendingMutations('student-a', {
      store: offlineStore,
      client,
      isAccountActive: () => active,
    })

    expect(client.insertTask).toHaveBeenCalledTimes(1)
  })

  it('keeps transient failures pending for a later retry', async () => {
    const offlineStore = store()
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Retry later', store: offlineStore })
    const client = {
      insertTask: vi.fn(async () => ({ data: null, error: new TypeError('Failed to fetch') })),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    await expect(syncPendingMutations('student-a', { store: offlineStore, client })).resolves.toEqual({ completed: 0, pending: 1, needsAttention: 0 })
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ state: 'pending', retryCount: 1 }])
  })

  it('recovers a command left syncing by an interrupted tab before replaying it', async () => {
    const offlineStore = store()
    const queued = await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Interrupted', store: offlineStore })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, { state: 'syncing' })
    const client = {
      insertTask: vi.fn(async (row: Task) => ({ data: row, error: null })),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    await expect(syncPendingMutations('student-a', { store: offlineStore, client })).resolves.toEqual({ completed: 1, pending: 0, needsAttention: 0 })
    expect(client.insertTask).toHaveBeenCalledTimes(1)
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
  })

  it('does not replay later commands after a transient failure', async () => {
    const offlineStore = store()
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'First', store: offlineStore })
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Second', store: offlineStore })
    const client = {
      insertTask: vi.fn(async () => ({ data: null, error: new TypeError('Failed to fetch') })),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    await expect(syncPendingMutations('student-a', { store: offlineStore, client })).resolves.toEqual({ completed: 0, pending: 2, needsAttention: 0 })
    expect(client.insertTask).toHaveBeenCalledTimes(1)
  })

  it('does not resume later commands while an earlier rejection needs attention', async () => {
    const offlineStore = store()
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Rejected first', store: offlineStore })
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Later change', store: offlineStore })
    const client = {
      insertTask: vi.fn(async () => ({ data: null, error: { message: 'Permission denied' } })),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    await syncPendingMutations('student-a', { store: offlineStore, client })
    await expect(syncPendingMutations('student-a', { store: offlineStore, client })).resolves.toEqual({ completed: 0, pending: 1, needsAttention: 1 })
    expect(client.insertTask).toHaveBeenCalledTimes(1)
  })

  it('keeps server rejections for user attention instead of replaying them forever', async () => {
    const offlineStore = store()
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Not allowed', store: offlineStore })
    const client = {
      insertTask: vi.fn(async () => ({ data: null, error: { message: 'Permission denied' } })),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    await expect(syncPendingMutations('student-a', { store: offlineStore, client })).resolves.toEqual({ completed: 0, pending: 0, needsAttention: 1 })
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { state: 'needs-attention', lastError: 'Permission denied' },
    ])
    await expect(syncPendingMutations('student-a', { store: offlineStore, client })).resolves.toEqual({ completed: 0, pending: 0, needsAttention: 1 })
  })

  it('marks the cached task that needs user attention after a rejected sync', async () => {
    const offlineStore = store()
    const queued = await queuePersonalTaskCreate({
      accountId: 'student-a',
      title: 'Needs attention',
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: (task: Task) => ({ tasks: [task], submissions: {} }),
      },
    })
    const client = {
      insertTask: vi.fn(async () => ({ data: null, error: { message: 'Permission denied' } })),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    await syncPendingMutations('student-a', { store: offlineStore, client })

    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: queued.task.id, offlineMutationState: 'needs-attention' }] },
    })
  })

  it('restores a rejected local update when it is discarded offline', async () => {
    const offlineStore = store()
    const original = task({ title: 'Original title' })
    const queued = await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: original,
      updates: { title: 'Local edit' },
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }),
      },
    })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, {
      state: 'needs-attention',
      lastError: 'Task changed or was deleted before this update could sync.',
    })

    await expect(discardRejectedPersonalTaskMutation('student-a', queued.mutation!.id, { store: offlineStore })).resolves.toBe(true)
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: original.id, title: 'Original title' }] },
    })
  })

  it('does not send a queued command twice while another tab is syncing it', async () => {
    const offlineStore = store()
    await queuePersonalTaskCreate({ accountId: 'student-a', title: 'One command', store: offlineStore })
    let releaseFirst!: () => void
    const firstResponse = new Promise<void>(resolve => { releaseFirst = resolve })
    const client = {
      insertTask: vi.fn(async (row: Task) => {
        await firstResponse
        return { data: row, error: null }
      }),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    const firstSync = syncPendingMutations('student-a', { store: offlineStore, client })
    await vi.waitFor(() => expect(client.insertTask).toHaveBeenCalledTimes(1))
    const secondSync = syncPendingMutations('student-a', { store: offlineStore, client })
    try {
      const outcome = await Promise.race([
        secondSync.then(() => 'skipped'),
        new Promise<string>(resolve => setTimeout(() => resolve('blocked'), 250)),
      ])
      expect(outcome).toBe('skipped')
      expect(client.insertTask).toHaveBeenCalledTimes(1)
    } finally {
      releaseFirst()
      await firstSync
      await secondSync
    }
    expect(client.insertTask).toHaveBeenCalledTimes(1)
  })

  it('replaces a rejected local update with the latest server task when refreshed', async () => {
    const offlineStore = store()
    const original = task({ title: 'Original title' })
    const queued = await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: original,
      updates: { title: 'Local edit' },
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }),
      },
    })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, { state: 'needs-attention' })
    const latest = task({ title: 'Server title', updated_at: '2026-10-01T00:01:00.000Z' })

    await expect(refreshRejectedPersonalTaskMutation('student-a', queued.mutation!.id, {
      store: offlineStore,
      client: { getTask: vi.fn(async () => ({ data: latest, error: null })) },
    })).resolves.toBe(true)

    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: original.id, title: 'Server title', updated_at: latest.updated_at }] },
    })
  })

  it('keeps a rejected personal edit and later changes when the server task is unavailable', async () => {
    const offlineStore = store()
    const original = task({ title: 'Original title' })
    const queued = await queuePersonalTaskUpdate({
      accountId: 'student-a', task: original, updates: { title: 'Local edit' }, store: offlineStore,
      persistence: { resourceKey: 'tasks:all:student', snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }) },
    })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, { state: 'needs-attention' })
    await offlineStore.enqueueMutation('student-a', {
      id: 'later-edit', accountId: 'student-a', kind: 'personal-task', operation: 'update',
      resourceId: original.id, resourceKey: 'tasks:all:student', payload: { updates: { priority: 'high' } },
      baseUpdatedAt: original.updated_at,
    })

    await expect(refreshRejectedPersonalTaskMutation('student-a', queued.mutation!.id, {
      store: offlineStore,
      client: { getTask: vi.fn(async () => ({ data: null, error: null })) },
    })).resolves.toBe(false)

    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { id: queued.mutation!.id, state: 'needs-attention' },
      { id: 'later-edit', state: 'pending' },
    ])
    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: original.id, title: 'Local edit' }] },
    })
  })

  it('restores the server task when a rejected delete is refreshed', async () => {
    const offlineStore = store()
    const original = task({ title: 'Task before delete' })
    const queued = await queuePersonalTaskDelete({
      accountId: 'student-a',
      task: original,
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: { tasks: [], submissions: {} },
      },
    })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, { state: 'needs-attention' })
    const latest = task({ title: 'Remote edit survived delete', updated_at: '2026-10-01T00:01:00.000Z' })

    await expect(refreshRejectedPersonalTaskMutation('student-a', queued.mutation!.id, {
      store: offlineStore,
      client: { getTask: vi.fn(async () => ({ data: latest, error: null })) },
    })).resolves.toBe(true)

    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: original.id, title: 'Remote edit survived delete', updated_at: latest.updated_at }] },
    })
  })

  it('rebases later local edits onto the refreshed server revision', async () => {
    const offlineStore = store()
    const original = task({ title: 'Original title' })
    const queued = await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: original,
      updates: { title: 'First local edit' },
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }),
      },
    })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, {
      state: 'needs-attention',
      lastError: 'Task changed or was deleted before this update could sync.',
    })
    const laterMutation = await offlineStore.enqueueMutation('student-a', {
      id: 'later-priority-edit',
      accountId: 'student-a',
      kind: 'personal-task',
      operation: 'update',
      resourceId: original.id,
      resourceKey: 'tasks:all:student',
      payload: { updates: { priority: 'high' } },
      baseUpdatedAt: original.updated_at,
    })
    const latest = task({ title: 'Remote title', updated_at: '2026-10-01T00:01:00.000Z' })

    await expect(refreshRejectedPersonalTaskMutation('student-a', queued.mutation!.id, {
      store: offlineStore,
      client: { getTask: vi.fn(async () => ({ data: latest, error: null })) },
    })).resolves.toBe(true)

    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { id: laterMutation.id, state: 'pending', baseUpdatedAt: latest.updated_at },
    ])
    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: original.id, title: 'Remote title', priority: 'high', offlineMutationState: 'pending' }] },
    })
  })

  it('keeps later local edits in the snapshot when an earlier rejected edit is discarded', async () => {
    const offlineStore = store()
    const original = task({ title: 'Original title' })
    const queued = await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: original,
      updates: { title: 'First local edit' },
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }),
      },
    })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, { state: 'needs-attention' })
    await offlineStore.enqueueMutation('student-a', {
      id: 'later-priority-edit',
      accountId: 'student-a',
      kind: 'personal-task',
      operation: 'update',
      resourceId: original.id,
      resourceKey: 'tasks:all:student',
      payload: { updates: { priority: 'high' } },
      baseUpdatedAt: original.updated_at,
    })

    await expect(discardRejectedPersonalTaskMutation('student-a', queued.mutation!.id, { store: offlineStore })).resolves.toBe(true)

    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: original.id, title: 'Original title', priority: 'high', offlineMutationState: 'pending' }] },
    })
  })

  it('keeps a stale rejected update in conflict resolution instead of rebasing it for retry', async () => {
    const offlineStore = store()
    const original = task({ title: 'Original title' })
    const queued = await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: original,
      updates: { title: 'Local edit' },
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }),
      },
    })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, {
      state: 'needs-attention',
      lastError: 'Task changed or was deleted before this update could sync.',
    })
    const getTask = vi.fn(async () => ({
      data: task({ title: 'Someone else edited this', updated_at: '2026-10-01T00:01:00.000Z' }),
      error: null,
    }))

    await expect(retryRejectedPersonalTaskMutation('student-a', queued.mutation!.id, {
      store: offlineStore,
      client: { getTask },
    })).resolves.toBe(false)

    expect(getTask).not.toHaveBeenCalled()
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { id: queued.mutation!.id, state: 'needs-attention', baseUpdatedAt: original.updated_at },
    ])
    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: original.id, title: 'Local edit', updated_at: original.updated_at, offlineMutationState: 'pending' }] },
    })
  })

  it('restores a rejected personal-task mutation to the sync queue on retry', async () => {
    const offlineStore = store()
    const queued = await queuePersonalTaskCreate({
      accountId: 'student-a',
      title: 'Retry me',
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }),
      },
    })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, { state: 'needs-attention', lastError: 'Permission denied' })

    await expect(retryRejectedPersonalTaskMutation('student-a', queued.mutation!.id, { store: offlineStore })).resolves.toBe(true)
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { id: queued.mutation!.id, state: 'pending' },
    ])
    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: queued.task.id, offlineMutationState: 'pending' }] },
    })
  })

  it('keeps a rejected personal-task change as a separate local draft', async () => {
    const offlineStore = store()
    const queued = await queuePersonalTaskCreate({
      accountId: 'student-a',
      title: 'Keep this copy',
      taskId: 'rejected-task',
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }),
      },
    })
    await offlineStore.updateMutation('student-a', queued.mutation!.id, { state: 'needs-attention', lastError: 'Permission denied' })

    const draft = await keepRejectedPersonalTaskAsDraft('student-a', queued.mutation!.id, { store: offlineStore })

    expect(draft).toMatchObject({ title: 'Keep this copy', offlineMutationState: 'draft' })
    expect(draft?.id).not.toBe('rejected-task')
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: draft?.id, title: 'Keep this copy', offlineMutationState: 'draft' }] },
    })

    const insertTask = vi.fn(async () => ({ data: task({ id: draft!.id }), error: null }))
    await expect(syncPendingMutations('student-a', { store: offlineStore, client: {
      insertTask, updateTask: vi.fn(), deleteTask: vi.fn(),
    } })).resolves.toEqual({ completed: 0, pending: 0, needsAttention: 0 })
    expect(insertTask).not.toHaveBeenCalled()

    await expect(publishPersonalTaskDraft('student-a', 'tasks:all:student', draft!.id, { store: offlineStore })).resolves.toMatchObject({ offlineMutationState: 'pending' })
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { operation: 'create', resourceId: draft?.id, state: 'pending' },
    ])
  })

  it('does not persist task presentation fields in rollback mutations', async () => {
    const presentationTask = task({ assigneeName: 'Private Assignee', projectSectionId: 'section-private' })
    const updateStore = store()
    const updated = await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: presentationTask,
      updates: { title: 'Edited title' },
      store: updateStore,
    })
    const deleteStore = store()
    const deleted = await queuePersonalTaskDelete({
      accountId: 'student-a',
      task: presentationTask,
      store: deleteStore,
    })

    const updatePayload = (await updateStore.listMutations('student-a')).find(mutation => mutation.id === updated.mutation?.id)?.payload as { previousTask: Record<string, unknown> }
    const deletePayload = (await deleteStore.listMutations('student-a')).find(mutation => mutation.id === deleted.mutation?.id)?.payload as { task: Record<string, unknown> }

    expect(updatePayload.previousTask).not.toHaveProperty('assigneeName')
    expect(updatePayload.previousTask).not.toHaveProperty('projectSectionId')
    expect(deletePayload.task).not.toHaveProperty('assigneeName')
    expect(deletePayload.task).not.toHaveProperty('projectSectionId')
  })

  it('removes updates that depend on a discarded rejected local create', async () => {
    const offlineStore = store()
    const created = await queuePersonalTaskCreate({
      accountId: 'student-a',
      title: 'Temporary task',
      taskId: 'temporary-task',
      store: offlineStore,
      persistence: { resourceKey: 'tasks:all:student', snapshot: (task: Task) => ({ tasks: [task], submissions: {} }) },
    })
    await offlineStore.updateMutation('student-a', created.mutation!.id, { state: 'syncing' })
    await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: created.task,
      updates: { title: 'Later local edit' },
      store: offlineStore,
      persistence: { resourceKey: 'tasks:all:student', snapshot: (task: Task) => ({ tasks: [task], submissions: {} }) },
    })
    await offlineStore.updateMutation('student-a', created.mutation!.id, { state: 'needs-attention', lastError: 'Permission denied' })

    await expect(discardRejectedPersonalTaskMutation('student-a', created.mutation!.id, { store: offlineStore })).resolves.toBe(true)

    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({ value: { tasks: [] } })
  })

  it('folds updates that depend on a rejected local create into its replacement draft', async () => {
    const offlineStore = store()
    const created = await queuePersonalTaskCreate({
      accountId: 'student-a',
      title: 'Temporary task',
      taskId: 'temporary-task',
      store: offlineStore,
      persistence: { resourceKey: 'tasks:all:student', snapshot: (task: Task) => ({ tasks: [task], submissions: {} }) },
    })
    await offlineStore.updateMutation('student-a', created.mutation!.id, { state: 'syncing' })
    await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: created.task,
      updates: { title: 'Later local edit' },
      store: offlineStore,
      persistence: { resourceKey: 'tasks:all:student', snapshot: (task: Task) => ({ tasks: [task], submissions: {} }) },
    })
    await offlineStore.updateMutation('student-a', created.mutation!.id, { state: 'needs-attention', lastError: 'Permission denied' })

    const draft = await keepRejectedPersonalTaskAsDraft('student-a', created.mutation!.id, { store: offlineStore })

    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')).resolves.toMatchObject({
      value: { tasks: [{ id: draft?.id, title: 'Later local edit', offlineMutationState: 'draft' }] },
    })
  })

  it('replaces a synced task cache snapshot with the authoritative server row', async () => {
    const offlineStore = store()
    const queued = await queuePersonalTaskCreate({
      accountId: 'student-a',
      title: 'Local draft',
      taskId: 'task-1',
      store: offlineStore,
      persistence: {
        resourceKey: 'tasks:all:student',
        snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }),
      },
    })
    const authoritative = task({
      id: queued.task.id,
      title: 'Saved by server',
      updated_at: '2026-10-01T00:05:00.000Z',
    })
    const client = {
      insertTask: vi.fn(async () => ({ data: authoritative, error: null })),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    }

    await syncPendingMutations('student-a', { store: offlineStore, client })

    const cached = await offlineStore.loadResource<{ tasks: Task[] }>('student-a', 'tasks:all:student')
    expect(cached?.value.tasks).toEqual([authoritative])
    expect(cached?.value.tasks[0]).not.toHaveProperty('offlineMutationState')
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
  })


  it('preserves a later offline edit when an earlier syncing mutation is reconciled', async () => {
    const offlineStore = store()
    const original = task()
    const persistence = {
      resourceKey: 'tasks:all:student',
      snapshot: (localTask: Task) => ({ tasks: [localTask], submissions: {} }),
    }
    const first = await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: original,
      updates: { title: 'First local edit' },
      store: offlineStore,
      persistence,
    })

    let beginFirstWrite!: () => void
    const firstWriteStarted = new Promise<void>(resolve => { beginFirstWrite = resolve })
    let resolveFirstWrite!: (value: { data: Task; error: null }) => void
    const firstWrite = new Promise<{ data: Task; error: null }>(resolve => { resolveFirstWrite = resolve })
    let updateCalls = 0
    const client = {
      insertTask: vi.fn(),
      updateTask: vi.fn(async () => {
        updateCalls += 1
        if (updateCalls === 1) {
          beginFirstWrite()
          return firstWrite
        }
        return { data: null, error: { message: 'Permission denied' } }
      }),
      deleteTask: vi.fn(),
    }

    const firstSync = syncPendingMutations('student-a', { store: offlineStore, client })
    await firstWriteStarted
    await queuePersonalTaskUpdate({
      accountId: 'student-a',
      task: first.task,
      updates: { title: 'Later local edit' },
      store: offlineStore,
      persistence,
    })
    resolveFirstWrite({ data: task({ title: 'Saved first edit', updated_at: '2026-10-01T00:01:00.000Z' }), error: null })
    await firstSync

    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', persistence.resourceKey)).resolves.toMatchObject({
      value: { tasks: [{ title: 'Later local edit', offlineMutationState: 'pending' }] },
    })

    await syncPendingMutations('student-a', { store: offlineStore, client })

    await expect(offlineStore.loadResource<{ tasks: Task[] }>('student-a', persistence.resourceKey)).resolves.toMatchObject({
      value: { tasks: [{ title: 'Later local edit', offlineMutationState: 'needs-attention' }] },
    })
  })
})

it('keeps queued personal work as a visible draft after role promotion', async () => {
  const offlineStore = store()
  const result = await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Retain my offline work', persistence: { resourceKey: 'tasks:all:student', snapshot: (task: Task) => ({ tasks: [task], submissions: {} }) }, store: offlineStore })
  if (!result.mutation) throw new Error('Expected a durable task mutation')
  await offlineStore.flagAccountRoleChange('student-a', 'instructor')
  offlineStore.allowAccountWrites('student-a')
  const draft = await keepRejectedPersonalTaskAsDraft('student-a', result.mutation.id, { store: offlineStore })
  expect(draft).toMatchObject({ title: 'Retain my offline work', offlineMutationState: 'draft' })
  expect(await offlineStore.loadResource('student-a', 'tasks:all:instructor')).toMatchObject({ value: { tasks: [draft] } })
  expect(await offlineStore.listMutations('student-a')).toEqual([])
})

it.each(['transient failure', 'success'])('ignores an old sync %s after role reconciliation', async outcome => {
  const offlineStore = store()
  await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Review after promotion', store: offlineStore })
  let finish!: (value: { data: Task | null; error: unknown }) => void
  let started!: () => void
  const requestStarted = new Promise<void>(resolve => { started = resolve })
  const response = new Promise<{ data: Task | null; error: unknown }>(resolve => { finish = resolve })
  const syncing = syncPendingMutations('student-a', { store: offlineStore, client: {
    insertTask: async () => { started(); return response }, updateTask: vi.fn(), deleteTask: vi.fn(),
  } })
  await requestStarted
  await offlineStore.flagAccountRoleChange('student-a', 'instructor')
  offlineStore.allowAccountWrites('student-a')
  finish(outcome === 'success' ? { data: task(), error: null } : { data: null, error: { status: 503, message: 'Unavailable' } })
  expect(await syncing).toMatchObject({ completed: 0, needsAttention: 1 })
  expect(await offlineStore.listMutations('student-a')).toMatchObject([{ state: 'needs-attention' }])
})

it.each(['success', 'failure'])('fences a different tabs delayed sync %s through shared IndexedDB', async outcome => {
  const first = store()
  const databaseName = databaseNames[databaseNames.length - 1]
  const second = createOfflineStore({ databaseName })
  await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Cross-tab work', store: first })
  let finish!: (value: { data: Task | null; error: unknown }) => void
  let started!: () => void
  const requestStarted = new Promise<void>(resolve => { started = resolve })
  const response = new Promise<{ data: Task | null; error: unknown }>(resolve => { finish = resolve })
  const syncing = syncPendingMutations('student-a', { store: first, client: {
    insertTask: async () => { started(); return response }, updateTask: vi.fn(), deleteTask: vi.fn(),
  } })
  await requestStarted
  await second.flagAccountRoleChange('student-a', 'instructor')
  second.allowAccountWrites('student-a')
  finish(outcome === 'success' ? { data: task(), error: null } : { data: null, error: { status: 503, message: 'Unavailable' } })
  expect(await syncing).toMatchObject({ needsAttention: 1 })
  expect(await first.listMutations('student-a')).toMatchObject([{ state: 'needs-attention' }])
})
it.each(['keep', 'discard'])('resolves dependent reviewed edits when choosing %s for a local create', async action => {
  const offlineStore = store()
  const created = await queuePersonalTaskCreate({ accountId: 'student-a', title: 'Create then edit', store: offlineStore, persistence: { resourceKey: 'tasks:all:student', snapshot: (task: Task) => ({ tasks: [task], submissions: {} }) } })
  if (!created.mutation) throw new Error('Expected create mutation')
  await offlineStore.updateMutation('student-a', created.mutation.id, { state: 'syncing' })
  await queuePersonalTaskUpdate({ accountId: 'student-a', task: created.task, updates: { title: 'Latest local edit' }, store: offlineStore, persistence: { resourceKey: 'tasks:all:student', snapshot: (task: Task) => ({ tasks: [task], submissions: {} }) } })
  await offlineStore.flagAccountRoleChange('student-a', 'instructor')
  offlineStore.allowAccountWrites('student-a')
  if (action === 'keep') {
    expect(await keepRejectedPersonalTaskAsDraft('student-a', created.mutation.id, { store: offlineStore })).toMatchObject({ title: 'Latest local edit' })
  } else expect(await discardRejectedPersonalTaskMutation('student-a', created.mutation.id, { store: offlineStore })).toBe(true)
  expect(await offlineStore.listMutations('student-a')).toEqual([])
})
