import { useState, useEffect } from 'react'
import { CalendarRange } from 'lucide-react'
import { toast } from 'sonner'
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

function WorkloadHeatmap() {
  const { user } = useAuth()
  const userId = user?.id
  const [heatmapGrid, setHeatmapGrid] = useState<HeatmapCell[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadHeatmap() {
      setLoading(true)
      try {
        if (!userId) { setHeatmapGrid([]); return }

        const now = new Date()
        const year = now.getFullYear()
        const month = String(now.getMonth() + 1).padStart(2, '0')
        const daysInMonth = new Date(year, now.getMonth() + 1, 0).getDate()
        const firstDay = `${year}-${month}-01`
        const lastDay = `${year}-${month}-${daysInMonth}`

        const { data: sections } = await supabase
          .from('course_sections')
          .select('id')
          .eq('instructor_id', userId)
        const sectionIds = (sections ?? []).map(s => s.id)
        if (sectionIds.length === 0) { setHeatmapGrid([]); return }

        const { data: enrollments } = await supabase
          .from('enrollments')
          .select('student_id')
          .in('section_id', sectionIds)
        const studentIds = Array.from(new Set((enrollments ?? []).map(e => e.student_id)))
        if (studentIds.length === 0) { setHeatmapGrid([]); return }

        const { data: tasks } = await supabase
          .from('tasks')
          .select('due_date')
          .in('assigned_to', studentIds)
          .gte('due_date', firstDay)
          .lte('due_date', lastDay)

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

        setHeatmapGrid(grid)
      } catch (err) {
        console.error('Failed to load heatmap:', err)
        setHeatmapGrid([])
        toast.error('Failed to load workload heatmap')
      } finally {
        setLoading(false)
      }
    }
    loadHeatmap()
  }, [userId])

  // Escalating gold → amber → coral intensity scale, rose reserved for detected bottlenecks.
  function getHeatBg(density: number, bottleneck: boolean) {
    if (bottleneck) return 'var(--color-rose)'
    if (density > 0.7) return 'var(--color-accent)'
    if (density > 0.5) return 'var(--color-amber)'
    if (density > 0.3) return 'color-mix(in srgb, var(--color-gold) 70%, transparent)'
    if (density > 0) return 'color-mix(in srgb, var(--color-gold) 25%, transparent)'
    return 'var(--color-surface-warm)'
  }

  function getHeatTextColor(density: number, bottleneck: boolean) {
    if (bottleneck || density > 0.5) return '#fff'
    if (density > 0) return 'var(--color-gold-dark)'
    return 'var(--color-deep-400)'
  }

  const now = new Date()
  const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const firstWeekday = new Date(now.getFullYear(), now.getMonth(), 1).getDay()
  const totalTasks = heatmapGrid.reduce((sum, c) => sum + (c.count || 0), 0)

  return (
    <Card>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <div>
          <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Student Workload Heatmap – {monthName}</h3>
          <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
            Aggregate task density per day ({totalTasks} task{totalTasks === 1 ? '' : 's'} across your students)
          </p>
        </div>
        <button
          onClick={() => document.getElementById('student-workload-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="btn btn-link p-0 fw-semibold text-decoration-none flex-shrink-0"
          style={{ fontSize: 'var(--text-xs)', color: 'var(--color-accent)' }}
        >
          Full Analysis →
        </button>
      </div>
      {loading ? (
        <>
          <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {WEEKDAY_LABELS.map(({ short }, i) => (
              <div key={`wh-skel-h-${i}`} className="text-center fw-semibold pb-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }} aria-hidden="true">{short}</div>
            ))}
          </div>
          <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {Array.from({ length: 35 }).map((_, i) => (
              <Skeleton key={`wh-skel-${i}`} style={{ aspectRatio: '1 / 1' }} />
            ))}
          </div>
        </>
      ) : heatmapGrid.length === 0 ? (
        <div className="rounded-3 border border-dashed p-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
          <CalendarRange className="mb-3" size={32} style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} aria-hidden="true" />
          <p className="small fw-semibold mb-0" style={{ color: 'var(--color-deep-100)' }}>No task data for this month</p>
          <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>
            Density appears once students in your handled sections have tasks due in {monthName}.
          </p>
        </div>
      ) : (
        <>
          <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {WEEKDAY_LABELS.map(({ short, long }, i) => (
              <div key={`wh-${i}`} className="text-center fw-semibold pb-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
                <span aria-hidden="true">{short}</span>
                <span className="visually-hidden">{long}</span>
              </div>
            ))}
          </div>
          <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`wh-pad-${i}`} aria-hidden="true" />
            ))}
            {heatmapGrid.map((cell, i) => (
              <div
                key={i}
                className="rounded-2 d-flex align-items-center justify-content-center fw-semibold"
                style={{ aspectRatio: '1 / 1', fontSize: 'var(--text-2xs)', backgroundColor: getHeatBg(cell.density, cell.bottleneck), color: getHeatTextColor(cell.density, cell.bottleneck), transition: 'background-color 150ms ease' }}
                title={`${monthName} ${cell.day}: ${cell.count} ${cell.count === 1 ? 'task' : 'tasks'} due (${Math.round(cell.density * 100)}% of the busiest day)${cell.bottleneck ? ' — bottleneck risk' : ''}`}
                aria-label={`${monthName} ${cell.day}: ${cell.count} ${cell.count === 1 ? 'task' : 'tasks'} due${cell.bottleneck ? ', bottleneck risk' : ''}`}
              >
                {cell.day}
              </div>
            ))}
          </div>
          <p className="mb-2" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
            Shading shows how many tasks are due that day — every cell is also labelled with its exact count, so colour is never the only cue.
          </p>
          <div className="d-flex flex-wrap align-items-center gap-4" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
            <div className="d-flex align-items-center gap-2">
              <span>Fewer tasks due</span>
              {['var(--color-surface-warm)', 'color-mix(in srgb, var(--color-gold) 25%, transparent)', 'color-mix(in srgb, var(--color-gold) 70%, transparent)', 'var(--color-amber)', 'var(--color-accent)'].map((c, i) => (
                <div key={i} className="rounded-1 border" style={{ width: 12, height: 12, borderColor: 'var(--color-border-cream)', backgroundColor: c }} aria-hidden="true" />
              ))}
              <span>More tasks due</span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <div className="rounded-1" style={{ width: 12, height: 12, backgroundColor: 'var(--color-rose)' }} aria-hidden="true" />
              <span>Bottleneck risk — well above this month&rsquo;s daily average</span>
            </div>
          </div>
        </>
      )}
    </Card>
  )
}

export default WorkloadHeatmap
