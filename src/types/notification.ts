export type NotificationType =
  | 'task_assigned'
  | 'task_completed'
  | 'task_due_soon'
  | 'project_update'
  | 'new_enrollment'
  | 'new_event'
  | 'system_alert'
  | 'urgent_admin'
  | 'info'
  | 'emergency'
  | 'schedule_change'
  | 'announcement'
  | 'holiday'
  | 'broadcast'

export type Notification = {
  id: string
  user_id: string | null
  type: NotificationType
  title: string
  message: string
  link: string | null
  read: boolean
  created_at: string
  audience?: string | null
}
