import { taskDisplayStatus } from '../tasks/studentTaskState'
import type { Task } from '../../hooks/useTasks'
import type { DashboardGroupProject } from './dashboardGroupProjectsModel'
import { ClipboardList, AlarmClock, Handshake, CheckCircle2, Plus, AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'

type DashboardSummaryProps = {
  displayName: string
  profileIncomplete: boolean
  todayTasks: Task[]
  dueThisWeek: Task[]
  highPriorityThisWeek: Task[]
  completedTasks: Task[]
  completionRate: number
  groupProjects: DashboardGroupProject[]
  search: string
  onNewTask: () => void
}

export function DashboardSummary({
  displayName,
  profileIncomplete,
  todayTasks,
  dueThisWeek,
  highPriorityThisWeek,
  completedTasks,
  completionRate,
  groupProjects,
  onNewTask,
}: DashboardSummaryProps) {
  const greeting = new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'

  return <>
    <div className="d-flex align-items-start justify-content-between gap-4 flex-wrap">
      <div>
        <h2 className="fs-3 fw-bold mb-0" style={{ letterSpacing: 'var(--tracking-display)', color: 'var(--color-deep-50)' }}>
          Good {greeting}, {displayName.split(' ')[0]}
        </h2>
        <p className="mt-1 mb-0 small" style={{ color: 'var(--color-deep-300)' }}>{new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date())}</p>
      </div>
      <Button size="sm" color="primary" iconLeading={Plus} aria-label="Create new task" onClick={onNewTask}>New Task</Button>
    </div>

    {profileIncomplete && (
      <Link to="/profile" className="d-flex align-items-start gap-3 rounded-3 border px-4 py-3 text-decoration-none" style={{ borderColor: 'color-mix(in srgb, var(--color-amber) 30%, transparent)', backgroundColor: 'color-mix(in srgb, var(--color-amber) 8%, transparent)' }}>
        <AlertTriangle className="flex-shrink-0 mt-1" style={{ width: 20, height: 20, color: 'var(--color-amber)' }} />
        <div className="d-flex flex-column gap-1">
          <p className="mb-0 small fw-semibold" style={{ color: 'var(--color-amber)' }}>Complete your profile</p>
          <p className="mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-amber)', opacity: 0.8, lineHeight: 1.625 }}>Your profile is missing some information. <span className="text-decoration-underline">Update it here</span> to get the most out of DevSched.</p>
        </div>
      </Link>
    )}

    <div className="row row-cols-2 row-cols-lg-4 g-3">
      {[
        { icon: ClipboardList, label: 'Tasks Today', value: todayTasks.length.toString(), sub: `${todayTasks.filter(task => taskDisplayStatus(task) === 'todo').length} open`, bg: 'color-mix(in srgb, var(--color-accent) 8%, transparent)', iconColor: 'var(--color-accent)' },
        { icon: AlarmClock, label: 'Due This Week', value: dueThisWeek.length.toString(), sub: `${highPriorityThisWeek.length} high priority`, bg: 'color-mix(in srgb, var(--color-amber) 8%, transparent)', iconColor: 'var(--color-amber)' },
        { icon: Handshake, label: 'Course Projects', value: groupProjects.length.toString(), sub: `${groupProjects.filter(project => project.progress < 100).length} active`, bg: 'color-mix(in srgb, var(--color-emerald) 8%, transparent)', iconColor: 'var(--color-emerald)' },
        { icon: CheckCircle2, label: 'Completed', value: `${completionRate}%`, sub: `${completedTasks.length} tasks done`, bg: 'color-mix(in srgb, var(--color-emerald) 8%, transparent)', iconColor: 'var(--color-emerald)' },
      ].map(stat => (
        <div className="col" key={stat.label}>
          <Card className="h-100">
            <div className="d-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 36, height: 36, backgroundColor: stat.bg }}><stat.icon style={{ width: 18, height: 18, color: stat.iconColor }} /></div>
            <div className="fs-3 fw-bold mb-1" style={{ color: stat.iconColor }}>{stat.value}</div>
            <div className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{stat.label}</div>
            <div className="fw-medium mt-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{stat.sub}</div>
          </Card>
        </div>
      ))}
    </div>
  </>
}
