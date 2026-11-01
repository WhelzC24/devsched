import { useDashboardMetric } from '../../features/dashboard/useDashboardMetric'
import { DashboardResourceStatus } from '../../features/dashboard/DashboardResourceStatus'
import { CalendarRange } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import useAuth from '../../hooks/useAuth'
import { Card } from '@/components/base/card/card'
import { Skeleton } from '../../components/Skeleton'

/** Sunday-first, matching `Date.prototype.getDay()` — the grid's leading blank cells are
 *  `getDay()` of the 1st, so the column order has to start on Sunday too. */
const WEEKDAY_LABELS = [
  { short: 'S', long: 'Sunday' },
  { short: 'M', long: 'Monday' },
  { short: 'T', long: 'Tuesday' },
  { short: 'W', long: 'Wednesday' },
  { short: 'T', long: 'Thursday' },
  { short: 'F', long: 'Friday' },
  { short: 'S', long: 'Saturday' },
]

type HeatmapCell = {
  day: number
  density: number
  bottleneck: boolean
  count: number
}

const workloadSubscriptions = ['course_sections', 'enrollments', 'tasks'].map(table => ({ table }))

function WorkloadHeatmap() {
  const { user } = useAuth()
  const userId = user?.id
  const nowKey = new Date()
  const metric = useDashboardMetric<HeatmapCell[]>(userId, `instructor-heatmap:${nowKey.getFullYear()}-${nowKey.getMonth()}`, async () => {
        const now = new Date()
        const year = now.getFullYear()
        const month = String(now.getMonth() + 1).padStart(2, '0')
        const daysInMonth = new Date(year, now.getMonth() + 1, 0).getDate()
        const firstDay = `${year}-${month}-01`
        const lastDay = `${year}-${month}-${daysInMonth}`

        const { data: sections, error: sectionError } = await supabase
          .from('course_sections')
          .select('id')
          .eq('instructor_id', userId)
        if (sectionError) throw sectionError
        const sectionIds = (sections ?? []).map(s => s.id)
        if (sectionIds.length === 0) return []

        const { data: enrollments, error: enrollmentError } = await supabase
          .from('enrollments')
          .select('student_id')
          .in('section_id', sectionIds)
        if (enrollmentError) throw enrollmentError
        const studentIds = Array.from(new Set((enrollments ?? []).map(e => e.student_id)))
        if (studentIds.length === 0) return []

        const { data: tasks, error: taskError } = await supabase
          .from('tasks')
          .select('due_date')
          .in('assigned_to', studentIds)
          .gte('due_date', firstDay)
          .lte('due_date', lastDay)

        if (taskError) throw taskError
        // Count tasks per day
        const countByDay: Record<string, number> = {}
        if (tasks) {
          for (const t of tasks) {
            if (!t.due_date) continue
            const dayNum = parseInt(t.due_date.split('-')[2], 10)
            countByDay[dayNum] = (countByDay[dayNum] || 0) + 1
          }
        }

        // Find max density for normalization
        const allCounts = Object.values(countByDay)
        const maxCount = allCounts.length > 0 ? Math.max(...allCounts) : 1
        const avgCount = allCounts.length > 0
          ? allCounts.reduce((a, b) => a + b, 0) / allCounts.length
          : 0

        // Build grid
        const grid = Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1
          const count = countByDay[day] || 0
          const density = maxCount > 0 ? count / maxCount : 0
          const isBottleneck = count > avgCount * 1.5 && count >= 2
          return { day, density: Math.min(density, 1), bottleneck: isBottleneck, count }
        })

    return grid
  }, workloadSubscriptions)
  const heatmapGrid = metric.data ?? []
  const loading = metric.loading && !metric.data

  // Higher density uses stronger Forest fills; bottlenecks retain a labeled danger cue.
  function getHeatBg(density: number, bottleneck: boolean) {
    if (bottleneck) return 'var(--destructive)'
    if (density > 0.7) return 'var(--primary)'
    if (density > 0.5) return 'var(--warning)'
    if (density > 0.3) return 'color-mix(in srgb, var(--primary) 30%, var(--card))'
    if (density > 0) return 'var(--secondary)'
    return 'var(--muted)'
  }

  function getHeatTextColor(density: number, bottleneck: boolean) {
    if (bottleneck) return 'var(--destructive-foreground)'
    if (density > 0.7) return 'var(--primary-foreground)'
    if (density > 0.5) return 'var(--warning-foreground)'
    if (density > 0) return 'var(--foreground)'
    return 'var(--muted-foreground)'
  }

  const now = new Date()
  const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const firstWeekday = new Date(now.getFullYear(), now.getMonth(), 1).getDay()
  const totalTasks = heatmapGrid.reduce((sum, c) => sum + (c.count || 0), 0)

  return (
    <Card>
      <div className="tw:flex tw:items-center tw:justify-between tw:mb-4">
        <div>
          <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Student Workload Heatmap – {monthName}</h3>
          <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
            Aggregate task density per day ({totalTasks} task{totalTasks === 1 ? '' : 's'} across your students)
          </p>
        </div>
        <button
          onClick={() => document.getElementById('student-workload-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:p-0 tw:font-semibold tw:no-underline tw:shrink-0"
          style={{ fontSize: '.8125rem', color: 'var(--primary)' }}
        >
          Full Analysis →
        </button>
      </div>
      <DashboardResourceStatus label="Student workload heatmap" resource={metric} />
      {loading ? (
        <>
          <div className="tw:grid tw:gap-2 tw:mb-4" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {WEEKDAY_LABELS.map(({ short }, i) => (
              <div key={`wh-skel-h-${i}`} className="tw:text-center tw:font-semibold tw:pb-1" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }} aria-hidden="true">{short}</div>
            ))}
          </div>
          <div className="tw:grid tw:gap-2 tw:mb-4" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {Array.from({ length: 35 }).map((_, i) => (
              <Skeleton key={`wh-skel-${i}`} style={{ aspectRatio: '1 / 1' }} />
            ))}
          </div>
        </>
      ) : metric.data === undefined ? null : heatmapGrid.length === 0 ? (
        <div className="tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
          <CalendarRange className="tw:mb-4" size={32} style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
          <p className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>No task data for this month</p>
          <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>
            Density appears once students in your handled sections have tasks due in {monthName}.
          </p>
        </div>
      ) : (
        <>
          <div className="tw:grid tw:gap-2 tw:mb-4" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {WEEKDAY_LABELS.map(({ short, long }, i) => (
              <div key={`wh-${i}`} className="tw:text-center tw:font-semibold tw:pb-1" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
                <span aria-hidden="true">{short}</span>
                <span className="tw:sr-only">{long}</span>
              </div>
            ))}
          </div>
          <div className="tw:grid tw:gap-2 tw:mb-4" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`wh-pad-${i}`} aria-hidden="true" />
            ))}
            {heatmapGrid.map((cell, i) => (
              <div
                key={i}
                className="tw:rounded-md tw:flex tw:items-center tw:justify-center tw:font-semibold"
                style={{ aspectRatio: '1 / 1', fontSize: '.75rem', backgroundColor: getHeatBg(cell.density, cell.bottleneck), color: getHeatTextColor(cell.density, cell.bottleneck), transition: 'background-color 150ms ease' }}
                title={`${monthName} ${cell.day}: ${cell.count} ${cell.count === 1 ? 'task' : 'tasks'} due (${Math.round(cell.density * 100)}% of the busiest day)${cell.bottleneck ? ' — bottleneck risk' : ''}`}
                aria-label={`${monthName} ${cell.day}: ${cell.count} ${cell.count === 1 ? 'task' : 'tasks'} due${cell.bottleneck ? ', bottleneck risk' : ''}`}
              >
                {cell.day}
              </div>
            ))}
          </div>
          <p className="tw:mb-2" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
            Shading shows how many tasks are due that day — every cell is also labelled with its exact count, so colour is never the only cue.
          </p>
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-6" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
            <div className="tw:flex tw:items-center tw:gap-2">
              <span>Fewer tasks due</span>
              {['var(--muted)', 'color-mix(in srgb, var(--primary) 25%, transparent)', 'color-mix(in srgb, var(--primary) 70%, transparent)', 'var(--warning-foreground)', 'var(--primary)'].map((c, i) => (
                <div key={i} className="tw:rounded-sm tw:border" style={{ width: 12, height: 12, borderColor: 'var(--border)', backgroundColor: c }} aria-hidden="true" />
              ))}
              <span>More tasks due</span>
            </div>
            <div className="tw:flex tw:items-center tw:gap-2">
              <div className="tw:rounded-sm" style={{ width: 12, height: 12, backgroundColor: 'var(--destructive)' }} aria-hidden="true" />
              <span>Bottleneck risk — well above this month&rsquo;s daily average</span>
            </div>
          </div>
        </>
      )}
    </Card>
  )
}

export default WorkloadHeatmap
