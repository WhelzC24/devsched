import '@/styles/role-pages.css'
import { Button as UiButton } from '@/components/ui/button'
import useTasks from '../hooks/useTasks'
import { taskDisplayStatus } from '../features/tasks/studentTaskState'
import { TaskLoadError } from '../features/tasks/TaskLoadError'
import { currentMonthRange, loadInstitutionalMonthCount } from '../features/dashboard/dashboardMetrics'
import { useDashboardMetric } from '../features/dashboard/useDashboardMetric'
import useAuth from '../hooks/useAuth'
import { BarChart3, CheckCircle2, Clock, TrendingUp, Calendar } from 'lucide-react'
import { taskContextLabel } from '../features/academic/taskContext'
import { DashboardSkeleton } from '../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'

type TaskCounts = {
  todo: number
  in_progress: number
  under_review: number
  completed: number
  cancelled: number
  total: number
}

const eventSubscriptions = [{ table: 'institutional_events' }]

export default function Progress() {
  const { user } = useAuth()
  const { tasks, loading: tasksLoading, error, refresh } = useTasks(undefined, { academicOnly: true })
  const counts: TaskCounts = { todo: 0, in_progress: 0, under_review: 0, completed: 0, cancelled: 0, total: tasks.length }
  const byContext: Record<string, { total: number; completed: number }> = {}
  for (const task of tasks) {
    counts[task.effectiveStatus]++
    const context = taskContextLabel(task)
    byContext[context] ??= { total: 0, completed: 0 }
    byContext[context].total++
    if (taskDisplayStatus(task) === 'completed') byContext[context].completed++
  }
  const workloadStats = Object.entries(byContext).map(([context, stats]) => ({ context, ...stats }))
  const events = useDashboardMetric(user?.id, `institutional-month:${currentMonthRange().from}`, loadInstitutionalMonthCount, eventSubscriptions)
  const eventCount = events.data ?? '—'

  const completionRate = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0
  const inProgressRate = counts.total > 0 ? Math.round(((counts.in_progress + counts.under_review) / counts.total) * 100) : 0
  const pendingRate = counts.total > 0 ? Math.round((counts.todo / counts.total) * 100) : 0

  return (
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-6">
      <TaskLoadError error={error} onRetry={refresh} />
      {(events.error || (!events.loading && events.data === undefined)) && <div role="alert" className="tw:rounded-lg tw:p-4 tw:bg-warning tw:text-warning-foreground">Institutional event count unavailable. {events.data !== undefined ? 'Showing the last saved value. ' : ''}<UiButton variant="outline" className="tw:text-sm tw:border tw:rounded-md tw:px-3 tw:py-2" onClick={() => void events.refresh()}>Retry</UiButton></div>}
      {/* The page title and subtitle are rendered once by the app shell header (Layout.tsx). */}

      {tasksLoading ? (
        <DashboardSkeleton />
      ) : counts.total === 0 ? (
        <Card className="border-2 tw:border-dashed tw:text-center tw:py-8" style={{ borderColor: 'var(--border)' }}>
          <BarChart3 size={40} className="tw:mx-auto tw:mb-4" style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} />
          <p className="tw:mb-0" style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--foreground)' }}>No tasks yet</p>
          <p className="tw:mt-1 tw:mx-auto tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)', maxWidth: '20rem' }}>
            Create a task from My Tasks, a course assignment, or a project to start tracking your completion rate and workload here.
          </p>
        </Card>
      ) : (
        <>
          {/* Overview stats — same shape/tint mechanism as the Dashboard stat row: a soft
              color-mix roundel, the value in the accent color, then label + sub-label. */}
          <div className="ds-role-grid ds-role-cols-2 ds-role-lg-4 ds-role-gap-3">
            {[
              { icon: CheckCircle2, label: 'Completion Rate', value: `${completionRate}%`, sub: `${counts.completed} of ${counts.total} tasks done`, color: 'var(--success-foreground)' },
              { icon: TrendingUp, label: 'In Progress', value: `${inProgressRate}%`, sub: `${counts.in_progress + counts.under_review} tasks active`, color: 'var(--primary)' },
              { icon: Clock, label: 'Pending', value: `${pendingRate}%`, sub: `${counts.todo} tasks not started`, color: 'var(--warning-foreground)' },
              { icon: Calendar, label: 'Events', value: String(eventCount), sub: 'Institutional events this month', color: 'var(--info-foreground)' },
            ].map((stat, i) => (
              <div className="ds-role-cell" key={i}>
                <Card className="tw:h-full">
                  <div className="tw:flex tw:items-start tw:justify-between tw:mb-4">
                    <div
                      className="tw:flex tw:items-center tw:justify-center tw:rounded-lg"
                      style={{ width: 36, height: 36, backgroundColor: `color-mix(in srgb, ${stat.color} 8%, transparent)` }}
                    >
                      <stat.icon style={{ width: 18, height: 18, color: stat.color }} />
                    </div>
                  </div>
                  <div className="tw:text-3xl tw:font-semibold tw:mb-1" style={{ color: stat.color }}>{stat.value}</div>
                  <div className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{stat.label}</div>
                  <div className="tw:font-medium tw:mt-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{stat.sub}</div>
                </Card>
              </div>
            ))}
          </div>

          {/* Status breakdown bar */}
          <Card>
            <h3 className="tw:font-semibold tw:mb-6" style={{ fontSize: '1rem', color: 'var(--foreground)' }}>Task Status Overview</h3>
            {/* Segment labels live outside the fill: white-on-tint never cleared AA in either
                theme, and the legend below already has room for counts and percentages. */}
            <div
              className="tw:flex tw:rounded-full overflow-hidden"
              style={{ height: 12, backgroundColor: 'var(--muted)' }}
              role="img"
              aria-label={`Task status split: ${counts.todo} to do (${pendingRate}%), ${counts.in_progress + counts.under_review} active (${inProgressRate}%), ${counts.completed} completed (${completionRate}%)`}
            >
              <div style={{ width: `${pendingRate}%`, backgroundColor: 'var(--warning-foreground)', transition: 'width 0.2s ease' }} />
              <div style={{ width: `${inProgressRate}%`, backgroundColor: 'var(--primary)', transition: 'width 0.2s ease' }} />
              <div style={{ width: `${completionRate}%`, backgroundColor: 'var(--success-foreground)', transition: 'width 0.2s ease' }} />
            </div>
            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:mt-4">
              <Pill color="warning" size="sm" dot>To Do {counts.todo} &middot; {pendingRate}%</Pill>
              <Pill color="coral" size="sm" dot>Active {counts.in_progress + counts.under_review} &middot; {inProgressRate}%</Pill>
              <Pill color="success" size="sm" dot>Completed {counts.completed} &middot; {completionRate}%</Pill>
            </div>
            <p className="tw:mt-2 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
              {counts.in_progress} in progress &middot; {counts.under_review} under review
            </p>
          </Card>

          {/* Workload breakdown */}
          {workloadStats.length > 0 && (
            <Card>
              <h3 className="tw:font-semibold tw:mb-6" style={{ fontSize: '1rem', color: 'var(--foreground)' }}>Workload Breakdown</h3>
              <div className="tw:flex tw:flex-col tw:gap-4">
                {workloadStats.map((cs) => {
                  const rate = cs.total > 0 ? Math.round((cs.completed / cs.total) * 100) : 0
                  return (
                    <div data-ds-ui="" key={cs.context}>
                      <div className="tw:flex tw:items-center tw:justify-between tw:mb-1">
                        <span className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--foreground)' }}>{cs.context}</span>
                        <span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{cs.completed}/{cs.total} tasks &middot; {rate}%</span>
                      </div>
                      <ProgressBar
                        value={rate}
                        color={rate >= 80 ? 'success' : rate >= 50 ? 'coral' : 'warning'}
                        aria-label={`${cs.context} completion`}
                      />
                    </div>
                  )
                })}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
