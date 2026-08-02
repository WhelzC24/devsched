import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import useAuth from '../hooks/useAuth'
import { BarChart3, CheckCircle2, Clock, TrendingUp, Calendar } from 'lucide-react'
import { taskContextLabel } from './taskContext'
import { DashboardSkeleton } from '../components/Skeleton'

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
          .or(`created_by.eq.${user.id},assigned_to.eq.${user.id}`)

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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-deep-50">Progress</h2>
          <p className="text-xs text-deep-300 mt-0.5">Track your task completion and workload progress</p>
        </div>
      </div>

      {loading ? (
        <DashboardSkeleton />
      ) : counts.total === 0 ? (
        <div className="text-center py-12 text-deep-400">
          <BarChart3 className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No tasks yet</p>
          <p className="text-xs text-deep-300 mt-1">Create tasks to see your progress here</p>
        </div>
      ) : (
        <>
          {/* Overview stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="stat-card">
              <div className="flex items-start justify-between mb-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald/8">
                  <CheckCircle2 className="h-4 w-4 text-emerald" />
                </div>
                <span className="text-2xl font-bold text-emerald-dark">{completionRate}%</span>
              </div>
              <div className="text-[11px] text-deep-200">Completion Rate</div>
              <div className="text-[10px] text-deep-400 mt-0.5">{counts.completed} of {counts.total} tasks done</div>
            </div>
            <div className="stat-card">
              <div className="flex items-start justify-between mb-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-light/8">
                  <TrendingUp className="h-4 w-4 text-accent-light" />
                </div>
                <span className="text-2xl font-bold text-accent-light">{inProgressRate}%</span>
              </div>
              <div className="text-[11px] text-deep-200">In Progress</div>
              <div className="text-[10px] text-deep-400 mt-0.5">{counts.in_progress + counts.under_review} tasks active</div>
            </div>
            <div className="stat-card">
              <div className="flex items-start justify-between mb-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber/8">
                  <Clock className="h-4 w-4 text-amber" />
                </div>
                <span className="text-2xl font-bold text-amber-dark">{pendingRate}%</span>
              </div>
              <div className="text-[11px] text-deep-200">Pending</div>
              <div className="text-[10px] text-deep-400 mt-0.5">{counts.todo} tasks not started</div>
            </div>
            <div className="stat-card">
              <div className="flex items-start justify-between mb-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/8">
                  <Calendar className="h-4 w-4 text-accent" />
                </div>
                <span className="text-2xl font-bold text-accent-dark">{eventCount}</span>
              </div>
              <div className="text-[11px] text-deep-200">Events</div>
              <div className="text-[10px] text-deep-400 mt-0.5">Institutional events this month</div>
            </div>
          </div>

          {/* Status breakdown bar */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-bold text-deep-50 mb-4">Task Status Overview</h3>
            <div className="flex h-8 rounded-lg overflow-hidden">
              <div
                className="flex items-center justify-center text-[10px] font-semibold text-white transition-all"
                style={{ width: `${pendingRate}%`, backgroundColor: '#eab308' }}
                title={`To Do: ${counts.todo}`}
              >
                {pendingRate > 8 && `Todo ${counts.todo}`}
              </div>
              <div
                className="flex items-center justify-center text-[10px] font-semibold text-white transition-all"
                style={{ width: `${inProgressRate}%`, backgroundColor: '#d97757' }}
                title={`In Progress: ${counts.in_progress + counts.under_review}`}
              >
                {inProgressRate > 8 && `Active ${counts.in_progress + counts.under_review}`}
              </div>
              <div
                className="flex items-center justify-center text-[10px] font-semibold text-white transition-all"
                style={{ width: `${completionRate}%`, backgroundColor: '#17a34a' }}
                title={`Completed: ${counts.completed}`}
              >
                {completionRate > 8 && `Done ${counts.completed}`}
              </div>
            </div>
            <div className="flex items-center gap-4 mt-3 text-[10px] text-deep-400">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded bg-amber" />
                <span>To Do ({counts.todo})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded bg-accent-light" />
                <span>In Progress ({counts.in_progress}) / Under Review ({counts.under_review})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded bg-emerald" />
                <span>Completed ({counts.completed})</span>
              </div>
            </div>
          </div>

          {/* Workload breakdown */}
          {workloadStats.length > 0 && (
            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-deep-50 mb-4">Workload Breakdown</h3>
              <div className="space-y-3">
                {workloadStats.map((cs) => {
                  const rate = cs.total > 0 ? Math.round((cs.completed / cs.total) * 100) : 0
                  return (
                    <div key={cs.context}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-deep-100">{cs.context}</span>
                        <span className="text-[10px] text-deep-400">{cs.completed}/{cs.total} tasks</span>
                      </div>
                      <div className="progress-bar">
                        <div
                          className={`progress-bar-fill ${rate >= 80 ? 'bg-emerald' : rate >= 50 ? 'bg-accent' : 'bg-amber'}`}
                          style={{ width: `${rate}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
