import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import type { DashboardScheduleItem } from './dashboardModel'

type DashboardScheduleProps = { items: DashboardScheduleItem[]; loading: boolean }

export function DashboardSchedule({ items, loading }: DashboardScheduleProps) {
  return <Card className="h-100">
    <h3 className="fw-bold mb-4 small" style={{ color: 'var(--color-deep-50)' }}>Today's Schedule</h3>
    <div className="d-flex flex-column gap-4">
      {items.map((item, index) => <div key={`${item.time}-${item.title}`} className="d-flex gap-3"><div className="d-flex flex-column align-items-center"><div className="rounded-circle mt-1 flex-shrink-0" style={{ width: 8, height: 8, backgroundColor: item.color === 'rose' ? 'var(--color-rose)' : item.color === 'amber' ? 'var(--color-amber)' : 'var(--color-emerald)' }} />{index < items.length - 1 && <div className="flex-grow-1 mt-1" style={{ width: 1, backgroundColor: 'var(--color-border-warm)' }} />}</div><div className="flex-grow-1 pb-4"><div className="mb-1" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-400)' }}>{item.time}</div><div className="small fw-medium" style={{ color: 'var(--color-deep-100)' }}>{item.title}</div><div className="mt-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{item.location}</div><Pill size="sm" className="mt-2" color={item.color === 'emerald' ? 'success' : item.color === 'rose' ? 'error' : 'warning'}>{item.type}</Pill></div></div>)}
      {loading ? <>{[0, 1].map(index => <Skeleton key={index} style={{ height: 44 }} />)}</> : items.length === 0 && <div className="rounded-3 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}><p className="mb-0 small fw-medium" style={{ color: 'var(--color-deep-100)' }}>Nothing scheduled today</p><p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>Institutional events for today will appear here.</p></div>}
    </div>
  </Card>
}
