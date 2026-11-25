import { taskDisplayStatus } from '../tasks/studentTaskState'
import type { Task } from '../../hooks/useTasks'
import { format, parseISO } from 'date-fns'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'
import { CheckCircle2 } from 'lucide-react'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { taskContextLabel } from '../academic/taskContext'

type DashboardTodayTasksProps = { unavailable?: boolean; tasks: Task[]; loading: boolean; search: string }

export function DashboardTodayTasks({ unavailable = false, tasks, loading, search }: DashboardTodayTasksProps) {
  const priorityColor: Record<string, PillColor> = { high: 'error', medium: 'warning', low: 'success' }
  return <Card className="tw:h-full">
    <div className="ds-dashboard-panel-heading tw:mb-6"><h3 className="tw:font-semibold tw:mb-0 tw:text-sm" style={{ color: 'var(--foreground)' }}>Today's Tasks</h3><Button href={`/tasks${search}`} color="secondary" size="sm" iconTrailing={ArrowRight} aria-label="View all tasks">View All</Button></div>
    <div className="tw:flex tw:flex-col tw:gap-2">
      {tasks.slice(0, 5).map(task => <div key={task.id} className="tw:flex tw:items-center tw:gap-4 tw:rounded-lg tw:px-4 tw:py-2"><div className="tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-full" style={{ width: 20, height: 20, border: `2px solid ${taskDisplayStatus(task) === 'completed' ? 'var(--success-foreground)' : 'var(--border)'}`, backgroundColor: taskDisplayStatus(task) === 'completed' ? 'color-mix(in srgb, var(--success-foreground) 15%, transparent)' : undefined }}>{taskDisplayStatus(task) === 'completed' && <CheckCircle2 style={{ width: 12, height: 12, color: 'var(--success-foreground)' }} />}</div><div className="tw:grow" style={{ minWidth: 0 }}><div className="tw:text-sm tw:font-medium tw:truncate" style={{ color: taskDisplayStatus(task) === 'completed' ? 'var(--muted-foreground)' : 'var(--foreground)', textDecoration: taskDisplayStatus(task) === 'completed' ? 'line-through' : undefined }}>{task.title}</div><div className="tw:flex tw:items-center tw:gap-2 tw:mt-1"><Pill color={priorityColor[task.priority] || 'neutral'} size="sm" uppercase>{task.priority?.toUpperCase() || 'NORMAL'}</Pill><span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{taskContextLabel(task)}</span></div></div><div className="tw:shrink-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{task.due_date ? format(parseISO(task.due_date), 'h:mm a') : ''}</div></div>)}
      {loading ? <>{[0, 1].map(index => <Skeleton key={index} style={{ height: 44 }} />)}</> : unavailable ? <p role="status" className="tw:text-sm tw:text-muted-foreground">Data unavailable. Retry above to refresh this panel.</p> : tasks.length === 0 && <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-8 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}><p className="tw:mb-0 tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>No tasks due today</p><p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Nothing on your plate right now.</p></div>}
    </div>
  </Card>
}
