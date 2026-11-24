import { supabase } from '../../lib/supabase'
import {
  offlineStore,
  type OfflineStore,
  type PendingMutation,
  type PendingMutationInput,
} from '../../lib/offline/offlineStore'
import type { ProjectComment, ProjectTask } from './projectWorkspaceTypes'
import type { ProjectTaskUpdate } from './ProjectTaskEditor'
import type { Task } from '../../hooks/useTasks'

type CommandResult<T> = { data: T | null; error: unknown | null }
type ProjectTaskPayload = Omit<ProjectTask, 'profiles' | 'offlineMutationState'>
type ProjectCommentPayload = Omit<ProjectComment, 'profiles' | 'offlineMutationState'>

export type ProjectWorkspaceOfflineSnapshot = {
  tasks: ProjectTask[]
  comments: ProjectComment[]
}

export type ProjectActivityInput = {
  projectId: string
  actorId: string
  action: 'added_task' | 'updated_task' | 'commented'
  summary: string
  mutationId: string
}

export type ProjectMutationSyncClient = {
  getTask?: (taskId: string) => Promise<CommandResult<ProjectTask>>
  insertTask?: (projectId: string, task: ProjectTask) => Promise<CommandResult<ProjectTask>>
  updateTask?: (taskId: string, updates: Partial<ProjectTask>, baseUpdatedAt: string | null | undefined) => Promise<CommandResult<ProjectTask>>
  deleteTask?: (taskId: string, baseUpdatedAt: string | null | undefined) => Promise<CommandResult<unknown>>
  getComment?: (commentId: string) => Promise<CommandResult<ProjectComment>>
  insertComment?: (projectId: string, comment: ProjectComment) => Promise<CommandResult<ProjectComment>>
  updateComment?: (commentId: string, body: string, baseUpdatedAt: string | null | undefined) => Promise<CommandResult<ProjectComment>>
  deleteComment?: (commentId: string, baseUpdatedAt: string | null | undefined) => Promise<CommandResult<unknown>>
  recordActivity?: (activity: ProjectActivityInput) => Promise<{ error: unknown | null }>
}

export type ProjectTaskCreateInput = {
  accountId: string
  projectId: string
  authorId: string
  title: string
  description?: string | null
  priority?: ProjectTask['priority']
  dueDate?: string | null
  assignedTo?: string | null
  snapshot: ProjectWorkspaceOfflineSnapshot
  store?: OfflineStore
  taskId?: string
  now?: () => Date
}

type ProjectTaskMutationInput = {
  accountId: string
  projectId: string
  task: ProjectTask
  snapshot: ProjectWorkspaceOfflineSnapshot
  store?: OfflineStore
}

type ProjectCommentMutationInput = {
  accountId: string
  projectId: string
  comment: ProjectComment
  snapshot: ProjectWorkspaceOfflineSnapshot
  store?: OfflineStore
}

export type ProjectCommentCreateInput = {
  accountId: string
  projectId: string
  authorId: string
  body: string
  snapshot: ProjectWorkspaceOfflineSnapshot
  store?: OfflineStore
  commentId?: string
  now?: () => Date
}

export type SyncedProjectMutation = {
  accountId: string
  mutation: PendingMutation
  store?: OfflineStore
  client?: ProjectMutationSyncClient
}

function mutationId() {
  return crypto.randomUUID()
}

function resourceKey(projectId: string) {
  return `project-workspace:${projectId}`
}

function taskPayload(task: ProjectTask): ProjectTaskPayload {
  const { profiles, offlineMutationState, ...payload } = task
  void profiles
  void offlineMutationState
  return payload
}

function commentPayload(comment: ProjectComment): ProjectCommentPayload {
  const { profiles, offlineMutationState, ...payload } = comment
  void profiles
  void offlineMutationState
  return payload
}

function taskCreateRecord(task: ProjectTask) {
  const { updated_at, ...record } = taskPayload(task)
  void updated_at
  return record
}

function commentCreateRecord(comment: ProjectComment) {
  const { created_at, updated_at, ...record } = commentPayload(comment)
  void created_at
  void updated_at
  return record
}

function taskWithPresentation(task: ProjectTask, prior: ProjectTask | undefined): ProjectTask {
  return { ...task, profiles: prior?.profiles ?? null }
}

function commentWithPresentation(comment: ProjectComment, prior: ProjectComment | undefined): ProjectComment {
  return { ...comment, profiles: prior?.profiles ?? null }
}

function taskNeedingAttention(previousTask: ProjectTaskPayload | undefined, current: ProjectTask | undefined): ProjectTask | null {
  if (current) return { ...current, offlineMutationState: 'needs-attention' }
  if (previousTask) return { ...previousTask, profiles: null, offlineMutationState: 'needs-attention' }
  return null
}

function commentNeedingAttention(previousComment: ProjectCommentPayload | undefined, current: ProjectComment | undefined): ProjectComment | null {
  if (current) return { ...current, offlineMutationState: 'needs-attention' }
  if (previousComment) return { ...previousComment, profiles: null, offlineMutationState: 'needs-attention' }
  return null
}

function input(
  accountId: string,
  kind: 'project-task' | 'project-comment',
  operation: string,
  id: string,
  key: string,
  payload: unknown,
  baseUpdatedAt?: string | null,
): PendingMutationInput {
  return { id: mutationId(), accountId, kind, operation, resourceId: id, resourceKey: key, payload, baseUpdatedAt }
}

function replaceTask(snapshot: ProjectWorkspaceOfflineSnapshot, taskId: string, task: ProjectTask | null) {
  if (!task) return { ...snapshot, tasks: snapshot.tasks.filter(item => item.id !== taskId) }
  const index = snapshot.tasks.findIndex(item => item.id === taskId)
  return {
    ...snapshot,
    tasks: index === -1 ? [...snapshot.tasks, task] : snapshot.tasks.map(item => item.id === taskId ? task : item),
  }
}

function replaceComment(snapshot: ProjectWorkspaceOfflineSnapshot, commentId: string, comment: ProjectComment | null) {
  if (!comment) return { ...snapshot, comments: snapshot.comments.filter(item => item.id !== commentId) }
  const index = snapshot.comments.findIndex(item => item.id === commentId)
  return {
    ...snapshot,
    comments: index === -1 ? [comment, ...snapshot.comments] : snapshot.comments.map(item => item.id === commentId ? comment : item),
  }
}

function pendingTask(task: ProjectTask) {
  return { ...task, offlineMutationState: 'pending' as const }
}

function pendingComment(comment: ProjectComment) {
  return { ...comment, offlineMutationState: 'pending' as const }
}

function updateCachedTask(snapshot: ProjectWorkspaceOfflineSnapshot, task: ProjectTask, updates: Partial<ProjectTask>) {
  const current = snapshot.tasks.find(item => item.id === task.id) ?? task
  return replaceTask(snapshot, task.id, pendingTask({ ...current, ...updates }))
}

function updateCachedComment(snapshot: ProjectWorkspaceOfflineSnapshot, comment: ProjectComment, body: string) {
  const current = snapshot.comments.find(item => item.id === comment.id) ?? comment
  return replaceComment(snapshot, comment.id, pendingComment({ ...current, body }))
}

function notifyMutationEnqueued() {
  if (typeof globalThis.dispatchEvent === 'function') {
    globalThis.dispatchEvent(new Event('devsched-offline-mutation-enqueued'))
  }
}

export function isProjectMutation(mutation: PendingMutation) {
  return mutation.kind === 'project-task' || mutation.kind === 'project-comment'
}

export function isStaleProjectMutation(mutation: Pick<PendingMutation, 'kind' | 'operation' | 'lastError'>) {
  const target = mutation.operation === 'delete' ? 'deletion' : 'update'
  const record = mutation.kind === 'project-task' ? 'task' : mutation.kind === 'project-comment' ? 'comment' : 'record'
  return mutation.lastError === `Project ${record} changed or was deleted before this ${target} could sync.`
    || (mutation.operation === 'delete' && mutation.lastError === `Project ${record} deletion could not be confirmed. It may already be deleted or your access may have changed.`)
}

export async function queueProjectTaskCreate({
  accountId, projectId, authorId, title, description = null, priority = 'medium', dueDate = null, assignedTo = null,
  snapshot, store = offlineStore, taskId = mutationId(), now = () => new Date(),
}: ProjectTaskCreateInput) {
  const timestamp = now().toISOString()
  const task = pendingTask({
    id: taskId, title: title.trim(), description: description?.trim() || null, status: 'todo', priority,
    due_date: dueDate, assigned_to: assignedTo, created_by: authorId, updated_at: timestamp, profiles: null,
  })
  const key = resourceKey(projectId)
  const apply = (current: ProjectWorkspaceOfflineSnapshot) => replaceTask(current, task.id, task)
  const mutation = await store.saveResourceAndEnqueueMutation(accountId, key, apply(snapshot), input(
    accountId, 'project-task', 'create', task.id, key, { projectId, actorId: accountId, task: taskPayload(task) }, null,
  ), apply)
  notifyMutationEnqueued()
  return { task, mutation }
}

export async function queueProjectTaskUpdate({ accountId, projectId, task, updates, snapshot, store = offlineStore }: ProjectTaskMutationInput & { updates: ProjectTaskUpdate }) {
  const next = pendingTask({ ...task, ...updates })
  const key = resourceKey(projectId)
  const apply = (current: ProjectWorkspaceOfflineSnapshot) => updateCachedTask(current, task, updates)
  const mutation = await store.saveResourceAndEnqueueMutation(accountId, key, apply(snapshot), input(
    accountId, 'project-task', 'update', task.id, key, { projectId, actorId: accountId, updates, previousTask: taskPayload(task) }, task.updated_at,
  ), apply)
  notifyMutationEnqueued()
  return { task: next, mutation }
}

export async function queueProjectTaskStatus({ accountId, projectId, task, status, snapshot, store = offlineStore }: ProjectTaskMutationInput & { status: ProjectTask['status'] }) {
  const next = pendingTask({ ...task, status })
  const key = resourceKey(projectId)
  const apply = (current: ProjectWorkspaceOfflineSnapshot) => updateCachedTask(current, task, { status })
  const mutation = await store.saveResourceAndEnqueueMutation(accountId, key, apply(snapshot), input(
    accountId, 'project-task', 'status', task.id, key, { projectId, actorId: accountId, updates: { status }, previousTask: taskPayload(task) }, task.updated_at,
  ), apply)
  notifyMutationEnqueued()
  return { task: next, mutation }
}

export async function queueProjectTaskDelete({ accountId, projectId, task, snapshot, store = offlineStore }: ProjectTaskMutationInput) {
  const key = resourceKey(projectId)
  const apply = (current: ProjectWorkspaceOfflineSnapshot) => replaceTask(current, task.id, null)
  const mutation = await store.saveResourceAndEnqueueMutation(accountId, key, apply(snapshot), input(
    accountId, 'project-task', 'delete', task.id, key, { projectId, actorId: accountId, previousTask: taskPayload(task) }, task.updated_at,
  ), apply)
  notifyMutationEnqueued()
  return { mutation }
}

export async function queueProjectCommentCreate({
  accountId, projectId, authorId, body, snapshot, store = offlineStore, commentId = mutationId(), now = () => new Date(),
}: ProjectCommentCreateInput) {
  const timestamp = now().toISOString()
  const comment = pendingComment({ id: commentId, body: body.trim(), created_at: timestamp, updated_at: timestamp, author_id: authorId, profiles: null })
  const key = resourceKey(projectId)
  const apply = (current: ProjectWorkspaceOfflineSnapshot) => replaceComment(current, comment.id, comment)
  const mutation = await store.saveResourceAndEnqueueMutation(accountId, key, apply(snapshot), input(
    accountId, 'project-comment', 'create', comment.id, key, { projectId, actorId: accountId, comment: commentPayload(comment) }, null,
  ), apply)
  notifyMutationEnqueued()
  return { comment, mutation }
}

export async function queueProjectCommentUpdate({ accountId, projectId, comment, body, snapshot, store = offlineStore }: ProjectCommentMutationInput & { body: string }) {
  const next = pendingComment({ ...comment, body: body.trim() })
  const key = resourceKey(projectId)
  const apply = (current: ProjectWorkspaceOfflineSnapshot) => updateCachedComment(current, comment, next.body)
  const mutation = await store.saveResourceAndEnqueueMutation(accountId, key, apply(snapshot), input(
    accountId, 'project-comment', 'update', comment.id, key, { projectId, actorId: accountId, body: next.body, previousComment: commentPayload(comment) }, comment.updated_at,
  ), apply)
  notifyMutationEnqueued()
  return { comment: next, mutation }
}

export async function queueProjectCommentDelete({ accountId, projectId, comment, snapshot, store = offlineStore }: ProjectCommentMutationInput) {
  const key = resourceKey(projectId)
  const apply = (current: ProjectWorkspaceOfflineSnapshot) => replaceComment(current, comment.id, null)
  const mutation = await store.saveResourceAndEnqueueMutation(accountId, key, apply(snapshot), input(
    accountId, 'project-comment', 'delete', comment.id, key, { projectId, actorId: accountId, previousComment: commentPayload(comment) }, comment.updated_at,
  ), apply)
  notifyMutationEnqueued()
  return { mutation }
}

function taskMatchesUpdates(task: ProjectTask, updates: Partial<ProjectTask>) {
  return Object.entries(updates).every(([key, value]) => {
    if (key === 'due_date' && typeof value === 'string' && task.due_date) {
      return Date.parse(task.due_date) === Date.parse(value)
    }
    return task[key as keyof ProjectTask] === value
  })
}

function commentMatchesBody(comment: ProjectComment, body: string) {
  return comment.body === body
}

function applyProjectMutationOverlay(snapshot: ProjectWorkspaceOfflineSnapshot, mutation: PendingMutation) {
  const state = mutation.state === 'needs-attention' ? 'needs-attention' as const : 'pending' as const
  if (mutation.kind === 'project-task') {
    const payload = mutation.payload as { task?: ProjectTask; updates?: Partial<ProjectTask>; previousTask?: ProjectTaskPayload }
    if (mutation.operation === 'delete') {
      const task = snapshot.tasks.find(item => item.id === mutation.resourceId)
      return replaceTask(snapshot, mutation.resourceId, state === 'needs-attention'
        ? taskNeedingAttention(payload.previousTask, task)
        : null)
    }
    if (mutation.operation === 'create') return replaceTask(snapshot, mutation.resourceId, { ...payload.task!, offlineMutationState: state })
    const task = snapshot.tasks.find(item => item.id === mutation.resourceId)
    return task ? replaceTask(snapshot, mutation.resourceId, { ...task, ...payload.updates, offlineMutationState: state }) : snapshot
  }

  const payload = mutation.payload as { comment?: ProjectComment; body?: string; previousComment?: ProjectCommentPayload }
  if (mutation.operation === 'delete') {
    const comment = snapshot.comments.find(item => item.id === mutation.resourceId)
    return replaceComment(snapshot, mutation.resourceId, state === 'needs-attention'
      ? commentNeedingAttention(payload.previousComment, comment)
      : null)
  }
  if (mutation.operation === 'create') return replaceComment(snapshot, mutation.resourceId, { ...payload.comment!, offlineMutationState: state })
  const comment = snapshot.comments.find(item => item.id === mutation.resourceId)
  return comment ? replaceComment(snapshot, mutation.resourceId, { ...comment, body: payload.body!, offlineMutationState: state }) : snapshot
}

export async function cacheProjectWorkspaceSnapshot<T extends ProjectWorkspaceOfflineSnapshot>(
  store: OfflineStore,
  accountId: string,
  key: string,
  snapshot: T,
): Promise<T> {
  const cached = await store.saveResourceWithMutations(accountId, key, snapshot, (value, mutations) => mutations
    .filter(mutation => isProjectMutation(mutation) && mutation.resourceKey === key)
    .reduce(applyProjectMutationOverlay, value) as T)
  return cached.value
}

export const projectMutationSyncClient: ProjectMutationSyncClient = {
  async getTask(taskId) {
    const { data, error } = await supabase.from('tasks').select('id, title, description, status, priority, due_date, assigned_to, created_by, updated_at').eq('id', taskId).maybeSingle()
    return { data: data as ProjectTask | null, error }
  },
  async insertTask(projectId, task) {
    const { data, error } = await supabase.from('tasks').insert({ ...taskCreateRecord(task), project_id: projectId }).select('id, title, description, status, priority, due_date, assigned_to, created_by, updated_at').single()
    if (error) {
      const confirmed = await this.getTask!(task.id)
      if (confirmed.data) return confirmed
    }
    return { data: data as ProjectTask | null, error }
  },
  async updateTask(taskId, updates, baseUpdatedAt) {
    const { data, error } = await supabase.from('tasks').update(updates).eq('id', taskId).eq('updated_at', baseUpdatedAt ?? '').select('id, title, description, status, priority, due_date, assigned_to, created_by, updated_at').maybeSingle()
    if (!error && !data) {
      const confirmed = await this.getTask!(taskId)
      if (confirmed.error) return confirmed
      if (confirmed.data && taskMatchesUpdates(confirmed.data, updates)) return confirmed
    }
    return { data: data as ProjectTask | null, error }
  },
  async deleteTask(taskId, baseUpdatedAt) {
    const { data, error } = await supabase.from('tasks').delete().eq('id', taskId).eq('updated_at', baseUpdatedAt ?? '').select('id').maybeSingle()
    return { data, error }
  },
  async getComment(commentId) {
    const { data, error } = await supabase.from('project_comments').select('id, body, created_at, updated_at, author_id').eq('id', commentId).maybeSingle()
    return { data: data as ProjectComment | null, error }
  },
  async insertComment(projectId, comment) {
    const { data, error } = await supabase.from('project_comments').insert({ ...commentCreateRecord(comment), project_id: projectId }).select('id, body, created_at, updated_at, author_id').single()
    if (error) {
      const confirmed = await this.getComment!(comment.id)
      if (confirmed.data) return confirmed
    }
    return { data: data as ProjectComment | null, error }
  },
  async updateComment(commentId, body, baseUpdatedAt) {
    const { data, error } = await supabase.from('project_comments').update({ body }).eq('id', commentId).eq('updated_at', baseUpdatedAt ?? '').select('id, body, created_at, updated_at, author_id').maybeSingle()
    if (!error && !data) {
      const confirmed = await this.getComment!(commentId)
      if (confirmed.error) return confirmed
      if (confirmed.data && commentMatchesBody(confirmed.data, body)) return confirmed
    }
    return { data: data as ProjectComment | null, error }
  },
  async deleteComment(commentId, baseUpdatedAt) {
    const { data, error } = await supabase.from('project_comments').delete().eq('id', commentId).eq('updated_at', baseUpdatedAt ?? '').select('id').maybeSingle()
    return { data, error }
  },
  async recordActivity({ projectId, actorId, action, summary, mutationId: offlineMutationId }) {
    const { error } = await supabase.from('project_activity').upsert(
      { project_id: projectId, actor_id: actorId, action, summary, metadata: { offline_mutation_id: offlineMutationId } },
      { onConflict: 'offline_mutation_id', ignoreDuplicates: true },
    )
    return { error }
  },
}

function requireClient<T>(client: ProjectMutationSyncClient, name: keyof ProjectMutationSyncClient): T {
  const operation = client[name]
  if (!operation) throw new Error(`Project sync client does not support ${String(name)}.`)
  return operation as T
}

async function recordActivity(client: ProjectMutationSyncClient, activity: ProjectActivityInput) {
  const operation = client.recordActivity
  if (!operation) return
  const { error } = await operation(activity)
  if (error) throw error
}

function activityForTask(mutation: PendingMutation, task: ProjectTask) {
  const payload = mutation.payload as { projectId: string; actorId: string | null }
  if (!payload.actorId || mutation.operation === 'status' || mutation.operation === 'delete') return null
  return {
    projectId: payload.projectId,
    actorId: payload.actorId,
    action: mutation.operation === 'create' ? 'added_task' as const : 'updated_task' as const,
    summary: mutation.operation === 'create' ? `added task "${task.title}"` : `updated task "${task.title}"`,
    mutationId: mutation.id,
  }
}

async function rebaseLaterMutations(store: OfflineStore, accountId: string, mutation: PendingMutation, updatedAt: string) {
  const pending = await store.listMutations(accountId, 'pending')
  await Promise.all(pending.filter(candidate => candidate.kind === mutation.kind && candidate.resourceId === mutation.resourceId).map(candidate => store.updateMutation(accountId, candidate.id, { baseUpdatedAt: updatedAt })))
}

async function laterPendingProjectMutations(store: OfflineStore, accountId: string, mutation: PendingMutation) {
  const mutations = await laterProjectMutations(store, accountId, mutation)
  return mutations.filter(candidate => candidate.state === 'pending')
}

async function laterProjectMutations(store: OfflineStore, accountId: string, mutation: PendingMutation) {
  const mutations = await store.listMutations(accountId)
  return mutations.filter(candidate => candidate.kind === mutation.kind && candidate.resourceId === mutation.resourceId && candidate.queueOrder > mutation.queueOrder)
}

function reconcileSharedTaskCache(value: unknown, mutation: PendingMutation, authoritative: ProjectTask | null, projectId: string): unknown {
  const snapshot = value as { tasks?: Task[] }
  if (!Array.isArray(snapshot?.tasks)) return value
  const existing = snapshot.tasks.find(task => task.id === mutation.resourceId)
  if (!authoritative) return { ...snapshot, tasks: snapshot.tasks.filter(task => task.id !== mutation.resourceId) }
  if (!existing && mutation.operation !== 'create') return value

  const sibling = snapshot.tasks.find(task => task.project_id === projectId)
  const assigneeName = authoritative.assigned_to
    ? authoritative.profiles?.id === authoritative.assigned_to
      ? authoritative.profiles.full_name || authoritative.profiles.email
      : existing?.assigned_to === authoritative.assigned_to ? existing.assigneeName ?? null : null
    : null
  const task: Task = {
    id: authoritative.id,
    project_id: projectId,
    title: authoritative.title,
    description: authoritative.description,
    status: authoritative.status,
    priority: authoritative.priority,
    due_date: authoritative.due_date,
    assigned_to: authoritative.assigned_to,
    created_by: authoritative.created_by ?? existing?.created_by ?? '',
    course: existing?.course ?? null,
    section_id: existing?.section_id ?? null,
    created_at: existing?.created_at ?? new Date(mutation.createdAt).toISOString(),
    updated_at: authoritative.updated_at,
    assigneeName,
    projectSectionId: existing?.projectSectionId ?? sibling?.projectSectionId ?? null,
  }
  return {
    ...snapshot,
    tasks: existing
      ? snapshot.tasks.map(current => current.id === task.id ? task : current)
      : [task, ...snapshot.tasks],
  }
}

async function reconcileTask(store: OfflineStore, accountId: string, mutation: PendingMutation, authoritative: ProjectTask | null) {
  const projectId = (mutation.payload as { projectId: string }).projectId
  const workspaceKey = mutation.resourceKey ?? resourceKey(projectId)
  const related = ['student', 'instructor', 'admin'].map(role => ({
    resourceKey: `tasks:all:${role}`,
    update: (value: unknown) => reconcileSharedTaskCache(value, mutation, authoritative, projectId),
  }))
  const cached = await store.loadResource<ProjectWorkspaceOfflineSnapshot>(accountId, workspaceKey)
  if (!cached) return store.saveResourceAndRemoveMutation(accountId, workspaceKey, undefined, mutation.id, related)
  const prior = cached.value.tasks.find(task => task.id === mutation.resourceId)
  const local = authoritative ? taskWithPresentation(authoritative, prior) : null
  const later = await laterPendingProjectMutations(store, accountId, mutation)
  const snapshot = later.reduce(
    applyProjectMutationOverlay,
    replaceTask(cached.value, mutation.resourceId, local),
  )
  await store.saveResourceAndRemoveMutation(accountId, workspaceKey, snapshot, mutation.id, related)
}

async function reconcileComment(store: OfflineStore, accountId: string, mutation: PendingMutation, authoritative: ProjectComment | null) {
  if (!mutation.resourceKey) return store.removeMutation(accountId, mutation.id)
  const cached = await store.loadResource<ProjectWorkspaceOfflineSnapshot>(accountId, mutation.resourceKey)
  if (!cached) return store.removeMutation(accountId, mutation.id)
  const prior = cached.value.comments.find(comment => comment.id === mutation.resourceId)
  const local = authoritative ? commentWithPresentation(authoritative, prior) : null
  const later = await laterPendingProjectMutations(store, accountId, mutation)
  const snapshot = later.reduce(
    applyProjectMutationOverlay,
    replaceComment(cached.value, mutation.resourceId, local),
  )
  await store.saveResourceAndRemoveMutation(accountId, mutation.resourceKey, snapshot, mutation.id)
}

export async function syncProjectMutation({ accountId, mutation, store = offlineStore, client = projectMutationSyncClient }: SyncedProjectMutation) {
  if (mutation.kind === 'project-task') {
    const payload = mutation.payload as { projectId: string; updates?: Partial<ProjectTask>; task?: ProjectTask; actorId: string | null }
    let authoritative: ProjectTask | null = null
    if (mutation.operation === 'create') {
      const response = await requireClient<(projectId: string, task: ProjectTask) => Promise<CommandResult<ProjectTask>>>(client, 'insertTask').call(client, payload.projectId, payload.task!)
      if (response.error) throw response.error
      if (!response.data) throw new Error('Project task could not be created.')
      authoritative = response.data
    } else if (mutation.operation === 'update' || mutation.operation === 'status') {
      const response = await requireClient<(taskId: string, updates: Partial<ProjectTask>, baseUpdatedAt: string | null | undefined) => Promise<CommandResult<ProjectTask>>>(client, 'updateTask').call(client, mutation.resourceId, payload.updates!, mutation.baseUpdatedAt)
      if (response.error) throw response.error
      if (!response.data) throw new Error('Project task changed or was deleted before this update could sync.')
      authoritative = response.data
    } else if (mutation.operation === 'delete') {
      const response = await requireClient<(taskId: string, baseUpdatedAt: string | null | undefined) => Promise<CommandResult<unknown>>>(client, 'deleteTask').call(client, mutation.resourceId, mutation.baseUpdatedAt)
      if (response.error) throw response.error
      // A missing DELETE result can mean an earlier attempt succeeded, but RLS
      // can also hide a row after access is revoked. Do not claim success.
      if (!response.data) throw new Error('Project task deletion could not be confirmed. It may already be deleted or your access may have changed.')
    } else throw new Error(`Unsupported project task operation: ${mutation.operation}`)

    if (authoritative?.updated_at) await rebaseLaterMutations(store, accountId, mutation, authoritative.updated_at)
    const activity = authoritative && activityForTask(mutation, authoritative)
    if (activity) await recordActivity(client, activity)
    await reconcileTask(store, accountId, mutation, authoritative)
    return
  }

  if (mutation.kind === 'project-comment') {
    const payload = mutation.payload as { projectId: string; comment?: ProjectComment; body?: string; actorId: string }
    let authoritative: ProjectComment | null = null
    if (mutation.operation === 'create') {
      const response = await requireClient<(projectId: string, comment: ProjectComment) => Promise<CommandResult<ProjectComment>>>(client, 'insertComment').call(client, payload.projectId, payload.comment!)
      if (response.error) throw response.error
      if (!response.data) throw new Error('Project comment could not be created.')
      authoritative = response.data
    } else if (mutation.operation === 'update') {
      const response = await requireClient<(commentId: string, body: string, baseUpdatedAt: string | null | undefined) => Promise<CommandResult<ProjectComment>>>(client, 'updateComment').call(client, mutation.resourceId, payload.body!, mutation.baseUpdatedAt)
      if (response.error) throw response.error
      if (!response.data) throw new Error('Project comment changed or was deleted before this update could sync.')
      authoritative = response.data
    } else if (mutation.operation === 'delete') {
      const response = await requireClient<(commentId: string, baseUpdatedAt: string | null | undefined) => Promise<CommandResult<unknown>>>(client, 'deleteComment').call(client, mutation.resourceId, mutation.baseUpdatedAt)
      if (response.error) throw response.error
      if (!response.data) throw new Error('Project comment deletion could not be confirmed. It may already be deleted or your access may have changed.')
    } else throw new Error(`Unsupported project comment operation: ${mutation.operation}`)

    if (authoritative?.updated_at) await rebaseLaterMutations(store, accountId, mutation, authoritative.updated_at)
    if (authoritative && mutation.operation === 'create') await recordActivity(client, {
      projectId: payload.projectId, actorId: payload.actorId, action: 'commented', summary: 'posted a project comment', mutationId: mutation.id,
    })
    await reconcileComment(store, accountId, mutation, authoritative)
    return
  }

  throw new Error(`Unsupported project mutation kind: ${mutation.kind}`)
}

export async function markProjectMutationNeedsAttention(store: OfflineStore, accountId: string, mutation: PendingMutation, lastError: string) {
  if (!mutation.resourceKey) return store.updateMutation(accountId, mutation.id, { state: 'needs-attention', lastError })
  const cached = await store.loadResource<ProjectWorkspaceOfflineSnapshot>(accountId, mutation.resourceKey)
  if (!cached) return store.updateMutation(accountId, mutation.id, { state: 'needs-attention', lastError })
  const value = mutation.kind === 'project-task'
    ? replaceTask(cached.value, mutation.resourceId, (() => {
      const task = cached.value.tasks.find(item => item.id === mutation.resourceId)
      if (mutation.operation === 'delete') {
        const payload = mutation.payload as { previousTask?: ProjectTaskPayload }
        return taskNeedingAttention(payload.previousTask, task)
      }
      return task ? { ...task, offlineMutationState: 'needs-attention' as const } : null
    })())
    : replaceComment(cached.value, mutation.resourceId, (() => {
      const comment = cached.value.comments.find(item => item.id === mutation.resourceId)
      if (mutation.operation === 'delete') {
        const payload = mutation.payload as { previousComment?: ProjectCommentPayload }
        return commentNeedingAttention(payload.previousComment, comment)
      }
      return comment ? { ...comment, offlineMutationState: 'needs-attention' as const } : null
    })())
  return store.saveResourceAndUpdateMutation(accountId, mutation.resourceKey, value, mutation.id, { state: 'needs-attention', lastError })
}

async function rejectedProjectMutation(store: OfflineStore, accountId: string, mutationId: string) {
  const rejected = await store.listMutations(accountId, 'needs-attention')
  return rejected.find(mutation => mutation.id === mutationId && isProjectMutation(mutation))
}

export async function refreshRejectedProjectMutation(
  accountId: string,
  mutationId: string,
  { store = offlineStore, client = projectMutationSyncClient }: { store?: OfflineStore; client?: ProjectMutationSyncClient } = {},
): Promise<boolean> {
  const mutation = await rejectedProjectMutation(store, accountId, mutationId)
  if (!mutation) return false
  if (mutation.kind === 'project-task') {
    const getTask = client.getTask
    if (!getTask) return false
    const { data, error } = await getTask.call(client, mutation.resourceId)
    if (error || !data) return false
    if (data?.updated_at) await rebaseLaterMutations(store, accountId, mutation, data.updated_at)
    await reconcileTask(store, accountId, mutation, data)
    return true
  }
  const getComment = client.getComment
  if (!getComment) return false
  const { data, error } = await getComment.call(client, mutation.resourceId)
  if (error || !data) return false
  if (data?.updated_at) await rebaseLaterMutations(store, accountId, mutation, data.updated_at)
  await reconcileComment(store, accountId, mutation, data)
  return true
}

export async function retryRejectedProjectMutation(
  accountId: string,
  mutationId: string,
  { store = offlineStore }: { store?: OfflineStore } = {},
): Promise<boolean> {
  const mutation = await rejectedProjectMutation(store, accountId, mutationId)
  if (!mutation || isStaleProjectMutation(mutation)) return false
  if (!mutation.resourceKey) {
    await store.updateMutation(accountId, mutation.id, { state: 'pending', lastError: undefined })
    return true
  }
  const cached = await store.loadResource<ProjectWorkspaceOfflineSnapshot>(accountId, mutation.resourceKey)
  if (!cached) {
    await store.updateMutation(accountId, mutation.id, { state: 'pending', lastError: undefined })
    return true
  }
  const value = mutation.kind === 'project-task'
    ? replaceTask(cached.value, mutation.resourceId, (() => {
      const task = cached.value.tasks.find(item => item.id === mutation.resourceId)
      return task ? pendingTask(task) : null
    })())
    : replaceComment(cached.value, mutation.resourceId, (() => {
      const comment = cached.value.comments.find(item => item.id === mutation.resourceId)
      return comment ? pendingComment(comment) : null
    })())
  await store.saveResourceAndUpdateMutation(accountId, mutation.resourceKey, value, mutation.id, { state: 'pending', lastError: undefined })
  return true
}

function withoutOfflineState<T extends ProjectTask | ProjectComment>(record: T): T {
  const next = { ...record }
  delete next.offlineMutationState
  return next
}

export async function discardRejectedProjectMutation(
  accountId: string,
  mutationId: string,
  { store = offlineStore }: { store?: OfflineStore } = {},
): Promise<boolean> {
  const mutation = await rejectedProjectMutation(store, accountId, mutationId)
  if (!mutation) return false
  const later = await laterProjectMutations(store, accountId, mutation)
  const removals = mutation.operation === 'create' ? [mutation.id, ...later.map(candidate => candidate.id)] : [mutation.id]
  if (!mutation.resourceKey) {
    await Promise.all(removals.map(id => store.removeMutation(accountId, id)))
    return true
  }
  const cached = await store.loadResource<ProjectWorkspaceOfflineSnapshot>(accountId, mutation.resourceKey)
  if (!cached) {
    await Promise.all(removals.map(id => store.removeMutation(accountId, id)))
    return true
  }

  if (mutation.kind === 'project-task') {
    const payload = mutation.payload as { previousTask?: ProjectTask }
    const replacement = mutation.operation === 'create' ? null : payload.previousTask ? withoutOfflineState(payload.previousTask) : null
    if (replacement?.updated_at) {
      await Promise.all(later.filter(candidate => candidate.state === 'pending').map(candidate => store.updateMutation(accountId, candidate.id, { baseUpdatedAt: replacement.updated_at })))
    }
    const base = replaceTask(cached.value, mutation.resourceId, replacement)
    const value = mutation.operation === 'create' ? base : later.reduce(applyProjectMutationOverlay, base)
    await store.saveResourceAndRemoveMutation(accountId, mutation.resourceKey, value, removals)
    return true
  }

  const payload = mutation.payload as { previousComment?: ProjectComment }
  const replacement = mutation.operation === 'create' ? null : payload.previousComment ? withoutOfflineState(payload.previousComment) : null
  if (replacement?.updated_at) {
    await Promise.all(later.filter(candidate => candidate.state === 'pending').map(candidate => store.updateMutation(accountId, candidate.id, { baseUpdatedAt: replacement.updated_at })))
  }
  const base = replaceComment(cached.value, mutation.resourceId, replacement)
  const value = mutation.operation === 'create' ? base : later.reduce(applyProjectMutationOverlay, base)
  await store.saveResourceAndRemoveMutation(accountId, mutation.resourceKey, value, removals)
  return true
}
