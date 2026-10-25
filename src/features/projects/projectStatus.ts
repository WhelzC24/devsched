import type { PillColor } from '@/components/base/badges/pill'

export type ProjectHealthInput = {
  status: string | null
  archivedAt?: string | null
  dueDate: string | null
  submissionState?: 'in_progress' | 'submitted'
  tasks: { status: string | null; due_date: string | null }[]
}
export type ProjectStatus = {
  label: 'On Track' | 'At Risk' | 'Delayed' | 'All tasks closed' | 'Submitted' | 'No deadline' | 'Archived' | 'Inactive'
  color: Extract<PillColor, 'success' | 'warning' | 'error' | 'neutral'>
  reason: string
}
const DAY = 86_400_000
const MANILA_OFFSET = 8 * 60 * 60 * 1000
function deadline(value: string | null) {
  if (!value) return null
  const ms = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59.999+08:00` : value)
  return Number.isFinite(ms) ? ms : null
}
export function deriveProjectStatus(project: ProjectHealthInput, now = new Date()): ProjectStatus {
  if (project.archivedAt) return { label: 'Archived', color: 'neutral', reason: 'This project is archived.' }
  if (project.status === 'inactive') return { label: 'Inactive', color: 'neutral', reason: 'This project is inactive.' }
  if (project.submissionState === 'submitted') return { label: 'Submitted', color: 'success', reason: 'The student leader or owner submitted this project.' }
  const open = project.tasks.filter(t => t.status !== 'completed' && t.status !== 'cancelled')
  if (project.tasks.length > 0 && open.length === 0) return { label: 'All tasks closed', color: 'success', reason: 'No open tasks remain. Project submission is a separate student action.' }
  const deadlines = [deadline(project.dueDate), ...open.map(t => deadline(t.due_date))].filter((d): d is number => d !== null)
  if (deadlines.some(d => d < now.getTime())) return { label: 'Delayed', color: 'error', reason: 'The project or an open task is overdue.' }
  if (project.status === 'delayed') return { label: 'Delayed', color: 'error', reason: 'This project is explicitly marked delayed.' }
  if (project.status === 'at_risk') return { label: 'At Risk', color: 'warning', reason: 'This project is explicitly marked at risk.' }
  const today = Math.floor((now.getTime() + MANILA_OFFSET) / DAY)
  if (deadlines.some(d => Math.floor((d + MANILA_OFFSET) / DAY) - today <= 3)) return { label: 'At Risk', color: 'warning', reason: 'Open work is due within three days.' }
  if (!deadlines.length) return { label: 'No deadline', color: 'neutral', reason: 'No deadline is set for the project or open work.' }
  return { label: 'On Track', color: 'success', reason: 'No open work is overdue or due within three days.' }
}
