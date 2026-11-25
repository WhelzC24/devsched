import type { ReactNode } from 'react'
import { CalendarRange } from 'lucide-react'
import { Card } from '@/components/base/card/card'
import { Skeleton } from '../../components/Skeleton'
import type { HeatmapCell } from './workloadHeatmap'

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

type Props = {
  now: Date
  cells?: HeatmapCell[]
  loading: boolean
  title: string
  describeTotal: (total: number) => string
  emptyDescription: string
  action?: ReactNode
  status?: ReactNode
}

export function DashboardWorkloadHeatmap({ now, cells, loading, title, describeTotal, emptyDescription, action, status }: Props) {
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

  const heatmapGrid = cells ?? []
  const monthLabel = now.toLocaleDateString('en-US', { month: 'long' })
  const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const firstWeekday = new Date(now.getFullYear(), now.getMonth(), 1).getDay()
  const totalTasks = heatmapGrid.reduce((sum, c) => sum + (c.count || 0), 0)

  return (
    <Card>
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:mb-4">
        <div>
          <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>{title} &ndash; {monthName}</h3>
          <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
            {cells && describeTotal(totalTasks)}
          </p>
        </div>
        {action}
      </div>
      {status}
      {loading ? (
        <>
          <div className="tw:grid tw:gap-2 tw:mb-4" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            {WEEKDAY_LABELS.map(({ short }, i) => (
              <div key={`wh-skel-h-${i}`} className="tw:text-center tw:font-semibold tw:pb-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }} aria-hidden="true">{short}</div>
            ))}
          </div>
          <div className="tw:grid tw:gap-2 tw:mb-4" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            {Array.from({ length: 35 }).map((_, i) => (
              <Skeleton key={`wh-skel-${i}`} style={{ aspectRatio: '1 / 1' }} />
            ))}
          </div>
        </>
      ) : cells === undefined ? null : totalTasks === 0 ? (
        <div className="tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
          <CalendarRange className="tw:mb-4" size={32} style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
          <p className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>No task data for this month</p>
          <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>
            {emptyDescription}
          </p>
        </div>
      ) : (
        <>
          <div className="tw:grid tw:gap-2 tw:mb-4" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            {WEEKDAY_LABELS.map(({ short, long }, i) => (
              <div key={`wh-${i}`} className="tw:text-center tw:font-semibold tw:pb-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                <span aria-hidden="true">{short}</span>
                <span className="tw:sr-only">{long}</span>
              </div>
            ))}
          </div>
          <div className="tw:grid tw:gap-2 tw:mb-4" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`wh-pad-${i}`} aria-hidden="true" />
            ))}
            {heatmapGrid.map((cell) => (
              <div
                key={cell.day}
                role="img"
                className="tw:rounded-md tw:flex tw:items-center tw:justify-center tw:flex-col tw:leading-tight tw:font-semibold"
                style={{ aspectRatio: '1 / 1', fontSize: '.875rem', backgroundColor: getHeatBg(cell.density, cell.bottleneck), color: getHeatTextColor(cell.density, cell.bottleneck), transition: 'background-color 150ms ease' }}
                title={`${monthLabel} ${cell.day}: ${cell.count} ${cell.count === 1 ? 'task' : 'tasks'} due (${Math.round(cell.density * 100)}% of the busiest day)${cell.bottleneck ? ' — bottleneck risk' : ''}`}
                aria-label={`${monthLabel} ${cell.day}: ${cell.count} ${cell.count === 1 ? 'task' : 'tasks'} due${cell.bottleneck ? ', bottleneck risk' : ''}`}
              >
                <span>{cell.day}</span>
                {cell.count > 0 && <span className="tw:text-[0.75rem]">{cell.count}</span>}
              </div>
            ))}
          </div>
          <p className="tw:mb-2" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
            Shading shows how many tasks are due that day — every cell is also labelled with its exact count, so colour is never the only cue.
          </p>
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-6" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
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
