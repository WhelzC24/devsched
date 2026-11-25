import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import type { DashboardScheduleItem } from './dashboardModel'

type DashboardScheduleProps = { unavailable?: boolean; items: DashboardScheduleItem[]; loading: boolean }

export function DashboardSchedule({ unavailable = false, items, loading }: DashboardScheduleProps) {
  return <Card className="tw:h-full">
    <h3 className="tw:font-semibold tw:mb-6 tw:text-sm" style={{ color: 'var(--foreground)' }}>Today's Schedule</h3>
    <div className="tw:flex tw:flex-col tw:gap-6">
      {items.map((item, index) => <div key={`${item.time}-${item.title}`} className="tw:flex tw:gap-4"><div className="tw:flex tw:flex-col tw:items-center"><div className="tw:rounded-full tw:mt-1 tw:shrink-0" style={{ width: 8, height: 8, backgroundColor: item.color === 'rose' ? 'var(--destructive)' : item.color === 'amber' ? 'var(--warning-foreground)' : 'var(--success-foreground)' }} />{index < items.length - 1 && <div className="tw:grow tw:mt-1" style={{ width: 1, backgroundColor: 'var(--border)' }} />}</div><div className="tw:grow tw:pb-6"><div className="tw:mb-1" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{item.time}</div><div className="tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>{item.title}</div><div className="tw:mt-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{item.location}</div><Pill size="sm" className="tw:mt-2" color={item.color === 'emerald' ? 'success' : item.color === 'rose' ? 'error' : 'warning'}>{item.type}</Pill></div></div>)}
      {loading ? <>{[0, 1].map(index => <Skeleton key={index} style={{ height: 44 }} />)}</> : unavailable ? <p role="status" className="tw:text-sm tw:text-muted-foreground">Data unavailable. Retry above to refresh this panel.</p> : items.length === 0 && <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-8 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}><p className="tw:mb-0 tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>Nothing scheduled today</p><p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Institutional events for today will appear here.</p></div>}
    </div>
  </Card>
}
