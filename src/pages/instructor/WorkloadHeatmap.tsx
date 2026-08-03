import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import useAuth from '../../hooks/useAuth'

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

  useEffect(() => {
    async function loadHeatmap() {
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
      }
    }
    loadHeatmap()
  }, [userId])

  function getHeatColor(density: number, bottleneck: boolean) {
    if (bottleneck) return 'bg-rose'
    if (density > 0.7) return 'bg-accent'
    if (density > 0.5) return 'bg-accent-light'
    if (density > 0.3) return 'bg-accent-dark/60'
    return 'bg-deep-600/40'
  }

  const now = new Date()
  const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const totalTasks = heatmapGrid.reduce((sum, c) => sum + (c.count || 0), 0)

  return (
    <div className="glass-card p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-deep-50">Student Workload Heatmap – {monthName}</h3>
          <p className="text-[10px] text-deep-400 mt-0.5">
            Aggregate task density per day ({totalTasks} tasks across your students)
          </p>
        </div>
        <button
          onClick={() => document.getElementById('student-workload-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="text-xs text-accent-light hover:text-accent font-medium"
        >
          Full Analysis →
        </button>
      </div>
      {heatmapGrid.length === 0 ? (
        <div className="text-center py-8 text-deep-400 text-xs">No task data for this month.</div>
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1.5 mb-3">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <div key={`wh-${i}`} className="text-center text-[9px] font-semibold text-deep-400 pb-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5 mb-3">
            {heatmapGrid.map((cell, i) => (
              <div
                key={i}
                className={`aspect-square rounded-md flex items-center justify-center text-[9px] font-semibold transition-colors ${getHeatColor(cell.density, cell.bottleneck)} ${
                  cell.bottleneck ? 'text-white' : cell.density > 0.5 ? 'text-white/80' : 'text-deep-400'
                }`}
                title={`${monthName} ${cell.day}: ${Math.round(cell.density * 100)}% load${cell.bottleneck ? ' ⚠ Bottleneck' : ''} (${cell.count} tasks)`}
              >
                {cell.day}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 text-[10px] text-deep-400">
            <div className="flex items-center gap-1.5">
              <span>Less</span>
              {['bg-deep-600/40', 'bg-accent-dark/60', 'bg-accent-light', 'bg-accent'].map((c, i) => (
                <div key={i} className={`w-3 h-3 rounded ${c}`} />
              ))}
              <span>More</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="size-3 rounded bg-rose" />
              <span>Bottleneck risk</span>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default WorkloadHeatmap
