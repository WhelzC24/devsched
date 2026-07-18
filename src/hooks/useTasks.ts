import { useEffect, useState } from 'react'
import { TasksRepository } from '../lib/repositories/tasks'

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
  createTask: (title: string, options?: any) => Promise<Task>
  updateTask: (id: string, updates: any) => Promise<Task>
  deleteTask: (id: string) => Promise<void>
}

function mapRow(row: any): Task {
  return {
    id: row.id,
    project_id: row.projectId,
    title: row.title,
    description: row.description,
    status: row.status as TaskStatus,
    priority: row.priority as TaskPriority,
    due_date: row.dueDate,
    assigned_to: row.assignedTo,
    created_by: row.createdBy,
    course: row.course,
    section_id: row.sectionId,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export default function useTasks(projectId?: string): TasksState {
  const [loading, setLoading] = useState(true)
  const [tasks, setTasks] = useState<Task[]>([])
  const [error, setError] = useState<string | null>(null)

  const fetchTasks = async () => {
    try {
      setLoading(true)
      const rows = projectId
        ? await TasksRepository.findByProject(projectId)
        : await TasksRepository.findAll()
      setTasks(rows.map(mapRow))
      setError(null)
    } catch (err) {
      setError((err as Error).message)
      setTasks([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTasks()
  }, [projectId])

  const createTask = async (title: string, options?: any) => {
    try {
      const newTask = await TasksRepository.create({
        title,
        description: options?.description,
        priority: options?.priority || 'medium',
        dueDate: options?.dueDate,
        projectId: options?.projectId,
        assignedTo: options?.assignedTo,
        course: options?.course,
        createdBy: options?.createdBy,
        status: 'todo',
      })
      setTasks([mapRow(newTask), ...tasks])
      return mapRow(newTask)
    } catch (err) {
      setError((err as Error).message)
      throw err
    }
  }

  const updateTask = async (id: string, updates: any) => {
    try {
      const updated = await TasksRepository.update(id, updates)
      setTasks(tasks.map(t => t.id === id ? mapRow(updated) : t))
      return mapRow(updated)
    } catch (err) {
      setError((err as Error).message)
      throw err
    }
  }

  const deleteTask = async (id: string) => {
    try {
      await TasksRepository.delete(id)
      setTasks(tasks.filter(t => t.id !== id))
    } catch (err) {
      setError((err as Error).message)
      throw err
    }
  }

  return { loading, tasks, error, createTask, updateTask, deleteTask }
}
