import { useMemo, useState } from 'react'
import {
  Zap,
  BarChart3,
  Clock,
  Info,
  CheckCircle2,
  AlertCircle,
  Circle,
  Square,
  ArrowUp,
} from 'lucide-react'
import useTasks from '../hooks/useTasks'
import { Card } from '../components/base/card/card'
import type { CardProps } from '../components/base/card/card'
import { Pill } from '../components/base/badges/pill'
import { SegmentedControl } from '../components/application/tabs/segmented-control'
import { taskContextLabel } from './taskContext'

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
    dotColor: 'bg-accent',
    accentColor: 'text-accent-dark',
    icon: AlertCircle,
  },
  {
    key: 'q2',
    label: 'Schedule',
    subtitle: 'NOT URGENT + IMPORTANT',
    legend: 'Not Urgent & Important',
    cardVariant: 'gold',
    dotColor: 'bg-gold',
    accentColor: 'text-gold-dark',
    icon: Circle,
  },
  {
    key: 'q3',
    label: 'Delegate',
    subtitle: 'URGENT + NOT IMPORTANT',
    legend: 'Urgent & Not Important',
    cardVariant: 'purple',
    dotColor: 'bg-purple',
    accentColor: 'text-purple-dark',
    icon: ArrowUp,
  },
  {
    key: 'q4',
    label: 'Eliminate',
    subtitle: 'NOT URGENT + NOT IMPORTANT',
    legend: 'Not Urgent & Not Important',
    cardVariant: 'default',
    dotColor: 'bg-deep-400',
    accentColor: 'text-deep-400',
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
      <span className="text-xs font-semibold text-deep-50 leading-snug">{task.title}</span>
      <div className="mt-2 flex items-center gap-2">
        <Pill color="coral" size="sm">{task.context}</Pill>
        <span className="text-[10px] text-deep-400">{dueLabel}</span>
      </div>
    </Card>
  )
}

function Quadrant({ def, tasks }: { def: QuadrantDef; tasks: { title: string; context: string; priority: string; due_date: string | null }[] }) {
  const Icon = def.icon

  return (
    <Card variant={def.cardVariant} className="relative flex flex-col">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`flex h-3 w-3 rounded-full ${def.dotColor}`} />
          <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-deep-100">
            {def.label}
          </span>
        </div>
        <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-deep-400">
          {tasks.length} TASK{tasks.length !== 1 ? 'S' : ''}
        </span>
      </div>

      <p className={`mb-2 text-[10px] font-medium uppercase tracking-[0.1em] ${def.accentColor}`}>
        <Icon className="mr-1 inline-block h-3 w-3" />
        {def.subtitle}
      </p>

      <div className="flex-1 space-y-2">
        {tasks.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border-warm py-4 text-center">
            <span className="text-[10px] text-deep-400">No tasks in this quadrant</span>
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
  const { tasks } = useTasks()
  const [activeFilter, setActiveFilter] = useState('All Tasks')

  const myTasks = useMemo(() =>
    tasks.filter(t =>
      t.status !== 'completed' &&
      t.status !== 'cancelled'
    ),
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
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[10px] text-deep-400">
          <Zap className="h-3 w-3 text-amber" />
          {filteredTasks.length} tasks analyzed
        </div>
      </div>

      {/* Info banner — single concise explanation */}
      <Card className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/8 text-accent-dark">
          <Info className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <p className="text-xs text-deep-300 leading-relaxed">
            <strong className="text-deep-100">Eisenhower Method</strong> — DevSched sorts your open tasks into quadrants using two deterministic rules: <strong className="text-deep-100">Urgent</strong> means due within 3 days or overdue, and <strong className="text-deep-100">Important</strong> means High or Critical priority. Completed and cancelled tasks are hidden.
          </p>
          <SegmentedControl
            aria-label="Filter priority matrix by task context"
            options={filterContexts.map((filter) => ({ id: filter, label: filter }))}
            selectedKeys={[activeFilter]}
            onSelectionChange={(keys) => {
              const [key] = Array.from(keys)
              setActiveFilter(String(key))
            }}
            className="mt-3"
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="hidden items-center sm:flex">
              <span className="rotate-180 text-[10px] font-semibold uppercase tracking-[0.12em] text-deep-400 [writing-mode:vertical-rl]">
                URGENT ↑
              </span>
            </div>
            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
              <Quadrant def={quadrantDefs[0]} tasks={tasksByQuadrant.q1} />
              <Quadrant def={quadrantDefs[1]} tasks={tasksByQuadrant.q2} />
              <Quadrant def={quadrantDefs[2]} tasks={tasksByQuadrant.q3} />
              <Quadrant def={quadrantDefs[3]} tasks={tasksByQuadrant.q4} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-deep-400">
                LESS IMPORTANT
              </span>
              <div className="flex-1 h-px bg-gradient-to-r from-border-warm/60 to-transparent" />
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-gradient-to-l from-border-warm/60 to-transparent" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-deep-400">
                MORE IMPORTANT →
              </span>
            </div>
          </div>
          <div className="flex justify-center">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-deep-400">
              IMPORTANCE →
            </span>
          </div>
        </div>

        <aside className="space-y-5">
          <Card>
            <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-deep-100">
              <Info className="h-3.5 w-3.5 text-deep-400" />
              How Sorting Works
            </h3>
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 rounded-xl border border-border-cream bg-surface-warm/50 p-3">
                <Clock className="h-4 w-4 shrink-0 text-rose" />
                <div>
                  <div className="text-xs font-medium text-deep-100">Urgent</div>
                  <div className="text-[11px] text-deep-400">Due within 3 days or overdue</div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-border-cream bg-surface-warm/50 p-3">
                <BarChart3 className="h-4 w-4 shrink-0 text-accent-dark" />
                <div>
                  <div className="text-xs font-medium text-deep-100">Important</div>
                  <div className="text-[11px] text-deep-400">High or Critical priority</div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-border-cream bg-surface-warm/50 p-3">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-dark" />
                <div>
                  <div className="text-xs font-medium text-deep-100">Hidden</div>
                  <div className="text-[11px] text-deep-400">Completed and cancelled tasks</div>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-deep-100">
              <Square className="h-3.5 w-3.5 text-deep-400" />
              Legend
            </h3>
            <div className="space-y-2.5">
              {quadrantDefs.map((def) => (
                <div key={def.key} className="flex items-center gap-3">
                  <span className={`flex h-3 w-3 rounded ${def.dotColor}`} />
                  <div>
                    <div className="text-xs font-medium text-deep-100">
                      {def.key.replace('q', 'Q')} – {def.label}
                    </div>
                    <div className="text-[10px] text-deep-400">{def.legend}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}
