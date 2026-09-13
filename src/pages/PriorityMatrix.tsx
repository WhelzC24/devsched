import { needsStudentAction } from '../features/tasks/studentTaskState'
import { TaskLoadError } from '../features/tasks/TaskLoadError'
import { useMemo, useState } from 'react'
import {
  BarChart3,
  Clock,
  Info,
  CheckCircle2,
  AlertCircle,
  Circle,
  ArrowUp,
} from 'lucide-react'
import useTasks from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import { Card } from '../components/base/card/card'
import type { CardProps } from '../components/base/card/card'
import { Pill } from '../components/base/badges/pill'
import { SegmentedControl } from '../components/application/tabs/segmented-control'
import { taskContextLabel } from '../features/academic/taskContext'
import { Skeleton } from '../components/Skeleton'
import { PageSidebar } from '../components/PageSidebar'
import { PageLayout } from '../components/PageLayout'

type QuadrantKey = 'q1' | 'q2' | 'q3' | 'q4'

type QuadrantDef = {
  key: QuadrantKey
  label: string
  subtitle: string
  legend: string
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
    legend: 'Urgent & Important',
    cardVariant: 'coral',
    dotColor: 'var(--color-accent)',
    accentColor: 'text-primary-emphasis',
    icon: AlertCircle,
  },
  {
    key: 'q2',
    label: 'Schedule',
    subtitle: 'NOT URGENT + IMPORTANT',
    legend: 'Not Urgent & Important',
    cardVariant: 'gold',
    dotColor: 'var(--color-gold)',
    accentColor: 'text-gold',
    icon: Circle,
  },
  {
    key: 'q3',
    label: 'Delegate',
    subtitle: 'URGENT + NOT IMPORTANT',
    legend: 'Urgent & Not Important',
    cardVariant: 'purple',
    dotColor: 'var(--color-purple)',
    accentColor: 'text-purple',
    icon: ArrowUp,
  },
  {
    key: 'q4',
    label: 'Eliminate',
    subtitle: 'NOT URGENT + NOT IMPORTANT',
    legend: 'Not Urgent & Not Important',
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

function TaskCard({ task }: { task: { title: string; context: string; priority: string; due_date: string | null } }) {
  const days = daysUntil(task.due_date)
  const dueLabel = days === null ? 'No date' : days < 0 ? 'Overdue!' : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`

  return (
    <Card noPadding className="p-3">
      <span className="fw-semibold" style={{ fontSize: '12px', lineHeight: 1.3, color: 'var(--color-deep-50)' }}>{task.title}</span>
      <div className="mt-2 d-flex align-items-center gap-2">
        <Pill color="coral" size="sm">{task.context}</Pill>
        <span style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{dueLabel}</span>
      </div>
    </Card>
  )
}

function QuadrantSkeleton({ def }: { def: QuadrantDef }) {
  return (
    <Card variant={def.cardVariant} className="position-relative d-flex flex-column">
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

function Quadrant({ def, tasks }: { def: QuadrantDef; tasks: { title: string; context: string; priority: string; due_date: string | null }[] }) {
  const Icon = def.icon

  return (
    <Card variant={def.cardVariant} className="position-relative d-flex flex-column">
      <div className="mb-3 d-flex align-items-center justify-content-between">
        <div className="d-flex align-items-center gap-2">
          <span className="d-flex rounded-circle" style={{ width: 12, height: 12, backgroundColor: def.dotColor }} />
          <span className="fw-bold text-uppercase" style={{ fontSize: 'var(--text-2xs)', letterSpacing: 'var(--tracking-label)', color: 'var(--color-deep-100)' }}>
            {def.label}
          </span>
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
          <div className="rounded-3 border border-dashed py-4 text-center" style={{ borderColor: 'var(--color-border-warm)' }}>
            <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>No tasks in this quadrant</span>
          </div>
        ) : (
          tasks.map((task, i) => (
            <TaskCard key={`${task.title}-${i}`} task={task} />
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
    tasks.filter(needsStudentAction),
    [tasks]
  )

  const filterContexts = useMemo(() => {
    const contexts = Array.from(new Set(myTasks.map(taskContextLabel))).sort()
    return ['All Tasks', ...contexts]
  }, [myTasks])

  const filteredTasks = useMemo(() => {
    if (activeFilter === 'All Tasks') return myTasks
    return myTasks.filter(t => taskContextLabel(t) === activeFilter)
  }, [myTasks, activeFilter])

  const tasksByQuadrant = useMemo(() => {
    const map: Record<QuadrantKey, { title: string; context: string; priority: string; due_date: string | null }[]> = {
      q1: [], q2: [], q3: [], q4: [],
    }
    for (const t of filteredTasks) {
      const q = classifyTask(t.priority, t.due_date)
      map[q].push({ title: t.title, context: taskContextLabel(t), priority: t.priority, due_date: t.due_date })
    }
    return map
  }, [filteredTasks])

  return (
    <PageLayout
      sidebar={
        <PageSidebar title="Priority Matrix">
          <div className="d-flex flex-column gap-3">
            <Card>
              <p className="label-eyebrow mb-2">Task context</p>
              <p className="mb-3" style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>
                {loading ? 'Analyzing tasks…' : `${filteredTasks.length} tasks analyzed`}
              </p>
              <SegmentedControl
                aria-label="Filter priority matrix by task context"
                options={filterContexts.map((filter) => ({ id: filter, label: filter }))}
                value={activeFilter}
                onChange={(id) => setActiveFilter(String(id))}
              />
            </Card>

            <Card>
              <p className="label-eyebrow mb-3">Quadrant totals</p>
              <div className="d-flex flex-column gap-2">
                {quadrantDefs.map((def) => (
                  <div key={def.key} className="d-flex align-items-center justify-content-between gap-3">
                    <span className="d-flex align-items-center gap-2" style={{ fontSize: '12px', color: 'var(--color-deep-200)' }}>
                      <span className="d-flex rounded-circle" style={{ width: 10, height: 10, backgroundColor: def.dotColor }} />
                      {def.label}
                    </span>
                    <Pill size="sm" color="neutral">{tasksByQuadrant[def.key].length}</Pill>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 d-flex align-items-center gap-2 fw-bold text-uppercase" style={{ fontSize: '11px', letterSpacing: '0.08em', color: 'var(--color-deep-100)' }}>
                <Info size={14} style={{ color: 'var(--color-deep-400)' }} />
                How sorting works
              </h3>
              <div className="d-flex flex-column gap-2">
                <div className="d-flex align-items-center gap-3 rounded-3 p-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 50%, transparent)' }}>
                  <Clock size={16} className="flex-shrink-0 text-danger" />
                  <div><div className="fw-medium" style={{ fontSize: '12px', color: 'var(--color-deep-100)' }}>Urgent</div><div style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>Due within 3 days or overdue</div></div>
                </div>
                <div className="d-flex align-items-center gap-3 rounded-3 p-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 50%, transparent)' }}>
                  <BarChart3 size={16} className="flex-shrink-0 text-primary-emphasis" />
                  <div><div className="fw-medium" style={{ fontSize: '12px', color: 'var(--color-deep-100)' }}>Important</div><div style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>High or Critical priority</div></div>
                </div>
              </div>
              <p className="mb-0 mt-3" style={{ fontSize: '11px', lineHeight: 1.5, color: 'var(--color-deep-400)' }}>
                {user?.role === 'instructor' ? 'Open tasks in the course sections you teach.' : 'Completed, cancelled, and submitted assignments awaiting review are hidden.'}
              </p>
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div className="d-flex flex-column gap-3">
        <TaskLoadError error={error} onRetry={refresh} />
        <div className="d-flex gap-2">
          <div className="d-none d-sm-flex align-items-center">
            <span className="fw-semibold text-uppercase" style={{ fontSize: '10px', letterSpacing: '0.12em', color: 'var(--color-deep-400)', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>URGENT ↑</span>
          </div>
          <div className="row row-cols-1 row-cols-sm-2 g-3 flex-grow-1">
            {loading ? quadrantDefs.map((def) => <div className="col" key={def.key}><QuadrantSkeleton def={def} /></div>) : (
              <>
                {quadrantDefs.map((def) => <div className="col" key={def.key}><Quadrant def={def} tasks={tasksByQuadrant[def.key]} /></div>)}
              </>
            )}
          </div>
        </div>
        <div className="row g-3 pt-1">
          <div className="col-6 d-flex align-items-center gap-3"><span className="fw-semibold text-uppercase text-nowrap" style={{ fontSize: '10px', letterSpacing: '0.12em', color: 'var(--color-deep-400)' }}>LESS IMPORTANT</span><div className="flex-grow-1" style={{ height: 1, background: 'linear-gradient(to right, color-mix(in srgb, var(--color-border-warm) 60%, transparent), transparent)' }} /></div>
          <div className="col-6 d-flex align-items-center gap-3"><div className="flex-grow-1" style={{ height: 1, background: 'linear-gradient(to left, color-mix(in srgb, var(--color-border-warm) 60%, transparent), transparent)' }} /><span className="fw-semibold text-uppercase text-nowrap" style={{ fontSize: '10px', letterSpacing: '0.12em', color: 'var(--color-deep-400)' }}>MORE IMPORTANT →</span></div>
        </div>
        <div className="d-flex justify-content-center"><span className="fw-semibold text-uppercase" style={{ fontSize: '10px', letterSpacing: '0.12em', color: 'var(--color-deep-400)' }}>IMPORTANCE →</span></div>
      </div>
    </PageLayout>
  )
}
