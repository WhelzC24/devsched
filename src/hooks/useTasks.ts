import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import useAuth from './useAuth'
import { useRealtimeRefresh } from './useRealtimeRefresh'
import { useOfflineResource } from './useOfflineResource'
import { deriveStudentTaskState, type StudentTaskView, type SubmissionState } from '../features/tasks/studentTaskState'
import { getProfiles, profileName } from '../lib/profilePii'
import type { PendingMutation } from '../lib/offline/offlineStore'
import type { ProjectTask } from '../features/projects/projectWorkspaceTypes'
import {
  queuePersonalTaskCreate,
  queuePersonalTaskDelete,
  queuePersonalTaskUpdate,
  publishPersonalTaskDraft,
  discardPersonalTaskDraft,
} from '../features/tasks/offlineTaskCommands'

export type TaskStatus = 'todo' | 'in_progress' | 'under_review' | 'completed' | 'cancelled'
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical'

export type Task = {
  id: string
  project_id: string | null
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  due_date: string | null
  assigned_to: string | null
  created_by: string
  course: string | null
  section_id: string | null
  created_at: string
  updated_at: string
  /** Presentation only; never included in database writes. */
  effectiveStatus?: TaskStatus
  submissionStatus?: SubmissionState | null
  assigneeName?: string | null
  projectSectionId?: string | null
  offlineMutationState?: 'pending' | 'pending-delete' | 'needs-attention' | 'draft'
  /** Cache-only provenance for the server revision returned by a local write. */
  confirmedLocalRevision?: { previousRevision: string; serverRevision: string }
}

type TasksState = {
  loading: boolean
  tasks: StudentTaskView[]
  error: string | null
  createTask: (title: string, options?: TaskCreateOptions) => Promise<Task>
  updateTask: (id: string, updates: TaskUpdateInput) => Promise<Task>
  deleteTask: (id: string) => Promise<void>
  publishDraft: (id: string) => Promise<void>
  discardDraft: (id: string) => Promise<void>
  refresh: () => Promise<void>
}

type TaskSnapshot = {
  tasks: Task[]
  submissions: Record<string, SubmissionState>
}

type TaskCreateOptions = {
  description?: string | null
  status?: TaskStatus
  priority?: TaskPriority
  dueDate?: string | null
  projectId?: string | null
  sectionId?: string | null
  assignedTo?: string | null
  course?: string | null
  createdBy?: string
}

export type TaskUpdateInput = Partial<{
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  due_date: string | null
  project_id: string | null
  assigned_to: string | null
  course: string | null
  section_id: string | null
}>

function mapCreateOptions(title: string, options?: TaskCreateOptions) {
  return {
    title,
    description: options?.description,
    priority: options?.priority || 'medium',
    due_date: options?.dueDate,
    project_id: options?.projectId,
    section_id: options?.sectionId,
    assigned_to: options?.assignedTo,
    course: options?.course,
    created_by: options?.createdBy,
    status: options?.status || 'todo' as TaskStatus,
  }
}

function projectTaskFromMutation(
  projectTask: ProjectTask,
  projectId: string,
  mutation: PendingMutation,
  tasks: Task[],
): Task {
  const sibling = tasks.find(task => task.project_id === projectId)
  return {
    id: projectTask.id,
    project_id: projectId,
    title: projectTask.title,
    description: projectTask.description,
    status: projectTask.status,
    priority: projectTask.priority,
    due_date: projectTask.due_date,
    assigned_to: projectTask.assigned_to,
    created_by: projectTask.created_by ?? '',
    course: null,
    section_id: null,
    created_at: new Date(mutation.createdAt).toISOString(),
    updated_at: projectTask.updated_at,
    assigneeName: null,
    projectSectionId: sibling?.projectSectionId ?? null,
  }
}

function mergePendingPersonalTaskSnapshot(
  fresh: TaskSnapshot,
  mutations: PendingMutation[],
  cached?: TaskSnapshot,
  projectId?: string,
): TaskSnapshot {
  const pending = mutations.filter(mutation => (
    mutation.state === 'pending' || mutation.state === 'syncing' || mutation.state === 'needs-attention'
  ))
  const personal = pending.filter(mutation => mutation.kind === 'personal-task')
  const pendingDeleteIds = new Set(personal
    .filter(mutation => mutation.operation === 'delete' && mutation.state !== 'needs-attention')
    .map(mutation => mutation.resourceId))
  const needsAttentionIds = new Set(personal
    .filter(mutation => mutation.state === 'needs-attention')
    .map(mutation => mutation.resourceId))
  const localIds = new Set(personal.map(mutation => mutation.resourceId))
  const localById = new Map((cached?.tasks ?? [])
    .filter(task => (task.offlineMutationState === 'draft' || localIds.has(task.id)) && !pendingDeleteIds.has(task.id))
    .map(task => [task.id, task]))
  const confirmedRevisions = new Map((cached?.tasks ?? [])
    .filter(task => task.confirmedLocalRevision)
    .map(task => [task.id, task.confirmedLocalRevision]))

  let tasks = fresh.tasks
    .filter(task => !pendingDeleteIds.has(task.id))
    .map(task => {
      const confirmation = confirmedRevisions.get(task.id)
      return confirmation?.serverRevision === task.updated_at
        ? { ...task, confirmedLocalRevision: confirmation }
        : task
    })
    .map(task => localById.get(task.id)
      ?? (needsAttentionIds.has(task.id) ? { ...task, offlineMutationState: 'needs-attention' as const } : task))
  for (const task of localById.values()) {
    if (!tasks.some(current => current.id === task.id)) tasks.unshift(task)
  }

  for (const mutation of personal) {
    const index = tasks.findIndex(task => task.id === mutation.resourceId)
    const existing = index >= 0 ? tasks[index] : undefined
    const state = mutation.state === 'needs-attention' ? 'needs-attention' as const : 'pending' as const
    if (mutation.operation === 'delete') {
      if (state !== 'needs-attention') {
        tasks = tasks.filter(task => task.id !== mutation.resourceId)
      } else {
        const restored = existing ?? (mutation.payload as { task?: Task }).task
        if (restored) tasks = [
          ...tasks.filter(task => task.id !== mutation.resourceId),
          { ...restored, offlineMutationState: state },
        ]
      }
      continue
    }

    const payload = mutation.payload as { task?: Task; updates?: TaskUpdateInput; previousTask?: Task }
    const base = existing ?? payload.task ?? payload.previousTask
    if (!base) continue
    const task = { ...base, ...(payload.task ?? payload.updates ?? {}), offlineMutationState: state }
    tasks = index >= 0
      ? tasks.map(current => current.id === mutation.resourceId ? task : current)
      : [task, ...tasks]
  }

  for (const mutation of pending) {
    if (mutation.kind !== 'project-task') continue
    const payload = mutation.payload as {
      projectId: string
      task?: ProjectTask
      updates?: Partial<ProjectTask>
      previousTask?: ProjectTask
    }
    if (projectId && payload.projectId !== projectId) continue
    const index = tasks.findIndex(task => task.id === mutation.resourceId)
    const existing = index >= 0 ? tasks[index] : undefined
    const saved = cached?.tasks.find(task => task.id === mutation.resourceId)
    const state = mutation.state === 'needs-attention' ? 'needs-attention' as const : 'pending' as const

    if (mutation.operation === 'delete') {
      if (state !== 'needs-attention') {
        tasks = tasks.filter(task => task.id !== mutation.resourceId)
        continue
      }
      const restored = existing ?? saved ?? (payload.previousTask
        ? projectTaskFromMutation(payload.previousTask, payload.projectId, mutation, tasks)
        : undefined)
      if (restored) tasks = [ ...tasks.filter(task => task.id !== mutation.resourceId), { ...restored, offlineMutationState: state } ]
      continue
    }

    if (mutation.operation === 'create') {
      if (!payload.task) continue
      const task = existing ?? projectTaskFromMutation(payload.task, payload.projectId, mutation, tasks)
      tasks = [ { ...task, offlineMutationState: state }, ...tasks.filter(item => item.id !== mutation.resourceId) ]
      continue
    }

    const base = existing ?? saved ?? (payload.previousTask
      ? projectTaskFromMutation(payload.previousTask, payload.projectId, mutation, tasks)
      : undefined)
    if (!base) continue
    const updates = (payload.updates ?? {}) as Partial<Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'due_date' | 'assigned_to'>>
    const task = {
      ...base,
      ...updates,
      assigneeName: updates.assigned_to === undefined ? base.assigneeName : null,
      offlineMutationState: state,
    }
    tasks = index >= 0
      ? tasks.map(item => item.id === mutation.resourceId ? task : item)
      : [task, ...tasks]
  }

  return { ...fresh, tasks }
}

function notifyOfflineMutationQueued() {
  window.dispatchEvent(new Event('devsched-offline-mutation-enqueued'))
}

export default function useTasks(projectId?: string, { includeLocalDrafts = false, academicOnly = false }: { includeLocalDrafts?: boolean; academicOnly?: boolean } = {}): TasksState {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id
  const role = user?.role
  const scope = `${userId ?? ''}:${role ?? ''}:${projectId ?? ''}`
  const resourceKey = `tasks:${projectId ?? 'all'}:${role ?? 'unknown'}`
  const [loadedScope, setLoadedScope] = useState<string | null>(null)
  const requestVersion = useRef(0)
  const activeScope = useRef<string | null>(null)
  const mutations = useRef(new Map<string, number>())
  const [submissions, setSubmissions] = useState<Record<string, SubmissionState>>({})
  const [tasks, setTasks] = useState<Task[]>([])
  const [error, setError] = useState<string | null>(null)

  const loadTasks = useCallback(async (): Promise<TaskSnapshot> => {
    if (!userId) return { tasks: [], submissions: {} }

    let query = supabase
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false })

    if (projectId) query = query.eq('project_id', projectId)

    const { data, error: queryError } = await query
    if (queryError) throw queryError

    const rows = (data || []) as Task[]
    const projectIds = [...new Set(rows.map(task => task.project_id).filter((id): id is string => Boolean(id)))]
    const projectDetails = new Map<string, string | null>()
    if (projectIds.length > 0) {
      const result = await supabase.from('projects').select('id,section_id').in('id', projectIds)
      if (result.error) throw result.error
      for (const project of result.data ?? []) projectDetails.set(project.id, project.section_id)
    }

    const profilesById = await getProfiles(rows.map(task => task.assigned_to))
    const enrichedTasks = rows.map(task => ({
      ...task,
      assigneeName: task.assigned_to ? profileName(profilesById.get(task.assigned_to), 'Unknown assignee') : null,
      projectSectionId: task.project_id ? projectDetails.get(task.project_id) ?? null : null,
    }))

    const ownSubmissions: Record<string, SubmissionState> = {}
    if (role === 'student') {
      const ids = rows.filter(task => task.section_id && !task.project_id).map(task => task.id)
      for (let start = 0; start < ids.length; start += 100) {
        const result = await supabase
          .from('assignment_submissions')
          .select('task_id,status')
          .eq('student_id', userId)
          .in('task_id', ids.slice(start, start + 100))
        if (result.error) throw result.error
        for (const row of result.data ?? []) ownSubmissions[row.task_id] = row.status as SubmissionState
      }
    }

    return { tasks: enrichedTasks, submissions: ownSubmissions }
  }, [projectId, role, userId])

  const {
    data: snapshot,
    loading: resourceLoading,
    error: resourceError,
    refresh: refreshResource,
  } = useOfflineResource({
    accountId: userId,
    resourceKey,
    enabled: !authLoading && Boolean(userId),
    load: loadTasks,
    mergeFresh: (fresh, mutations, cached) => mergePendingPersonalTaskSnapshot(fresh, mutations, cached, projectId),
    offlineFallback: { tasks: [], submissions: {} },
    canLoadFresh: async () => {
      return navigator.onLine
    },
  })

  const fetchTasks = useCallback(async () => {
    await refreshResource()
  }, [refreshResource])

  useEffect(() => {
    activeScope.current = scope
    let active = true
    const versionRef = requestVersion
    queueMicrotask(() => {
      if (!active) return
      setLoadedScope(null)
      setTasks([])
      setSubmissions({})
      setError(null)
    })

    const refresh = () => { void fetchTasks() }
    window.addEventListener('devsched-offline-sync-updated', refresh)
    window.addEventListener('devsched-offline-sync-discarded', refresh)
    return () => {
      active = false
      activeScope.current = null
      versionRef.current++
      window.removeEventListener('devsched-offline-sync-updated', refresh)
      window.removeEventListener('devsched-offline-sync-discarded', refresh)
    }
  }, [fetchTasks, scope])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active || authLoading || !userId) return
      if (snapshot) {
        setTasks(snapshot.tasks)
        setSubmissions(snapshot.submissions)
        setLoadedScope(scope)
      } else if (!resourceLoading) {
        setTasks([])
        setSubmissions({})
        setLoadedScope(scope)
      }
      setError(resourceError?.message ?? null)
    })
    return () => { active = false }
  }, [authLoading, resourceError, resourceLoading, scope, snapshot, userId])

  const subscriptions = useMemo(() => [
    { table: 'tasks', ...(projectId ? { filter: `project_id=eq.${projectId}` } : {}) },
    ...(role === 'student' && userId ? [{ table: 'assignment_submissions', filter: `student_id=eq.${userId}` }] : []),
  ], [projectId, role, userId])
  useRealtimeRefresh({ channelName: `task-list:${scope}`, enabled: Boolean(userId) && !authLoading, subscriptions, onRefresh: fetchTasks })

  const createTask = async (title: string, options?: TaskCreateOptions) => {
    const isPersonalTask = options?.projectId == null && options?.sectionId == null
    if (isPersonalTask && userId && activeScope.current === scope) {
      try {
        const queued = await queuePersonalTaskCreate({
          accountId: userId,
          title,
          options: {
            description: options?.description,
            status: options?.status,
            priority: options?.priority,
            dueDate: options?.dueDate,
            course: options?.course,
          },
          persistence: {
            resourceKey,
            snapshot: (task: Task) => ({
              tasks: [task, ...tasks.filter(current => current.id !== task.id)],
              submissions,
            }),
          },
        })
        const nextTasks = [queued.task, ...tasks.filter(task => task.id !== queued.task.id)]
        setTasks(nextTasks)
        setError(null)
        notifyOfflineMutationQueued()
        void fetchTasks()
        return queued.task
      } catch (error) {
        if (!navigator.onLine) {
          setError((error as Error).message)
          throw error
        }
      }
    }

    try {
      if (!navigator.onLine) throw new Error('This task requires an internet connection.')
      const { data: { session } } = await supabase.auth.getSession()
      if (activeScope.current !== scope || session?.user.id !== userId) throw new Error('Your session changed. Reload and try again.')
      const createdBy = options?.createdBy ?? session?.user.id

      const { data, error: createError } = await supabase
        .from('tasks')
        .insert(mapCreateOptions(title, { ...options, createdBy }))
        .select()
        .single()

      if (createError) throw createError

      const newTask = data as Task
      if (activeScope.current === scope) {
        requestVersion.current++
        setTasks(current => [newTask, ...current.filter(task => task.id !== newTask.id)])
        setError(null)
        void fetchTasks()
      }
      return newTask
    } catch (err) {
      if (activeScope.current === scope) setError((err as Error).message)
      throw err
    }
  }

  const updateTask = async (id: string, updates: TaskUpdateInput) => {
    if (activeScope.current !== scope) throw new Error('Your session changed. Reload and try again.')
    const previous = tasks.find(task => task.id === id)
    if (previous?.offlineMutationState === 'draft') throw new Error('Create this local draft before editing the task.')
    if (userId && previous && !previous.project_id && !previous.section_id) {
      try {
        const queued = await queuePersonalTaskUpdate({
          accountId: userId,
          task: previous,
          updates,
          persistence: {
            resourceKey,
            snapshot: (task: Task) => ({
              tasks: tasks.map(current => current.id === id ? task : current),
              submissions,
            }),
          },
        })
        const nextTasks = tasks.map(task => task.id === id ? queued.task : task)
        setTasks(nextTasks)
        setError(null)
        notifyOfflineMutationQueued()
        void fetchTasks()
        return queued.task
      } catch (error) {
        if (!navigator.onLine) {
          setError((error as Error).message)
          throw error
        }
      }
    }
    if (!navigator.onLine) throw new Error('This task requires an internet connection.')
    const mutation = (mutations.current.get(id) ?? 0) + 1
    mutations.current.set(id, mutation)
    requestVersion.current++
    setTasks(current => current.map(task => task.id === id ? { ...task, ...updates } as Task : task))

    try {
      const { data, error: updateError } = await supabase
        .from('tasks')
        .update(updates)
        .eq('id', id)
        .select()
        .single()

      if (updateError) throw updateError

      const updated = data as Task
      if (activeScope.current === scope && mutations.current.get(id) === mutation) {
        requestVersion.current++
        setTasks(current => current.map(task => task.id === id ? updated : task))
        setError(null)
        void fetchTasks()
      }
      return updated
    } catch (err) {
      if (activeScope.current === scope && mutations.current.get(id) === mutation) {
        if (previous) setTasks(current => current.map(task => task.id === id ? previous : task))
        setError((err as Error).message)
      }
      throw err
    }
  }

  const deleteTask = async (id: string) => {
    if (activeScope.current !== scope) throw new Error('Your session changed. Reload and try again.')
    const previous = tasks.find(task => task.id === id)
    if (previous?.offlineMutationState === 'draft') throw new Error('Discard this local draft from its card instead.')
    try {
      if (userId && previous && !previous.project_id && !previous.section_id) {
        try {
          await queuePersonalTaskDelete({
            accountId: userId,
            task: previous,
            persistence: {
              resourceKey,
              snapshot: {
                tasks: tasks.filter(task => task.id !== id),
                submissions,
              },
            },
          })
          const nextTasks = tasks.filter(task => task.id !== id)
          setTasks(nextTasks)
          setError(null)
          notifyOfflineMutationQueued()
          void fetchTasks()
          return
        } catch (error) {
          if (!navigator.onLine) throw error
        }
      }
      if (!navigator.onLine) throw new Error('This task requires an internet connection.')
      const { error: deleteError } = await supabase.from('tasks').delete().eq('id', id).select('id').single()
      if (deleteError) throw deleteError
      if (activeScope.current === scope) {
        requestVersion.current++
        setTasks(current => current.filter(task => task.id !== id))
        setError(null)
        void fetchTasks()
      }
    } catch (err) {
      if (activeScope.current === scope) setError((err as Error).message)
      throw err
    }
  }

  const publishDraft = async (id: string) => {
    if (!userId || activeScope.current !== scope) throw new Error('Your session changed. Reload and try again.')
    const pending = await publishPersonalTaskDraft(userId, resourceKey, id)
    if (!pending) throw new Error('This local draft is no longer available.')
    setTasks(current => current.map(task => task.id === id ? pending : task))
    notifyOfflineMutationQueued()
    void fetchTasks()
  }

  const discardDraft = async (id: string) => {
    if (!userId || activeScope.current !== scope) throw new Error('Your session changed. Reload and try again.')
    const discarded = await discardPersonalTaskDraft(userId, resourceKey, id)
    if (!discarded) throw new Error('This local draft is no longer available.')
    setTasks(current => current.filter(task => task.id !== id))
    void fetchTasks()
  }

  const visibleTasks = loadedScope === scope && userId
    ? tasks.filter(task => (!academicOnly || task.project_id || task.section_id) && (includeLocalDrafts || task.offlineMutationState !== 'draft'))
      .map(task => ({ ...task, ...deriveStudentTaskState(task, submissions[task.id] ?? null) }))
    : []

  return {
    loading: authLoading || (Boolean(userId) && loadedScope !== scope),
    tasks: visibleTasks,
    error: loadedScope === scope ? error : null,
    createTask,
    updateTask,
    deleteTask,
    publishDraft,
    discardDraft,
    refresh: fetchTasks,
  }
}
