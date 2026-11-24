import { Link } from 'react-router-dom'
import { AlertCircle, ArrowUp, CheckCircle2, ChevronRight, Circle } from 'lucide-react'
import type { Task } from '../../hooks/useTasks'
import { Card, type CardProps } from '../../components/base/card/card'
import { Pill } from '../../components/base/badges/pill'
import { Skeleton } from '../../components/Skeleton'
import { taskWorkspaceHref } from './taskNavigation'
import { compareTaskPriority } from '../../lib/taskPriority'
import { manilaCalendarDaysBetween, projectDeadlineTime } from '../projects/projectStatus'

type QuadrantKey = 'q1' | 'q2' | 'q3' | 'q4'

type QuadrantDef = {
  key: QuadrantKey
  label: string
  subtitle: string
  cardVariant: NonNullable<CardProps['variant']>
  dotColor: string
  accentColor: string
  icon: React.ElementType
}

const quadrantDefs: QuadrantDef[] = [
  {
    key: 'q1',
    label: 'Do First',
    subtitle: 'URGENT + IMPORTANT',
    cardVariant: 'default',
    dotColor: 'var(--destructive)',
    accentColor: 'tw:text-destructive',
    icon: AlertCircle,
  },
  {
    key: 'q2',
    label: 'Schedule',
    subtitle: 'NOT URGENT + IMPORTANT',
    cardVariant: 'default',
    dotColor: 'var(--primary)',
    accentColor: 'tw:text-primary',
    icon: Circle,
  },
  {
    key: 'q3',
    label: 'Delegate',
    subtitle: 'URGENT + NOT IMPORTANT',
    cardVariant: 'default',
    dotColor: 'var(--info-foreground)',
    accentColor: 'tw:text-warning-foreground',
    icon: ArrowUp,
  },
  {
    key: 'q4',
    label: 'Eliminate',
    subtitle: 'NOT URGENT + NOT IMPORTANT',
    cardVariant: 'default',
    dotColor: 'var(--muted-foreground)',
    accentColor: '',
    icon: CheckCircle2,
  },
]

function daysUntil(dateStr: string | null): number | null {
  const due = projectDeadlineTime(dateStr)
  return due === null ? null : manilaCalendarDaysBetween(Date.now(), due)
}

function classifyTask(priority: string, due_date: string | null): QuadrantKey {
  const days = daysUntil(due_date)
  const urgent = days !== null && days <= 3
  const important = priority === 'high' || priority === 'critical'

  if (urgent && important) return 'q1'
  if (!urgent && important) return 'q2'
  if (urgent && !important) return 'q3'
  return 'q4'
}

function TaskCard({ task }: { task: Task }) {
  const days = daysUntil(task.due_date)
  const dueLabel = days === null ? 'No date' : days < 0 ? 'Overdue!' : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`

  return (
    <Link to={taskWorkspaceHref(task)} className="priority-task-link tw:block tw:rounded-lg tw:no-underline" aria-label={`Open task: ${task.title}`}>
    <Card noPadding className="tw:p-4">
      <div className="tw:flex tw:items-start tw:justify-between tw:gap-2">
        <span className="tw:font-semibold priority-task-title" style={{ fontSize: '14px', lineHeight: 1.4, color: 'var(--foreground)' }}>{task.title}</span>
        <ChevronRight size={14} className="tw:shrink-0" style={{ color: 'var(--muted-foreground)' }} aria-hidden="true" />
      </div>
      <div className="tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <Pill color="coral" size="sm">Personal Task</Pill>
        <span style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}>{dueLabel}</span>
      </div>
    </Card>
    </Link>
  )
}

function QuadrantSkeleton({ def }: { def: QuadrantDef }) {
  return (
    <Card variant={def.cardVariant} className="priority-quadrant tw:relative tw:flex tw:flex-col">
      <div className="tw:mb-4 tw:flex tw:items-center tw:justify-between">
        <div className="tw:flex tw:items-center tw:gap-2">
          <span className="tw:flex tw:rounded-full" style={{ width: 12, height: 12, backgroundColor: def.dotColor }} />
          <Skeleton style={{ height: 10, width: 96 }} />
        </div>
        <Skeleton className="tw:rounded-full" style={{ height: 18, width: 56 }} />
      </div>
      <Skeleton className="tw:mb-2" style={{ height: 10, width: '60%' }} />
      <div className="tw:grow tw:flex tw:flex-col tw:gap-2">
        {[0, 1].map(i => <Skeleton key={i} style={{ height: 56, borderRadius: '8px' }} />)}
      </div>
    </Card>
  )
}

function Quadrant({ def, tasks }: { def: QuadrantDef; tasks: Task[] }) {
  const Icon = def.icon

  return (
    <Card variant={def.cardVariant} className="priority-quadrant tw:relative tw:flex tw:flex-col">
      <div className="tw:mb-4 tw:flex tw:items-center tw:justify-between">
        <div className="tw:flex tw:items-center tw:gap-2">
          <span className="tw:flex tw:rounded-full" style={{ width: 12, height: 12, backgroundColor: def.dotColor }} />
          <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '16px', color: 'var(--foreground)' }}>
            {def.label}
          </h2>
        </div>
        <span className="tw:rounded-full tw:bg-muted tw:px-2 tw:py-1 tw:font-semibold" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
          {tasks.length} TASK{tasks.length !== 1 ? 'S' : ''}
        </span>
      </div>

      <p className={`tw:mb-2 tw:font-medium tw:uppercase ${def.accentColor}`} style={{ fontSize: '.75rem', letterSpacing: '.04em' }}>
        <Icon className="tw:mr-1 d-inline-block" size={12} />
        {def.subtitle}
      </p>

      <div className="tw:grow tw:flex tw:flex-col tw:gap-2">
        {tasks.length === 0 ? (
          <div className="priority-empty tw:rounded-lg tw:border tw:border-dashed tw:py-6 tw:text-center" style={{ borderColor: 'var(--border)' }}>
            <span style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>No tasks in this quadrant</span>
          </div>
        ) : (
          tasks.map(task => (
            <TaskCard key={task.id} task={task} />
          ))
        )}
      </div>
    </Card>
  )
}

export function TaskPriorityQuadrants({ tasks, loading }: { tasks: Task[]; loading: boolean }) {
  const tasksByQuadrant: Record<QuadrantKey, Task[]> = { q1: [], q2: [], q3: [], q4: [] }
  for (const task of [...tasks].sort(compareTaskPriority)) {
    tasksByQuadrant[classifyTask(task.priority, task.due_date)].push(task)
  }

  return <>
    <div className="priority-matrix-grid" aria-label="Tasks grouped by urgency and importance">
      {quadrantDefs.map(def => loading
        ? <QuadrantSkeleton key={def.key} def={def} />
        : <Quadrant key={def.key} def={def} tasks={tasksByQuadrant[def.key]} />)}
    </div>
    <details className="priority-matrix-help">
      <summary className="tw:font-semibold">How tasks are sorted</summary>
      <p className="tw:text-sm tw:mt-2 tw:mb-1">Urgent tasks are due within 3 days or overdue. Important tasks have High or Critical priority.</p>
      <p className="tw:text-sm tw:mb-0">Completed and cancelled tasks are hidden.</p>
    </details>
  </>
}
