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
