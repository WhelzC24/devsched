import { taskDisplayStatus } from '../tasks/studentTaskState'
import type { Task } from '../../hooks/useTasks'
import type { DashboardGroupProject } from './dashboardGroupProjectsModel'
import { ClipboardList, AlarmClock, Handshake, CheckCircle2, AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/base/card/card'

type DashboardSummaryProps = {
  taskState?: 'ready' | 'loading' | 'unavailable'
  projectState?: 'ready' | 'loading' | 'unavailable'
  displayName: string
  yearLevel?: string | null
  block?: string | null
  profileIncomplete: boolean
  todayTasks: Task[]
  dueThisWeek: Task[]
  highPriorityThisWeek: Task[]
  completedTasks: Task[]
  completionRate: number
  groupProjects: DashboardGroupProject[]
}

export function DashboardSummary({
  taskState = 'ready',
  projectState = 'ready',
  displayName,
  yearLevel,
  block,
  profileIncomplete,
  todayTasks,
  dueThisWeek,
  highPriorityThisWeek,
  completedTasks,
  completionRate,
  groupProjects,
}: DashboardSummaryProps) {
  const greeting = new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'
  const year = yearLevel?.trim()
  const academicDetails = [
    year && (/^\d+$/.test(year) ? `Year ${year}` : year),
    block && (/^block\b/i.test(block) ? block : `Block ${block}`),
  ].filter(Boolean).join(' · ')

  return <div className="tw:flex tw:min-w-0 tw:flex-col tw:gap-4">
    <div>
      <h2 className="ds-dashboard-greeting ds-dashboard-greeting-student">
        Good {greeting}, {displayName.split(' ')[0]}
      </h2>
      {academicDetails && <p className="tw:mt-1 tw:mb-0 tw:text-lg tw:font-medium" style={{ overflowWrap: 'anywhere' }}>{academicDetails}</p>}
      <p className="tw:mt-1 tw:mb-0 tw:text-sm" style={{ color: 'var(--muted-foreground)' }}>{new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date())}</p>
    </div>

    {profileIncomplete && (
      <Link to="/profile" className="tw:flex tw:items-start tw:gap-4 tw:rounded-lg tw:border tw:px-6 tw:py-4 tw:no-underline" style={{ borderColor: 'color-mix(in srgb, var(--warning-foreground) 30%, transparent)', backgroundColor: 'color-mix(in srgb, var(--warning-foreground) 8%, transparent)' }}>
        <AlertTriangle className="tw:shrink-0 tw:mt-1" style={{ width: 20, height: 20, color: 'var(--warning-foreground)' }} />
        <div className="tw:flex tw:flex-col tw:gap-1">
          <p className="tw:mb-0 tw:text-sm tw:font-semibold" style={{ color: 'var(--warning-foreground)' }}>Complete your profile</p>
          <p className="tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--warning-foreground)', lineHeight: 1.625 }}>Your profile is missing some information. <span className="tw:underline">Update it here</span> to get the most out of DevSched.</p>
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
            <div className="tw:mb-2 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
              <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 36, height: 36, backgroundColor: stat.bg }}><stat.icon style={{ width: 18, height: 18, color: stat.iconColor }} /></div>
              <div className="tw:min-w-0 tw:text-2xl tw:font-semibold" style={{ color: 'var(--foreground)', overflowWrap: 'anywhere' }}>{(stat.label === 'Course Projects' ? projectState : taskState) === 'ready' ? stat.value : (stat.label === 'Course Projects' ? projectState : taskState) === 'loading' ? '—' : 'Unavailable'}</div>
            </div>
            <div className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{stat.label}</div>
            <div className="tw:font-medium tw:mt-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{(stat.label === 'Course Projects' ? projectState : taskState) === 'ready' ? stat.sub : 'Waiting for workload data'}</div>
          </Card>
        </div>
      ))}
    </div>
  </div>
}
