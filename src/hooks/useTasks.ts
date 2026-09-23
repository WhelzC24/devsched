import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import useAuth from './useAuth'
import { useRealtimeRefresh } from './useRealtimeRefresh'
import { deriveStudentTaskState, type StudentTaskView, type SubmissionState } from '../features/tasks/studentTaskState'
import { getProfiles, profileName } from '../lib/profilePii'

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
  projectCreatedBy?: string | null
}

type TasksState = {
  loading: boolean
  tasks: StudentTaskView[]
  error: string | null
  createTask: (title: string, options?: TaskCreateOptions) => Promise<Task>
  updateTask: (id: string, updates: TaskUpdateInput) => Promise<Task>
  deleteTask: (id: string) => Promise<void>
  refresh: () => Promise<void>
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

export default function useTasks(projectId?: string): TasksState {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id
  const role = user?.role
  const scope = `${userId ?? ''}:${role ?? ''}:${projectId ?? ''}`
  const [loadedScope, setLoadedScope] = useState<string | null>(null)
  const requestVersion = useRef(0)
  const activeScope = useRef<string | null>(null)
  const mutations = useRef(new Map<string, number>())
  const [submissions, setSubmissions] = useState<Record<string, SubmissionState>>({})
  const [loading, setLoading] = useState(true)
  const [tasks, setTasks] = useState<Task[]>([])
  const [error, setError] = useState<string | null>(null)

  const fetchTasks = useCallback(async () => {
    if (authLoading || !userId || activeScope.current !== scope) return
    const version = ++requestVersion.current
    try {
      let query = supabase
        .from('tasks')
        .select('*')
        .order('created_at', { ascending: false })

      if (projectId) query = query.eq('project_id', projectId)

      const { data, error } = await query
      if (error) throw error

      const rows = (data || []) as Task[]
      const projectIds = [...new Set(rows.map(task => task.project_id).filter((id): id is string => Boolean(id)))]
      const projectDetails = new Map<string, { sectionId: string | null; createdBy: string }>()
      if (projectIds.length > 0) {
        const result = await supabase.from('projects').select('id,section_id,created_by').in('id', projectIds)
        if (result.error) throw result.error
        for (const project of result.data ?? []) projectDetails.set(project.id, { sectionId: project.section_id, createdBy: project.created_by })
      }
      const profilesById = await getProfiles(rows.map(task => task.assigned_to))
      const enrichedRows = rows.map(task => ({
        ...task,
        assigneeName: task.assigned_to ? profileName(profilesById.get(task.assigned_to), 'Unknown assignee') : null,
        projectSectionId: task.project_id ? projectDetails.get(task.project_id)?.sectionId ?? null : null,
        projectCreatedBy: task.project_id ? projectDetails.get(task.project_id)?.createdBy ?? null : null,
      }))
      const ownSubmissions: Record<string, SubmissionState> = {}
      if (role === 'student') {
        const ids = rows.filter(t => t.section_id && !t.project_id).map(t => t.id)
        for (let start = 0; start < ids.length; start += 100) {
          const result = await supabase.from('assignment_submissions').select('task_id,status').eq('student_id', userId).in('task_id', ids.slice(start, start + 100))
          if (result.error) throw result.error
          for (const row of result.data ?? []) ownSubmissions[row.task_id] = row.status as SubmissionState
        }
      }
      if (version !== requestVersion.current) return
      setSubmissions(ownSubmissions)
      setTasks(enrichedRows)
      setError(null)
    } catch (err) {
      if (version !== requestVersion.current) return
      setError((err as Error).message)
      setTasks([])
    } finally {
      if (version === requestVersion.current) { setLoading(false); setLoadedScope(scope) }
    }
  }, [projectId, userId, role, authLoading, scope])

  useEffect(() => {
    activeScope.current = scope
    void Promise.resolve().then(fetchTasks)
    const refresh = () => { void fetchTasks() }
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    const invalidateRequests = () => { requestVersion.current++ }
    return () => {
      activeScope.current = null
      invalidateRequests()
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [fetchTasks, scope])

  const subscriptions = useMemo(() => [
    { table: 'tasks', ...(projectId ? { filter: `project_id=eq.${projectId}` } : {}) },
    ...(role === 'student' && userId ? [{ table: 'assignment_submissions', filter: `student_id=eq.${userId}` }] : []),
  ], [projectId, role, userId])
  useRealtimeRefresh({ channelName: `task-list:${scope}`, enabled: Boolean(userId) && !authLoading, subscriptions, onRefresh: fetchTasks })

  const createTask = async (title: string, options?: TaskCreateOptions) => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (activeScope.current !== scope || session?.user.id !== userId) throw new Error('Your session changed. Reload and try again.')
      const createdBy = options?.createdBy ?? session?.user.id

      const { data, error } = await supabase
        .from('tasks')
        .insert(mapCreateOptions(title, { ...options, createdBy }))
        .select()
        .single()

      if (error) throw error

      const newTask = data as Task
      if (activeScope.current === scope) {
        requestVersion.current++
        setTasks(current => [newTask, ...current.filter(t => t.id !== newTask.id)])
        setError(null)
        void fetchTasks()
      }
      return newTask
    } catch (err) {
      if (activeScope.current === scope) setError((err as Error).message)
      throw err
    }
  }

  /**
   * Applies `updates` locally before the write lands, then reconciles with the row the server
   * returns. Without this the UI only moved after a full round-trip, so dragging a card between
   * kanban columns visibly lagged — the calendar felt instant purely because it already did this.
   * The pre-write snapshot is restored if the write fails, so a rejected update never leaves the
   * board showing a change the database refused.
   */
  const updateTask = async (id: string, updates: TaskUpdateInput) => {
    if (activeScope.current !== scope) throw new Error('Your session changed. Reload and try again.')
    const mutation = (mutations.current.get(id) ?? 0) + 1
    mutations.current.set(id, mutation)
    requestVersion.current++
    const previous = tasks.find(t => t.id === id)
    setTasks(current => current.map(t => t.id === id ? { ...t, ...updates } as Task : t))

    try {
      const { data, error } = await supabase
        .from('tasks')
        .update(updates)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error

      // Reconcile: the server row is authoritative (it carries updated_at and any trigger output).
      const updated = data as Task
      if (activeScope.current === scope && mutations.current.get(id) === mutation) {
        requestVersion.current++
        setTasks(current => current.map(t => t.id === id ? updated : t))
        setError(null)
        void fetchTasks()
      }
      return updated
    } catch (err) {
      if (activeScope.current === scope && mutations.current.get(id) === mutation) {
        if (previous) setTasks(current => current.map(t => t.id === id ? previous : t))
        setError((err as Error).message)
      }
      throw err
    }
  }

  const deleteTask = async (id: string) => {
    if (activeScope.current !== scope) throw new Error('Your session changed. Reload and try again.')
    try {
      const { error } = await supabase.from('tasks').delete().eq('id', id).select('id').single()
      if (error) throw error
      if (activeScope.current === scope) {
        requestVersion.current++
        setTasks(current => current.filter(t => t.id !== id))
        setError(null)
        void fetchTasks()
      }
    } catch (err) {
      if (activeScope.current === scope) setError((err as Error).message)
      throw err
    }
  }

  const visibleTasks = loadedScope === scope && userId ? tasks.map(task => ({ ...task, ...deriveStudentTaskState(task, submissions[task.id] ?? null) })) : []
  return { loading: authLoading || (Boolean(userId) && (loading || loadedScope !== scope)), tasks: visibleTasks, error: loadedScope === scope ? error : null, createTask, updateTask, deleteTask, refresh: fetchTasks }
}
