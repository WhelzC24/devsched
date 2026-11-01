import { taskDisplayStatus } from '../tasks/studentTaskState'
import type { Task } from '../../hooks/useTasks'
import type { DashboardGroupProject } from './dashboardGroupProjectsModel'
import { ClipboardList, AlarmClock, Handshake, CheckCircle2, Plus, AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'

type DashboardSummaryProps = {
  taskState?: 'ready' | 'loading' | 'unavailable'
  projectState?: 'ready' | 'loading' | 'unavailable'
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
  taskState = 'ready',
  projectState = 'ready',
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
    <div className="tw:flex tw:items-start tw:justify-between tw:gap-6 tw:flex-wrap">
      <div>
        <h2 className="tw:text-3xl tw:font-semibold tw:mb-0" style={{ letterSpacing: '-0.025em', color: 'var(--foreground)' }}>
          Good {greeting}, {displayName.split(' ')[0]}
        </h2>
        <p className="tw:mt-1 tw:mb-0 tw:text-sm" style={{ color: 'var(--muted-foreground)' }}>{new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date())}</p>
      </div>
      <Button size="sm" color="primary" iconLeading={Plus} aria-label="Create new task" onClick={onNewTask}>New Task</Button>
    </div>

    {profileIncomplete && (
      <Link to="/profile" className="tw:flex tw:items-start tw:gap-4 tw:rounded-lg tw:border tw:px-6 tw:py-4 tw:no-underline" style={{ borderColor: 'color-mix(in srgb, var(--warning-foreground) 30%, transparent)', backgroundColor: 'color-mix(in srgb, var(--warning-foreground) 8%, transparent)' }}>
        <AlertTriangle className="tw:shrink-0 tw:mt-1" style={{ width: 20, height: 20, color: 'var(--warning-foreground)' }} />
        <div className="tw:flex tw:flex-col tw:gap-1">
          <p className="tw:mb-0 tw:text-sm tw:font-semibold" style={{ color: 'var(--warning-foreground)' }}>Complete your profile</p>
          <p className="tw:mb-0" style={{ fontSize: '0.75rem', color: 'var(--warning-foreground)', opacity: 0.8, lineHeight: 1.625 }}>Your profile is missing some information. <span className="tw:underline">Update it here</span> to get the most out of DevSched.</p>
        </div>
      </Link>
    )}

    <div className="ds-dashboard-grid ds-dashboard-cols-2 ds-dashboard-lg-4 ds-dashboard-gap-3">
      {[
        { icon: ClipboardList, label: 'Tasks Today', value: todayTasks.length.toString(), sub: `${todayTasks.filter(task => taskDisplayStatus(task) === 'todo').length} open`, bg: 'color-mix(in srgb, var(--primary) 8%, transparent)', iconColor: 'var(--primary)' },
        { icon: AlarmClock, label: 'Due This Week', value: dueThisWeek.length.toString(), sub: `${highPriorityThisWeek.length} high priority`, bg: 'color-mix(in srgb, var(--warning-foreground) 8%, transparent)', iconColor: 'var(--warning-foreground)' },
        { icon: Handshake, label: 'Course Projects', value: groupProjects.length.toString(), sub: `${groupProjects.filter(project => project.progress < 100).length} active`, bg: 'color-mix(in srgb, var(--success-foreground) 8%, transparent)', iconColor: 'var(--success-foreground)' },
        { icon: CheckCircle2, label: 'Completed', value: `${completionRate}%`, sub: `${completedTasks.length} tasks done`, bg: 'color-mix(in srgb, var(--success-foreground) 8%, transparent)', iconColor: 'var(--success-foreground)' },
      ].map(stat => (
        <div className="ds-dashboard-cell" key={stat.label}>
          <Card className="tw:h-full">
            <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg tw:mb-4" style={{ width: 36, height: 36, backgroundColor: stat.bg }}><stat.icon style={{ width: 18, height: 18, color: stat.iconColor }} /></div>
            <div className="tw:text-3xl tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)', overflowWrap: 'anywhere' }}>{(stat.label === 'Course Projects' ? projectState : taskState) === 'ready' ? stat.value : (stat.label === 'Course Projects' ? projectState : taskState) === 'loading' ? '—' : 'Unavailable'}</div>
            <div className="tw:font-medium" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{stat.label}</div>
            <div className="tw:font-medium tw:mt-1" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{(stat.label === 'Course Projects' ? projectState : taskState) === 'ready' ? stat.sub : 'Waiting for workload data'}</div>
          </Card>
        </div>
      ))}
    </div>
  </>
}
