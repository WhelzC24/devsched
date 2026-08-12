import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import useAuth from '../hooks/useAuth'
import { BarChart3, CheckCircle2, Clock, TrendingUp, Calendar } from 'lucide-react'
import { taskContextLabel } from './taskContext'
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

        const { count } = await supabase
          .from('institutional_events')
          .select('*', { count: 'exact', head: true })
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
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between">
        <div>
          <h2 className="fs-5 fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Progress</h2>
          <p className="mb-0 mt-1" style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>Track your task completion and workload progress</p>
        </div>
      </div>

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
          {/* Overview stats */}
          <div className="row row-cols-2 row-cols-lg-4 g-3">
            <div className="col">
              <Card>
                <div className="d-flex align-items-start justify-content-between mb-2">
                  <div className="d-flex align-items-center justify-content-center rounded-3 bg-success-subtle" style={{ width: 32, height: 32 }}>
                    <CheckCircle2 size={16} className="text-success" />
                  </div>
                  <span className="fw-bold text-success-emphasis" style={{ fontSize: '1.5rem' }}>{completionRate}%</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--color-deep-200)' }}>Completion Rate</div>
                <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{counts.completed} of {counts.total} tasks done</div>
              </Card>
            </div>
            <div className="col">
              <Card>
                <div className="d-flex align-items-start justify-content-between mb-2">
                  <div className="d-flex align-items-center justify-content-center rounded-3 bg-primary-subtle" style={{ width: 32, height: 32 }}>
                    <TrendingUp size={16} className="text-primary" />
                  </div>
                  <span className="fw-bold text-primary" style={{ fontSize: '1.5rem' }}>{inProgressRate}%</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--color-deep-200)' }}>In Progress</div>
                <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{counts.in_progress + counts.under_review} tasks active</div>
              </Card>
            </div>
            <div className="col">
              <Card>
                <div className="d-flex align-items-start justify-content-between mb-2">
                  <div className="d-flex align-items-center justify-content-center rounded-3 bg-warning-subtle" style={{ width: 32, height: 32 }}>
                    <Clock size={16} className="text-warning" />
                  </div>
                  <span className="fw-bold text-warning-emphasis" style={{ fontSize: '1.5rem' }}>{pendingRate}%</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--color-deep-200)' }}>Pending</div>
                <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{counts.todo} tasks not started</div>
              </Card>
            </div>
            <div className="col">
              <Card>
                <div className="d-flex align-items-start justify-content-between mb-2">
                  <div className="d-flex align-items-center justify-content-center rounded-3 bg-primary-subtle" style={{ width: 32, height: 32 }}>
                    <Calendar size={16} className="text-primary" />
                  </div>
                  <span className="fw-bold text-primary-emphasis" style={{ fontSize: '1.5rem' }}>{eventCount}</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--color-deep-200)' }}>Events</div>
                <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>Institutional events this month</div>
              </Card>
            </div>
          </div>

          {/* Status breakdown bar */}
          <Card>
            <h3 className="fw-bold mb-4" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Task Status Overview</h3>
            <div className="d-flex rounded-3 overflow-hidden" style={{ height: 32 }}>
              <div
                className="d-flex align-items-center justify-content-center fw-semibold text-white"
                style={{ width: `${pendingRate}%`, backgroundColor: 'var(--color-amber)', fontSize: '10px', transition: 'width 0.2s ease' }}
                title={`To Do: ${counts.todo}`}
              >
                {pendingRate > 8 && `Todo ${counts.todo}`}
              </div>
              <div
                className="d-flex align-items-center justify-content-center fw-semibold text-white"
                style={{ width: `${inProgressRate}%`, backgroundColor: 'var(--color-accent)', fontSize: '10px', transition: 'width 0.2s ease' }}
                title={`In Progress: ${counts.in_progress + counts.under_review}`}
              >
                {inProgressRate > 8 && `Active ${counts.in_progress + counts.under_review}`}
              </div>
              <div
                className="d-flex align-items-center justify-content-center fw-semibold text-white"
                style={{ width: `${completionRate}%`, backgroundColor: 'var(--color-emerald)', fontSize: '10px', transition: 'width 0.2s ease' }}
                title={`Completed: ${counts.completed}`}
              >
                {completionRate > 8 && `Done ${counts.completed}`}
              </div>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
              <Pill color="warning" size="sm" dot>To Do ({counts.todo})</Pill>
              <Pill color="coral" size="sm" dot>In Progress ({counts.in_progress}) / Under Review ({counts.under_review})</Pill>
              <Pill color="success" size="sm" dot>Completed ({counts.completed})</Pill>
            </div>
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
                        <span style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{cs.completed}/{cs.total} tasks</span>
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
