import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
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

export default function Progress() {
  const { user } = useAuth()
  const [counts, setCounts] = useState<TaskCounts>({ todo: 0, in_progress: 0, under_review: 0, completed: 0, cancelled: 0, total: 0 })
  const [loading, setLoading] = useState(true)
  const [workloadStats, setWorkloadStats] = useState<{ context: string; total: number; completed: number }[]>([])
  const [eventCount, setEventCount] = useState(0)

  useEffect(() => {
    async function load() {
      try {
        if (!user?.id) return

        const { data: tasks } = await supabase
          .from('tasks')
          .select('status, section_id, project_id')

        if (!tasks) return

        const todo = tasks.filter(t => t.status === 'todo').length
        const inProgress = tasks.filter(t => t.status === 'in_progress').length
        const underReview = tasks.filter(t => t.status === 'under_review').length
        const completed = tasks.filter(t => t.status === 'completed').length
        const cancelled = tasks.filter(t => t.status === 'cancelled').length

        setCounts({ todo, in_progress: inProgress, under_review: underReview, completed, cancelled, total: tasks.length })

        const byContext: Record<string, { total: number; completed: number }> = {}
        tasks.forEach(t => {
          const context = taskContextLabel(t)
          if (!byContext[context]) byContext[context] = { total: 0, completed: 0 }
          byContext[context].total++
          if (t.status === 'completed') byContext[context].completed++
        })
        setWorkloadStats(Object.entries(byContext).map(([context, stats]) => ({
          context,
          total: stats.total,
          completed: stats.completed,
        })))

        // `head: true` makes PostgREST answer with count headers and no body, which Chrome
        // logs as net::ERR_ABORTED on every load. A 1-row GET carries the same exact count.
        const { count } = await supabase
          .from('institutional_events')
          .select('id', { count: 'exact' })
          .limit(1)
        setEventCount(count || 0)

      } catch (err) {
        console.error('Failed to load progress:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user?.id])

  const completionRate = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0
  const inProgressRate = counts.total > 0 ? Math.round(((counts.in_progress + counts.under_review) / counts.total) * 100) : 0
  const pendingRate = counts.total > 0 ? Math.round((counts.todo / counts.total) * 100) : 0

  return (
    <div className="d-flex flex-column gap-4">
      {/* The page title and subtitle are rendered once by the app shell header (Layout.tsx). */}

      {loading ? (
        <DashboardSkeleton />
      ) : counts.total === 0 ? (
        <Card className="border-2 border-dashed text-center py-5" style={{ borderColor: 'var(--color-border-warm)' }}>
          <BarChart3 size={40} className="mx-auto mb-3" style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} />
          <p className="mb-0" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-deep-100)' }}>No tasks yet</p>
          <p className="mt-1 mx-auto mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-300)', maxWidth: '20rem' }}>
            Create a task from My Tasks, a course assignment, or a project to start tracking your completion rate and workload here.
          </p>
        </Card>
      ) : (
        <>
          {/* Overview stats — same shape/tint mechanism as the Dashboard stat row: a soft
              color-mix roundel, the value in the accent color, then label + sub-label. */}
          <div className="row row-cols-2 row-cols-lg-4 g-3">
            {[
              { icon: CheckCircle2, label: 'Completion Rate', value: `${completionRate}%`, sub: `${counts.completed} of ${counts.total} tasks done`, color: 'var(--color-emerald)' },
              { icon: TrendingUp, label: 'In Progress', value: `${inProgressRate}%`, sub: `${counts.in_progress + counts.under_review} tasks active`, color: 'var(--color-accent)' },
              { icon: Clock, label: 'Pending', value: `${pendingRate}%`, sub: `${counts.todo} tasks not started`, color: 'var(--color-amber)' },
              { icon: Calendar, label: 'Events', value: String(eventCount), sub: 'Institutional events this month', color: 'var(--color-purple-dark)' },
            ].map((stat, i) => (
              <div className="col" key={i}>
                <Card className="h-100">
                  <div className="d-flex align-items-start justify-content-between mb-3">
                    <div
                      className="d-flex align-items-center justify-content-center rounded-3"
                      style={{ width: 36, height: 36, backgroundColor: `color-mix(in srgb, ${stat.color} 8%, transparent)` }}
                    >
                      <stat.icon style={{ width: 18, height: 18, color: stat.color }} />
                    </div>
                  </div>
                  <div className="fs-3 fw-bold mb-1" style={{ color: stat.color }}>{stat.value}</div>
                  <div className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{stat.label}</div>
                  <div className="fw-medium mt-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{stat.sub}</div>
                </Card>
              </div>
            ))}
          </div>

          {/* Status breakdown bar */}
          <Card>
            <h3 className="fw-bold mb-4" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Task Status Overview</h3>
            {/* Segment labels live outside the fill: white-on-tint never cleared AA in either
                theme, and the legend below already has room for counts and percentages. */}
            <div
              className="d-flex rounded-pill overflow-hidden"
              style={{ height: 12, backgroundColor: 'var(--color-surface-warm)' }}
              role="img"
              aria-label={`Task status split: ${counts.todo} to do (${pendingRate}%), ${counts.in_progress + counts.under_review} active (${inProgressRate}%), ${counts.completed} completed (${completionRate}%)`}
            >
              <div style={{ width: `${pendingRate}%`, backgroundColor: 'var(--color-amber)', transition: 'width 0.2s ease' }} />
              <div style={{ width: `${inProgressRate}%`, backgroundColor: 'var(--color-accent)', transition: 'width 0.2s ease' }} />
              <div style={{ width: `${completionRate}%`, backgroundColor: 'var(--color-emerald)', transition: 'width 0.2s ease' }} />
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
              <Pill color="warning" size="sm" dot>To Do {counts.todo} &middot; {pendingRate}%</Pill>
              <Pill color="coral" size="sm" dot>Active {counts.in_progress + counts.under_review} &middot; {inProgressRate}%</Pill>
              <Pill color="success" size="sm" dot>Completed {counts.completed} &middot; {completionRate}%</Pill>
            </div>
            <p className="mt-2 mb-0" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>
              {counts.in_progress} in progress &middot; {counts.under_review} under review
            </p>
          </Card>

          {/* Workload breakdown */}
          {workloadStats.length > 0 && (
            <Card>
              <h3 className="fw-bold mb-4" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Workload Breakdown</h3>
              <div className="d-flex flex-column gap-3">
                {workloadStats.map((cs) => {
                  const rate = cs.total > 0 ? Math.round((cs.completed / cs.total) * 100) : 0
                  return (
                    <div key={cs.context}>
                      <div className="d-flex align-items-center justify-content-between mb-1">
                        <span className="fw-medium" style={{ fontSize: '12px', color: 'var(--color-deep-100)' }}>{cs.context}</span>
                        <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{cs.completed}/{cs.total} tasks &middot; {rate}%</span>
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
