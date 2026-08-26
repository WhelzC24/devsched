import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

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
}

type TasksState = {
  loading: boolean
  tasks: Task[]
  error: string | null
  createTask: (title: string, options?: TaskCreateOptions) => Promise<Task>
  updateTask: (id: string, updates: TaskUpdateInput) => Promise<Task>
  deleteTask: (id: string) => Promise<void>
}

type TaskCreateOptions = {
  description?: string | null
  status?: TaskStatus
  priority?: TaskPriority
  dueDate?: string | null
  projectId?: string | null
  assignedTo?: string | null
  course?: string | null
  createdBy?: string
}

type TaskUpdateInput = Partial<{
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
    assigned_to: options?.assignedTo,
    course: options?.course,
    created_by: options?.createdBy,
    status: options?.status || 'todo' as TaskStatus,
  }
}

export default function useTasks(projectId?: string): TasksState {
  const [loading, setLoading] = useState(true)
  const [tasks, setTasks] = useState<Task[]>([])
  const [error, setError] = useState<string | null>(null)

  const fetchTasks = useCallback(async () => {
    try {
      let query = supabase
        .from('tasks')
        .select('*')
        .order('created_at', { ascending: false })

      if (projectId) query = query.eq('project_id', projectId)

      const { data, error } = await query
      if (error) throw error

      setTasks((data || []) as Task[])
      setError(null)
    } catch (err) {
      setError((err as Error).message)
      setTasks([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void Promise.resolve().then(fetchTasks)
  }, [fetchTasks])

  const createTask = async (title: string, options?: TaskCreateOptions) => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const createdBy = options?.createdBy ?? session?.user.id

      const { data, error } = await supabase
        .from('tasks')
        .insert(mapCreateOptions(title, { ...options, createdBy }))
        .select()
        .single()

      if (error) throw error

      const newTask = data as Task
      setTasks(current => [newTask, ...current])
      return newTask
    } catch (err) {
      setError((err as Error).message)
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
    const previous = tasks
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
      setTasks(current => current.map(t => t.id === id ? updated : t))
      return updated
    } catch (err) {
      setTasks(previous)
      setError((err as Error).message)
      throw err
    }
  }

  const deleteTask = async (id: string) => {
    try {
      const { error } = await supabase.from('tasks').delete().eq('id', id)
      if (error) throw error
      setTasks(current => current.filter(t => t.id !== id))
    } catch (err) {
      setError((err as Error).message)
      throw err
    }
  }

  return { loading, tasks, error, createTask, updateTask, deleteTask }
}
