import { taskDisplayStatus } from '../tasks/studentTaskState'
import type { Task } from '../../hooks/useTasks'
import { format, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { taskContextLabel } from '../academic/taskContext'

type DashboardTodayTasksProps = { tasks: Task[]; loading: boolean; search: string }

export function DashboardTodayTasks({ tasks, loading, search }: DashboardTodayTasksProps) {
  const priorityColor: Record<string, PillColor> = { high: 'error', medium: 'warning', low: 'success' }
  return <Card className="h-100">
    <div className="d-flex align-items-center justify-content-between mb-4"><h3 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>Today's Tasks</h3><Link to={`/tasks${search}`} className="fw-medium text-decoration-none" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-accent)' }}>View All &rarr;</Link></div>
    <div className="d-flex flex-column gap-2">
      {tasks.slice(0, 5).map(task => <div key={task.id} className="d-flex align-items-center gap-3 rounded-3 px-3 py-2"><div className="d-flex flex-shrink-0 align-items-center justify-content-center rounded-circle" style={{ width: 20, height: 20, border: `2px solid ${taskDisplayStatus(task) === 'completed' ? 'var(--color-emerald)' : 'var(--color-border-warm)'}`, backgroundColor: taskDisplayStatus(task) === 'completed' ? 'color-mix(in srgb, var(--color-emerald) 15%, transparent)' : undefined }}>{taskDisplayStatus(task) === 'completed' && <CheckCircle2 style={{ width: 12, height: 12, color: 'var(--color-emerald)' }} />}</div><div className="flex-grow-1" style={{ minWidth: 0 }}><div className="small fw-medium text-truncate" style={{ color: taskDisplayStatus(task) === 'completed' ? 'var(--color-deep-400)' : 'var(--color-deep-100)', textDecoration: taskDisplayStatus(task) === 'completed' ? 'line-through' : undefined }}>{task.title}</div><div className="d-flex align-items-center gap-2 mt-1"><Pill color={priorityColor[task.priority] || 'neutral'} size="sm" uppercase>{task.priority?.toUpperCase() || 'NORMAL'}</Pill><span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{taskContextLabel(task)}</span></div></div><div className="flex-shrink-0" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{task.due_date ? format(parseISO(task.due_date), 'h:mm a') : ''}</div></div>)}
      {loading ? <>{[0, 1].map(index => <Skeleton key={index} style={{ height: 44 }} />)}</> : tasks.length === 0 && <div className="rounded-3 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}><p className="mb-0 small fw-medium" style={{ color: 'var(--color-deep-100)' }}>No tasks due today</p><p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>Nothing on your plate right now.</p></div>}
    </div>
  </Card>
}
