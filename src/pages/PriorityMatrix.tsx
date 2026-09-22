import { needsStudentAction } from '../features/tasks/studentTaskState'
import { TaskLoadError } from '../features/tasks/TaskLoadError'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  AlertCircle,
  Circle,
  ArrowUp,
  ChevronRight,
} from 'lucide-react'
import useTasks from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import { Card } from '../components/base/card/card'
import type { CardProps } from '../components/base/card/card'
import { Pill } from '../components/base/badges/pill'
import { taskContextLabel } from '../features/academic/taskContext'
import { Skeleton } from '../components/Skeleton'
import { TaskAssigneeDetail } from '../features/tasks/TaskAssigneeDetail'
import { taskWorkspaceHref } from '../features/tasks/taskNavigation'
import { canDragTask } from '../lib/taskDragPermission'
import { isTaskInRoleWorkload } from '../features/tasks/taskScope'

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
    cardVariant: 'coral',
    dotColor: 'var(--color-accent)',
    accentColor: 'text-primary-emphasis',
    icon: AlertCircle,
  },
  {
    key: 'q2',
    label: 'Schedule',
    subtitle: 'NOT URGENT + IMPORTANT',
    cardVariant: 'gold',
    dotColor: 'var(--color-gold)',
    accentColor: 'text-gold',
    icon: Circle,
  },
  {
    key: 'q3',
    label: 'Delegate',
    subtitle: 'URGENT + NOT IMPORTANT',
    cardVariant: 'purple',
    dotColor: 'var(--color-purple)',
    accentColor: 'text-purple',
    icon: ArrowUp,
  },
  {
    key: 'q4',
    label: 'Eliminate',
    subtitle: 'NOT URGENT + NOT IMPORTANT',
    cardVariant: 'default',
    dotColor: 'var(--color-deep-400)',
    accentColor: '',
    icon: CheckCircle2,
  },
]

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((startOfDay(new Date(dateStr)) - startOfDay(new Date())) / 86400000)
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

type MatrixTask = {
  id: string
  title: string
  context: string
  priority: string
  due_date: string | null
  section_id: string | null
  project_id: string | null
  projectSectionId?: string | null
  assigneeName?: string | null
  showOnPersonalProject: boolean
}

function TaskCard({ task }: { task: MatrixTask }) {
  const days = daysUntil(task.due_date)
  const dueLabel = days === null ? 'No date' : days < 0 ? 'Overdue!' : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`

  return (
    <Link to={taskWorkspaceHref(task)} className="priority-task-link d-block rounded-3 text-decoration-none" aria-label={`Open task: ${task.title}`}>
    <Card noPadding className="p-3">
      <div className="d-flex align-items-start justify-content-between gap-2">
        <span className="fw-semibold priority-task-title" style={{ fontSize: '14px', lineHeight: 1.4, color: 'var(--color-deep-50)' }}>{task.title}</span>
        <ChevronRight size={14} className="flex-shrink-0" style={{ color: 'var(--color-deep-400)' }} aria-hidden="true" />
      </div>
      <div className="mt-2 d-flex flex-wrap align-items-center gap-2">
        <Pill color="coral" size="sm">{task.context}</Pill>
        <span style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>{dueLabel}</span>
      </div>
      <TaskAssigneeDetail
        className="mt-2"
        projectId={task.project_id}
        projectSectionId={task.projectSectionId}
        taskSectionId={task.section_id}
        assigneeName={task.assigneeName}
        showOnPersonalProject={task.showOnPersonalProject}
      />
    </Card>
    </Link>
  )
}

function QuadrantSkeleton({ def }: { def: QuadrantDef }) {
  return (
    <Card variant={def.cardVariant} className="priority-quadrant position-relative d-flex flex-column">
      <div className="mb-3 d-flex align-items-center justify-content-between">
        <div className="d-flex align-items-center gap-2">
          <span className="d-flex rounded-circle" style={{ width: 12, height: 12, backgroundColor: def.dotColor }} />
          <Skeleton style={{ height: 10, width: 96 }} />
        </div>
        <Skeleton className="rounded-pill" style={{ height: 18, width: 56 }} />
      </div>
      <Skeleton className="mb-2" style={{ height: 10, width: '60%' }} />
      <div className="flex-grow-1 d-flex flex-column gap-2">
        {[0, 1].map(i => <Skeleton key={i} style={{ height: 56, borderRadius: 'var(--bs-border-radius)' }} />)}
      </div>
    </Card>
  )
}

function Quadrant({ def, tasks }: { def: QuadrantDef; tasks: MatrixTask[] }) {
  const Icon = def.icon

  return (
    <Card variant={def.cardVariant} className="priority-quadrant position-relative d-flex flex-column">
      <div className="mb-3 d-flex align-items-center justify-content-between">
        <div className="d-flex align-items-center gap-2">
          <span className="d-flex rounded-circle" style={{ width: 12, height: 12, backgroundColor: def.dotColor }} />
          <h2 className="fw-bold mb-0" style={{ fontSize: '16px', color: 'var(--color-deep-100)' }}>
            {def.label}
          </h2>
        </div>
        <span className="rounded-pill bg-body-secondary px-2 py-1 fw-semibold" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
          {tasks.length} TASK{tasks.length !== 1 ? 'S' : ''}
        </span>
      </div>

      <p className={`mb-2 fw-medium text-uppercase ${def.accentColor}`} style={{ fontSize: 'var(--text-2xs)', letterSpacing: 'var(--tracking-label)' }}>
        <Icon className="me-1 d-inline-block" size={12} />
        {def.subtitle}
      </p>

      <div className="flex-grow-1 d-flex flex-column gap-2">
        {tasks.length === 0 ? (
          <div className="priority-empty rounded-3 border border-dashed py-4 text-center" style={{ borderColor: 'var(--color-border-warm)' }}>
            <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>No tasks in this quadrant</span>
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

export default function PriorityMatrix() {
  const { tasks, loading, error, refresh } = useTasks()
  const { user } = useAuth()
  const [activeFilter, setActiveFilter] = useState('All Tasks')

  const myTasks = useMemo(() =>
    user
      ? tasks.filter(task => isTaskInRoleWorkload(task, { id: user.id, role: user.role ?? 'student' })).filter(needsStudentAction)
      : [],
    [tasks, user]
  )

  const filterContexts = useMemo(() => {
    return user?.role === 'instructor' || user?.role === 'admin'
      ? ['All Tasks', 'Personal Task']
      : ['All Tasks', 'Personal Task', 'Course Assignment', 'Project Task']
  }, [user?.role])

  const filteredTasks = useMemo(() => {
    if (activeFilter === 'All Tasks') return myTasks
    return myTasks.filter(t => taskContextLabel(t) === activeFilter)
  }, [myTasks, activeFilter])

  const tasksByQuadrant = useMemo(() => {
    const map: Record<QuadrantKey, MatrixTask[]> = {
      q1: [], q2: [], q3: [], q4: [],
    }
    for (const t of filteredTasks) {
      const q = classifyTask(t.priority, t.due_date)
      map[q].push({
        id: t.id,
        title: t.title,
        context: taskContextLabel(t),
        priority: t.priority,
        due_date: t.due_date,
        section_id: t.section_id,
        project_id: t.project_id,
        projectSectionId: t.projectSectionId,
        assigneeName: t.assigneeName,
        showOnPersonalProject: !canDragTask(t, user?.id),
      })
    }
    return map
  }, [filteredTasks, user?.id])

  return (
    <div className="priority-matrix">
      <Card className="priority-matrix-toolbar">
        <div>
          <p className="fw-semibold mb-1" style={{ color: 'var(--color-deep-50)' }}>
            {loading ? 'Loading tasks...' : `${filteredTasks.length} open task${filteredTasks.length === 1 ? '' : 's'}`}
          </p>
          <p className="mb-0 small text-body-secondary">Choose a task to open it in its workspace.</p>
        </div>
        <div className="priority-matrix-filter">
          <label htmlFor="matrix-context" className="form-label small fw-semibold mb-1">Task context</label>
          <select id="matrix-context" className="form-select" value={activeFilter} onChange={event => setActiveFilter(event.target.value)}>
            {filterContexts.map(context => <option key={context} value={context}>{context}</option>)}
          </select>
        </div>
      </Card>
      <TaskLoadError error={error} onRetry={refresh} />
      <div className="priority-matrix-grid" aria-label="Tasks grouped by urgency and importance">
        {quadrantDefs.map(def => loading
          ? <QuadrantSkeleton key={def.key} def={def} />
          : <Quadrant key={def.key} def={def} tasks={tasksByQuadrant[def.key]} />)}
      </div>
      <details className="priority-matrix-help">
        <summary className="fw-semibold">How tasks are sorted</summary>
        <p className="small mt-2 mb-1">Urgent tasks are due within 3 days or overdue. Important tasks have High or Critical priority.</p>
        <p className="small mb-0">{user?.role === 'instructor'
          ? 'Review your private personal workload by urgency and importance.'
          : 'Completed, cancelled, and submitted assignments awaiting review are hidden.'}</p>
      </details>
    </div>
  )
}
