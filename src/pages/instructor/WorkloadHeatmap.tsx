import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import useAuth from '../../hooks/useAuth'
import { Card } from '@/components/base/card/card'
import { Skeleton } from '../../components/Skeleton'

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
          <p className="mt-1 mb-0" style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)' }}>
            Aggregate task density per day ({totalTasks} tasks across your students)
          </p>
        </div>
        <button
          onClick={() => document.getElementById('student-workload-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="btn btn-link p-0 small fw-semibold text-decoration-none flex-shrink-0"
          style={{ color: 'var(--color-accent)' }}
        >
          Full Analysis →
        </button>
      </div>
      {loading ? (
        <>
          <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <div key={`wh-skel-h-${i}`} className="text-center fw-semibold pb-1" style={{ fontSize: '0.5625rem', color: 'var(--color-deep-400)' }}>{d}</div>
            ))}
          </div>
          <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {Array.from({ length: 35 }).map((_, i) => (
              <Skeleton key={`wh-skel-${i}`} className="rounded-1" style={{ aspectRatio: '1 / 1' }} />
            ))}
          </div>
        </>
      ) : heatmapGrid.length === 0 ? (
        <div className="rounded-1 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
          <p className="small fw-medium" style={{ color: 'var(--color-deep-200)' }}>No task data for this month</p>
          <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>Density will appear once your students have tasks due.</p>
        </div>
      ) : (
        <>
          <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <div key={`wh-${i}`} className="text-center fw-semibold pb-1" style={{ fontSize: '0.5625rem', color: 'var(--color-deep-400)' }}>{d}</div>
            ))}
          </div>
          <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`wh-pad-${i}`} aria-hidden="true" />
            ))}
            {heatmapGrid.map((cell, i) => (
              <div
                key={i}
                className="rounded-1 d-flex align-items-center justify-content-center fw-semibold"
                style={{ aspectRatio: '1 / 1', fontSize: '0.5625rem', backgroundColor: getHeatBg(cell.density, cell.bottleneck), color: getHeatTextColor(cell.density, cell.bottleneck), transition: 'background-color 150ms ease' }}
                title={`${monthName} ${cell.day}: ${Math.round(cell.density * 100)}% load${cell.bottleneck ? ' ⚠ Bottleneck' : ''} (${cell.count} tasks)`}
                aria-label={`${monthName} ${cell.day}: ${cell.count} tasks${cell.bottleneck ? ', bottleneck risk' : ''}`}
              >
                {cell.day}
              </div>
            ))}
          </div>
          <div className="d-flex align-items-center gap-4" style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)' }}>
            <div className="d-flex align-items-center gap-2">
              <span>Less</span>
              {['var(--color-surface-warm)', 'color-mix(in srgb, var(--color-gold) 25%, transparent)', 'color-mix(in srgb, var(--color-gold) 70%, transparent)', 'var(--color-amber)', 'var(--color-accent)'].map((c, i) => (
                <div key={i} className="rounded-1 border" style={{ width: 12, height: 12, borderColor: 'var(--color-border-cream)', backgroundColor: c }} />
              ))}
              <span>More</span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <div className="rounded-1" style={{ width: 12, height: 12, backgroundColor: 'var(--color-rose)' }} />
              <span>Bottleneck risk</span>
            </div>
          </div>
        </>
      )}
    </Card>
  )
}

export default WorkloadHeatmap
