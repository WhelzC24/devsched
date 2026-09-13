import { taskDisplayStatus } from '../tasks/studentTaskState'
export type InstitutionEvent = {
  id: number
  title: string
  event_date: string
  event_type: string
  description: string | null
  start_time: string | null
  end_time: string | null
  location: string | null
}

export type DashboardScheduleItem = {
  time: string
  title: string
  location: string
  type: string
  color: 'rose' | 'amber' | 'emerald'
}

type NavigableTask = {
  status: string
  effectiveStatus?: string
  project_id?: string | null
  section_id?: string | null
}

export function isOpenTask(task: NavigableTask) {
  return taskDisplayStatus(task) !== 'completed' && taskDisplayStatus(task) !== 'cancelled'
}

export function daysFromToday(value: string | null) {
  if (!value) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(value)
  due.setHours(0, 0, 0, 0)
  return Math.round((due.getTime() - today.getTime()) / 86_400_000)
}

export function taskAction(task: NavigableTask, search: string) {
  if (task.project_id) return { label: 'Open Project', href: `/projects/${task.project_id}${search}` }
  if (task.section_id) return { label: 'Open Course', href: `/courses/${task.section_id}${search}` }
  return { label: 'Open Task', href: `/tasks${search}` }
}
