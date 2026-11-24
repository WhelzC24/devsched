import { getDaysInMonth, isSameMonth, parseISO } from 'date-fns'

export type HeatmapCell = {
  day: number
  density: number
  bottleneck: boolean
  count: number
}

export function buildWorkloadHeatmap(month: Date, dueDates: (string | null)[]): HeatmapCell[] {
  const daysInMonth = getDaysInMonth(month)
  // Count tasks per day
  const countByDay: Record<string, number> = {}
  for (const dueDate of dueDates) {
    if (!dueDate) continue
    const date = parseISO(dueDate)
    if (!isSameMonth(date, month)) continue
    const day = date.getDate()
    countByDay[day] = (countByDay[day] || 0) + 1
  }

  // Find max density for normalization
  const allCounts = Object.values(countByDay)
  const maxCount = allCounts.length > 0 ? Math.max(...allCounts) : 1
  const avgCount = allCounts.length > 0
    ? allCounts.reduce((a, b) => a + b, 0) / allCounts.length
    : 0

  // Build grid
  return Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1
    const count = countByDay[day] || 0
    const density = maxCount > 0 ? count / maxCount : 0
    const isBottleneck = count > avgCount * 1.5 && count >= 2
    return { day, density: Math.min(density, 1), bottleneck: isBottleneck, count }
  })
}
