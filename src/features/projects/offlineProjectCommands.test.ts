import 'fake-indexeddb/auto'

import { afterEach, describe, expect, it, vi } from 'vitest'
import { deleteDB } from 'idb'

import { createOfflineStore } from '../../lib/offline/offlineStore'
import { syncPendingMutations } from '../tasks/offlineTaskCommands'
import type { ProjectComment, ProjectTask } from './projectWorkspaceTypes'
import {
  cacheProjectWorkspaceSnapshot,
  markProjectMutationNeedsAttention,
  discardRejectedProjectMutation,
  refreshRejectedProjectMutation,
  retryRejectedProjectMutation,
  queueProjectCommentCreate,
  queueProjectCommentDelete,
  queueProjectCommentUpdate,
  queueProjectTaskCreate,
  queueProjectTaskDelete,
  queueProjectTaskUpdate,
  queueProjectTaskStatus,
  projectMutationSyncClient,
  isStaleProjectMutation,
  syncProjectMutation,
  type ProjectWorkspaceOfflineSnapshot,
} from './offlineProjectCommands'

const { supabaseFrom } = vi.hoisted(() => ({ supabaseFrom: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: supabaseFrom } }))

const databaseNames: string[] = []

function store() {
  const databaseName = `offline-project-command-${crypto.randomUUID()}`
  databaseNames.push(databaseName)
  return createOfflineStore({ databaseName })
}

function task(overrides: Partial<ProjectTask> = {}): ProjectTask {
  return {
    id: 'task-1',
    title: 'Plan prototype',
    description: null,
    status: 'todo',
    priority: 'medium',
    due_date: null,
    assigned_to: 'student-a',
    created_by: 'student-a',
    updated_at: '2026-10-10T00:00:00.000Z',
    profiles: null,
    ...overrides,
  }
}

function taskUpdate(taskToEdit: ProjectTask, title: string) {
  return { title, description: taskToEdit.description, priority: taskToEdit.priority, due_date: taskToEdit.due_date, assigned_to: taskToEdit.assigned_to }
}

function comment(overrides: Partial<ProjectComment> = {}): ProjectComment {
  return {
    id: 'comment-1',
    body: 'Initial project note',
    created_at: '2026-10-10T00:00:00.000Z',
    updated_at: '2026-10-10T00:00:00.000Z',
    author_id: 'student-a',
    profiles: null,
    ...overrides,
  }
}

function snapshot(overrides: Partial<ProjectWorkspaceOfflineSnapshot> = {}): ProjectWorkspaceOfflineSnapshot {
  return { tasks: [task()], comments: [comment()], ...overrides }
}

afterEach(async () => {
  await Promise.all(databaseNames.splice(0).map(databaseName => deleteDB(databaseName)))
  supabaseFrom.mockReset()
})

describe('offline project commands', () => {
  it('keeps an offline edit rejected by submission until an explicit retry after unsubmit', async () => {
    const offlineStore = store()
    const base = snapshot({ tasks: [task({ status: 'completed' })] })
    const queued = await queueProjectTaskUpdate({ accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], updates: { title: 'Offline edit', description: null, priority: 'medium', due_date: null, assigned_to: 'student-a' }, snapshot: base, store: offlineStore })
    const updateTask = vi.fn().mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'Project is submitted. Unsubmit it before changing tasks.' } }).mockResolvedValue({ data: task({ title: 'Offline edit', status: 'completed', updated_at: '2026-10-10T00:05:00.000Z' }), error: null })
    const client = { updateTask, recordActivity: vi.fn(async () => ({ error: null })) }
    await expect(syncPendingMutations('student-a', { store: offlineStore, projectClient: client })).resolves.toEqual({ completed: 0, pending: 0, needsAttention: 1 })
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ id: queued.mutation.id, state: 'needs-attention', payload: queued.mutation.payload, lastError: expect.stringMatching(/Unsubmit/) }])
    await expect(offlineStore.loadResource('student-a', 'project-workspace:project-1')).resolves.toMatchObject({ value: { tasks: [{ title: 'Offline edit', offlineMutationState: 'needs-attention' }] } })
    await expect(syncPendingMutations('student-a', { store: offlineStore, projectClient: client })).resolves.toEqual({ completed: 0, pending: 0, needsAttention: 1 })
    expect(updateTask).toHaveBeenCalledTimes(1)
    expect(await retryRejectedProjectMutation('student-a', queued.mutation.id, { store: offlineStore })).toBe(true)
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ id: queued.mutation.id, state: 'pending', payload: queued.mutation.payload }])
    await expect(syncPendingMutations('student-a', { store: offlineStore, projectClient: client })).resolves.toEqual({ completed: 1, pending: 0, needsAttention: 0 })
    expect(updateTask.mock.calls[1]).toEqual(updateTask.mock.calls[0])
  })
  it('persists an optimistic project task status change with its base revision', async () => {
    const offlineStore = store()
    const base = snapshot()
    const result = await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })

    expect(result.task).toMatchObject({ id: 'task-1', status: 'in_progress', offlineMutationState: 'pending' })
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [{ id: 'task-1', status: 'in_progress', offlineMutationState: 'pending' }] },
    })
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { kind: 'project-task', operation: 'status', resourceId: 'task-1', baseUpdatedAt: base.tasks[0].updated_at },
    ])
  })

  it('attributes an assignee task edit to the signed-in actor', async () => {
    const offlineStore = store()
    const assignedTask = task({ created_by: 'student-leader', assigned_to: 'student-a' })
    const queued = await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: assignedTask,
      updates: taskUpdate(assignedTask, 'Edited by assignee'), snapshot: snapshot({ tasks: [assignedTask] }), store: offlineStore,
    })

    expect(queued.mutation.payload).toMatchObject({ actorId: 'student-a' })
  })

  it('retains two rapid project edits made from the same workspace snapshot', async () => {
    const offlineStore = store()
    const base = snapshot()
    await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0],
      updates: taskUpdate(base.tasks[0], 'Edited task'), snapshot: base, store: offlineStore,
    })
    await queueProjectCommentCreate({
      accountId: 'student-a', projectId: 'project-1', authorId: 'student-a',
      body: 'New comment', snapshot: base, store: offlineStore,
    })

    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [{ title: 'Edited task' }], comments: [{ body: 'New comment' }, { body: 'Initial project note' }] },
    })
    await expect(offlineStore.listMutations('student-a')).resolves.toHaveLength(2)
  })

  it('merges two rapid edits to different fields of one project task', async () => {
    const offlineStore = store()
    const base = snapshot()
    await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0],
      updates: taskUpdate(base.tasks[0], 'Edited task'), snapshot: base, store: offlineStore,
    })
    await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0],
      status: 'in_progress', snapshot: base, store: offlineStore,
    })

    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [{ title: 'Edited task', status: 'in_progress' }] },
    })
  })

  it('persists an offline project comment as a local pending record', async () => {
    const offlineStore = store()
    const base = snapshot()
    const result = await queueProjectCommentCreate({
      accountId: 'student-a', projectId: 'project-1', authorId: 'student-a', body: 'Drafted without a connection', snapshot: base, store: offlineStore,
    })

    expect(result.comment).toMatchObject({ body: 'Drafted without a connection', author_id: 'student-a', offlineMutationState: 'pending' })
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([
      { kind: 'project-comment', operation: 'create', resourceId: result.comment.id },
    ])
  })

  it('keeps a pending project task change over a refreshed workspace snapshot', async () => {
    const offlineStore = store()
    const base = snapshot()
    await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })

    const refreshed = await cacheProjectWorkspaceSnapshot(
      offlineStore,
      'student-a',
      'project-workspace:project-1',
      snapshot({ tasks: [task({ title: 'Renamed elsewhere', updated_at: '2026-10-10T00:03:00.000Z' })] }),
    )

    expect(refreshed.tasks).toMatchObject([{ id: 'task-1', title: 'Renamed elsewhere', status: 'in_progress', offlineMutationState: 'pending' }])
  })

  it('persists a refreshed workspace and queued task edit in either write order', async () => {
    for (const refreshFirst of [true, false]) {
      const offlineStore = store()
      const base = snapshot()
      const refresh = () => cacheProjectWorkspaceSnapshot(
        offlineStore, 'student-a', 'project-workspace:project-1',
        snapshot({ tasks: [task({ title: 'Renamed elsewhere' })] }),
      )
      const edit = () => queueProjectTaskStatus({
        accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
      })

      if (refreshFirst) await Promise.all([refresh(), edit()])
      else await Promise.all([edit(), refresh()])

      const cached = await offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')
      expect(cached?.value.tasks[0]).toMatchObject({ status: 'in_progress', offlineMutationState: 'pending' })
      await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ kind: 'project-task', state: 'pending' }])
    }
  })

  it('keeps a lost-authority task update visible for conflict resolution', async () => {
    const offlineStore = store()
    const base = snapshot()
    const queued = await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })
    const mutation = queued.mutation!

    await expect(syncProjectMutation({
      accountId: 'student-a', mutation, store: offlineStore,
      client: { updateTask: vi.fn(async () => ({ data: null, error: { message: 'Permission denied' } })) },
    })).rejects.toThrow('Permission denied')

    await markProjectMutationNeedsAttention(offlineStore, 'student-a', mutation, 'Permission denied')
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ state: 'needs-attention', lastError: 'Permission denied' }])
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [{ id: 'task-1', offlineMutationState: 'needs-attention' }] },
    })
  })

  it('does not replace a project task when its base revision is stale', async () => {
    const offlineStore = store()
    const base = snapshot()
    const queued = await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })

    await expect(syncProjectMutation({
      accountId: 'student-a', mutation: queued.mutation!, store: offlineStore,
      client: { updateTask: vi.fn(async () => ({ data: null, error: null })) },
    })).rejects.toThrow('Project task changed or was deleted before this update could sync.')
  })

  it('recognizes stale project errors and does not retry them', async () => {
    const offlineStore = store()
    const base = snapshot()
    const queued = await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })
    const error = 'Project task changed or was deleted before this update could sync.'
    await markProjectMutationNeedsAttention(offlineStore, 'student-a', queued.mutation!, error)

    expect(isStaleProjectMutation({ kind: 'project-task', operation: 'status', lastError: error })).toBe(true)
    await expect(retryRejectedProjectMutation('student-a', queued.mutation!.id, { store: offlineStore })).resolves.toBe(false)
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ state: 'needs-attention', lastError: error }])
  })

  it('refreshes a rejected project task from the latest server row', async () => {
    const offlineStore = store()
    const base = snapshot()
    const queued = await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })
    await markProjectMutationNeedsAttention(offlineStore, 'student-a', queued.mutation!, 'Project task changed or was deleted before this update could sync.')

    await expect(refreshRejectedProjectMutation('student-a', queued.mutation!.id, {
      store: offlineStore,
      client: { getTask: vi.fn(async () => ({ data: task({ title: 'Server revision', status: 'completed', updated_at: '2026-10-10T00:04:00.000Z' }), error: null })) },
    })).resolves.toBe(true)
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [{ id: 'task-1', title: 'Server revision', status: 'completed' }] },
    })
  })

  it('restores a rejected project task delete as a record needing attention', async () => {
    const offlineStore = store()
    const base = snapshot()
    const queued = await queueProjectTaskDelete({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], snapshot: base, store: offlineStore,
    })

    await markProjectMutationNeedsAttention(offlineStore, 'student-a', queued.mutation, 'Permission denied')

    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [{ id: 'task-1', title: 'Plan prototype', offlineMutationState: 'needs-attention' }] },
    })
    await expect(cacheProjectWorkspaceSnapshot(offlineStore, 'student-a', 'project-workspace:project-1', base)).resolves.toMatchObject({
      tasks: [{ id: 'task-1', title: 'Plan prototype', offlineMutationState: 'needs-attention' }],
    })
  })

  it('restores a rejected project comment delete as a record needing attention', async () => {
    const offlineStore = store()
    const base = snapshot()
    const queued = await queueProjectCommentDelete({
      accountId: 'student-a', projectId: 'project-1', comment: base.comments[0], snapshot: base, store: offlineStore,
    })

    await markProjectMutationNeedsAttention(offlineStore, 'student-a', queued.mutation, 'Permission denied')

    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { comments: [{ id: 'comment-1', body: 'Initial project note', offlineMutationState: 'needs-attention' }] },
    })
    await expect(cacheProjectWorkspaceSnapshot(offlineStore, 'student-a', 'project-workspace:project-1', base)).resolves.toMatchObject({
      comments: [{ id: 'comment-1', body: 'Initial project note', offlineMutationState: 'needs-attention' }],
    })
  })

  it('keeps an unconfirmed comment deletion when membership loss hides the row', async () => {
    const offlineStore = store()
    const queued = await queueProjectCommentDelete({
      accountId: 'student-a', projectId: 'project-1', comment: comment(), snapshot: snapshot(), store: offlineStore,
    })
    const deleteBuilder = { eq: () => deleteBuilder, select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }
    supabaseFrom.mockReturnValueOnce({ delete: () => deleteBuilder })

    await expect(syncPendingMutations('student-a', {
      store: offlineStore, projectClient: projectMutationSyncClient,
    })).resolves.toEqual({ completed: 0, pending: 0, needsAttention: 1 })
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ id: queued.mutation.id, state: 'needs-attention', lastError: expect.stringContaining('could not be confirmed') }])
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { comments: [{ id: 'comment-1', offlineMutationState: 'needs-attention' }] },
    })
    expect(supabaseFrom).toHaveBeenCalledTimes(1)
  })

  it('keeps an unconfirmed task deletion for conflict resolution', async () => {
    const offlineStore = store()
    const queued = await queueProjectTaskDelete({
      accountId: 'student-a', projectId: 'project-1', task: task(), snapshot: snapshot(), store: offlineStore,
    })
    const deleteBuilder = { eq: () => deleteBuilder, select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }
    supabaseFrom.mockReturnValueOnce({ delete: () => deleteBuilder })

    await expect(syncPendingMutations('student-a', {
      store: offlineStore, projectClient: projectMutationSyncClient,
    })).resolves.toEqual({ completed: 0, pending: 0, needsAttention: 1 })
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ id: queued.mutation.id, state: 'needs-attention' }])
  })

  it('discards a rejected project comment edit and restores its prior body', async () => {
    const offlineStore = store()
    const base = snapshot()
    const { queueProjectCommentUpdate } = await import('./offlineProjectCommands')
    const queued = await queueProjectCommentUpdate({
      accountId: 'student-a', projectId: 'project-1', comment: base.comments[0], body: 'Local revision', snapshot: base, store: offlineStore,
    })
    await markProjectMutationNeedsAttention(offlineStore, 'student-a', queued.mutation, 'Permission denied')

    await expect(discardRejectedProjectMutation('student-a', queued.mutation.id, { store: offlineStore })).resolves.toBe(true)
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { comments: [{ id: 'comment-1', body: 'Initial project note' }] },
    })
  })

  it('requeues one rejected project change for a manual retry', async () => {
    const offlineStore = store()
    const base = snapshot()
    const queued = await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })
    await markProjectMutationNeedsAttention(offlineStore, 'student-a', queued.mutation!, 'Permission denied')

    await expect(retryRejectedProjectMutation('student-a', queued.mutation!.id, { store: offlineStore })).resolves.toBe(true)
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{ state: 'pending', lastError: undefined }])
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [{ id: 'task-1', offlineMutationState: 'pending' }] },
    })
  })

  it('removes dependent mutations when discarding a rejected project create', async () => {
    const offlineStore = store()
    const base = snapshot({ tasks: [] })
    const created = await queueProjectTaskCreate({
      accountId: 'student-a', projectId: 'project-1', authorId: 'student-a', title: 'Local-only task', snapshot: base, store: offlineStore,
    })
    await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: created.task,
      updates: { title: 'Edited before sync', description: null, priority: 'medium', due_date: null, assigned_to: 'student-a' },
      snapshot: snapshot({ tasks: [created.task] }), store: offlineStore,
    })
    await markProjectMutationNeedsAttention(offlineStore, 'student-a', created.mutation!, 'Permission denied')

    await expect(discardRejectedProjectMutation('student-a', created.mutation!.id, { store: offlineStore })).resolves.toBe(true)
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [] },
    })
  })

  it('removes dependent mutations when discarding a rejected project comment create', async () => {
    const offlineStore = store()
    const base = snapshot({ comments: [] })
    const created = await queueProjectCommentCreate({
      accountId: 'student-a', projectId: 'project-1', authorId: 'student-a', body: 'Local-only comment', snapshot: base, store: offlineStore,
    })
    await queueProjectCommentUpdate({
      accountId: 'student-a', projectId: 'project-1', comment: created.comment, body: 'Edited before sync',
      snapshot: snapshot({ comments: [created.comment] }), store: offlineStore,
    })
    await markProjectMutationNeedsAttention(offlineStore, 'student-a', created.mutation!, 'Permission denied')

    await expect(discardRejectedProjectMutation('student-a', created.mutation!.id, { store: offlineStore })).resolves.toBe(true)
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { comments: [] },
    })
  })

  it('replays later project edits over the prior revision when discarding a rejected edit', async () => {
    const offlineStore = store()
    const base = snapshot()
    const first = await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0],
      updates: { title: 'Rejected title', description: null, priority: 'medium', due_date: null, assigned_to: 'student-a' },
      snapshot: base, store: offlineStore,
    })
    await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: first.task,
      updates: { title: 'Rejected title', description: null, priority: 'high', due_date: null, assigned_to: 'student-a' },
      snapshot: snapshot({ tasks: [first.task] }), store: offlineStore,
    })
    await markProjectMutationNeedsAttention(offlineStore, 'student-a', first.mutation, 'Permission denied')

    await expect(discardRejectedProjectMutation('student-a', first.mutation.id, { store: offlineStore })).resolves.toBe(true)
    await expect(offlineStore.listMutations('student-a')).resolves.toMatchObject([{
      operation: 'update', baseUpdatedAt: base.tasks[0].updated_at,
    }])
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [{ id: 'task-1', title: 'Rejected title', priority: 'high', offlineMutationState: 'pending' }] },
    })
  })

  it('confirms a lost project-status response without relying on an unbound sync client method', async () => {
    const offlineStore = store()
    const base = snapshot()
    const queued = await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })
    const updateBuilder = {
      eq: () => updateBuilder,
      select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
    }
    supabaseFrom
      .mockReturnValueOnce({ update: () => updateBuilder })
      .mockReturnValueOnce({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: task({ status: 'in_progress' }), error: null }) }) }) })

    await expect(syncProjectMutation({
      accountId: 'student-a', mutation: queued.mutation!, store: offlineStore, client: projectMutationSyncClient,
    })).resolves.toBeUndefined()
  })

  it('leaves client timestamps out of project create requests', async () => {
    const insertTask = vi.fn((record: Record<string, unknown>) => {
      void record
      return { select: () => ({ single: async () => ({ data: task(), error: null }) }) }
    })
    const insertComment = vi.fn((record: Record<string, unknown>) => {
      void record
      return { select: () => ({ single: async () => ({ data: comment(), error: null }) }
      ) }
    })
    supabaseFrom
      .mockReturnValueOnce({ insert: insertTask })
      .mockReturnValueOnce({ insert: insertComment })

    await projectMutationSyncClient.insertTask!('project-1', task({ updated_at: 'client-task-time' }))
    await projectMutationSyncClient.insertComment!('project-1', comment({ created_at: 'client-created-time', updated_at: 'client-comment-time' }))

    expect(insertTask.mock.calls[0]?.[0]).not.toHaveProperty('updated_at')
    expect(insertComment.mock.calls[0]?.[0]).not.toHaveProperty('created_at')
    expect(insertComment.mock.calls[0]?.[0]).not.toHaveProperty('updated_at')
  })

  it('writes queued project activity with an atomic idempotency key', async () => {
    const upsert = vi.fn(async () => ({ error: null }))
    supabaseFrom.mockReturnValue({ upsert })

    await expect(projectMutationSyncClient.recordActivity!({
      projectId: 'project-1', actorId: 'student-a', action: 'added_task', summary: 'added task', mutationId: crypto.randomUUID(),
    })).resolves.toEqual({ error: null })
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ project_id: 'project-1' }), {
      onConflict: 'offline_mutation_id', ignoreDuplicates: true,
    })
  })

  it('records a project task activity only once when a queued create is replayed', async () => {
    const offlineStore = store()
    const base = snapshot({ tasks: [] })
    await queueProjectTaskCreate({
      accountId: 'student-a', projectId: 'project-1', authorId: 'student-a', title: 'Create once', snapshot: base, store: offlineStore,
    })
    const insertTask = vi.fn(async (_projectId: string, queuedTask: ProjectTask) => ({ data: { ...queuedTask, updated_at: '2026-10-10T00:01:00.000Z' }, error: null }))
    const recordActivity = vi.fn(async () => ({ error: null }))

    await expect(syncPendingMutations('student-a', {
      store: offlineStore,
      projectClient: { insertTask, recordActivity },
    })).resolves.toEqual({ completed: 1, pending: 0, needsAttention: 0 })
    await expect(syncPendingMutations('student-a', {
      store: offlineStore,
      projectClient: { insertTask, recordActivity },
    })).resolves.toEqual({ completed: 0, pending: 0, needsAttention: 0 })

    expect(insertTask).toHaveBeenCalledTimes(1)
    expect(recordActivity).toHaveBeenCalledTimes(1)
  })

  it('retains a later pending project task edit when an earlier sync succeeds', async () => {
    const offlineStore = store()
    const base = snapshot()
    const status = await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })
    await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: status.task,
      updates: { title: 'Local title', description: null, priority: 'medium', due_date: null, assigned_to: 'student-a' },
      snapshot: snapshot({ tasks: [status.task] }), store: offlineStore,
    })
    const updateTask = vi.fn()
      .mockResolvedValueOnce({ data: task({ status: 'in_progress', updated_at: '2026-10-10T00:01:00.000Z' }), error: null })
      .mockResolvedValueOnce({ data: null, error: new TypeError('Failed to fetch') })

    await expect(syncPendingMutations('student-a', { store: offlineStore, projectClient: { updateTask } })).resolves.toEqual({ completed: 1, pending: 1, needsAttention: 0 })
    await expect(offlineStore.loadResource<ProjectWorkspaceOfflineSnapshot>('student-a', 'project-workspace:project-1')).resolves.toMatchObject({
      value: { tasks: [{ id: 'task-1', title: 'Local title', status: 'in_progress', offlineMutationState: 'pending' }] },
    })
  })

  it('refreshes the offline shared task board after a project task edit syncs', async () => {
    const offlineStore = store()
    const base = snapshot()
    await offlineStore.saveResource('student-a', 'tasks:all:student', {
      tasks: [{ ...base.tasks[0], project_id: 'project-1', course: null, section_id: null,
        created_at: '2026-10-10T00:00:00.000Z', created_by: 'student-a', assigneeName: 'Student A' }],
      submissions: {},
    })
    await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0],
      updates: { ...taskUpdate(base.tasks[0], 'Edited offline') }, snapshot: base, store: offlineStore,
    })
    const updateTask = vi.fn(async () => ({ data: task({ title: 'Edited offline', updated_at: '2026-10-10T00:01:00.000Z' }), error: null }))

    await syncPendingMutations('student-a', { store: offlineStore, projectClient: { updateTask } })

    const board = await offlineStore.loadResource<{ tasks: Array<{ title: string; updated_at: string }> }>('student-a', 'tasks:all:student')
    expect(board?.value.tasks).toMatchObject([{ title: 'Edited offline', updated_at: '2026-10-10T00:01:00.000Z' }])
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
  })

  it('removes a deleted project task from the offline shared task board after sync', async () => {
    const offlineStore = store()
    const base = snapshot()
    await offlineStore.saveResource('student-a', 'tasks:all:student', {
      tasks: [{ ...base.tasks[0], project_id: 'project-1', course: null, section_id: null,
        created_at: '2026-10-10T00:00:00.000Z', created_by: 'student-a' }],
      submissions: {},
    })
    await queueProjectTaskDelete({ accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], snapshot: base, store: offlineStore })

    await syncPendingMutations('student-a', { store: offlineStore, projectClient: { deleteTask: vi.fn(async () => ({ data: { id: 'task-1' }, error: null })) } })

    const board = await offlineStore.loadResource<{ tasks: Array<{ id: string }> }>('student-a', 'tasks:all:student')
    expect(board?.value.tasks).toEqual([])
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
  })

  it('refreshes the shared task cache even if its project workspace cache was evicted', async () => {
    const offlineStore = store()
    const base = snapshot()
    await offlineStore.saveResource('student-a', 'tasks:all:student', {
      tasks: [{ ...base.tasks[0], project_id: 'project-1', course: null, section_id: null,
        created_at: '2026-10-10T00:00:00.000Z', created_by: 'student-a' }],
      submissions: {},
    })
    await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0],
      updates: taskUpdate(base.tasks[0], 'Edited offline'), snapshot: base, store: offlineStore,
    })
    await offlineStore.removeResource('student-a', 'project-workspace:project-1')

    await syncPendingMutations('student-a', { store: offlineStore, projectClient: {
      updateTask: vi.fn(async () => ({ data: task({ title: 'Edited offline', updated_at: '2026-10-10T00:01:00.000Z' }), error: null })),
    } })

    const board = await offlineStore.loadResource<{ tasks: Array<{ title: string }> }>('student-a', 'tasks:all:student')
    expect(board?.value.tasks).toMatchObject([{ title: 'Edited offline' }])
    await expect(offlineStore.listMutations('student-a')).resolves.toEqual([])
  })

  it('uses the rebased revision for sequential project task changes', async () => {
    const offlineStore = store()
    const base = snapshot()
    const first = await queueProjectTaskStatus({
      accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore,
    })
    await queueProjectTaskUpdate({
      accountId: 'student-a', projectId: 'project-1', task: first.task,
      updates: { title: 'Second change', description: null, priority: 'medium', due_date: null, assigned_to: 'student-a' },
      snapshot: snapshot({ tasks: [first.task] }), store: offlineStore,
    })
    const revisions: Array<string | null | undefined> = []
    const updateTask = vi.fn(async (_id: string, _updates: Partial<ProjectTask>, baseUpdatedAt: string | null | undefined) => {
      revisions.push(baseUpdatedAt)
      return { data: task({ updated_at: revisions.length === 1 ? '2026-10-10T00:01:00.000Z' : '2026-10-10T00:02:00.000Z' }), error: null }
    })

    await expect(syncPendingMutations('student-a', { store: offlineStore, projectClient: { updateTask } })).resolves.toEqual({ completed: 2, pending: 0, needsAttention: 0 })

    expect(revisions).toEqual([base.tasks[0].updated_at, '2026-10-10T00:01:00.000Z'])
  })

  it('uses the rebased revision for sequential project comment changes', async () => {
    const offlineStore = store()
    const base = snapshot()
    const first = await queueProjectCommentUpdate({
      accountId: 'student-a', projectId: 'project-1', comment: base.comments[0], body: 'First change', snapshot: base, store: offlineStore,
    })
    await queueProjectCommentUpdate({
      accountId: 'student-a', projectId: 'project-1', comment: first.comment, body: 'Second change',
      snapshot: snapshot({ comments: [first.comment] }), store: offlineStore,
    })
    const revisions: Array<string | null | undefined> = []
    const updateComment = vi.fn(async (_id: string, _body: string, baseUpdatedAt: string | null | undefined) => {
      revisions.push(baseUpdatedAt)
      return { data: comment({ updated_at: revisions.length === 1 ? '2026-10-10T00:01:00.000Z' : '2026-10-10T00:02:00.000Z' }), error: null }
    })

    await expect(syncPendingMutations('student-a', { store: offlineStore, projectClient: { updateComment } })).resolves.toEqual({ completed: 2, pending: 0, needsAttention: 0 })

    expect(revisions).toEqual([base.comments[0].updated_at, '2026-10-10T00:01:00.000Z'])
  })
})

it.each(['success', 'failure'])('preserves role-reviewed project work after a delayed sync %s', async outcome => {
  const offlineStore = store()
  const base = snapshot()
  await queueProjectTaskStatus({ accountId: 'student-a', projectId: 'project-1', task: base.tasks[0], status: 'in_progress', snapshot: base, store: offlineStore })
  let finish!: (value: { data: ProjectTask | null; error: unknown }) => void
  let started!: () => void
  const requestStarted = new Promise<void>(resolve => { started = resolve })
  const response = new Promise<{ data: ProjectTask | null; error: unknown }>(resolve => { finish = resolve })
  const syncing = syncPendingMutations('student-a', { store: offlineStore, projectClient: {
    updateTask: async () => { started(); return response }, recordActivity: vi.fn(async () => ({ error: null })),
  } })
  await requestStarted
  await offlineStore.flagAccountRoleChange('student-a', 'instructor')
  offlineStore.allowAccountWrites('student-a')
  finish(outcome === 'success' ? { data: task({ status: 'in_progress' }), error: null } : { data: null, error: { status: 503, message: 'Unavailable' } })
  await syncing
  expect(await offlineStore.listMutations('student-a')).toMatchObject([{ state: 'needs-attention' }])
  expect(await offlineStore.loadResource('student-a', 'project-workspace:project-1')).toBeUndefined()
})
