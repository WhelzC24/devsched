import { eachDayOfInterval, endOfMonth, format, isToday, startOfMonth } from 'date-fns'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'
import { Card } from '@/components/base/card/card'
import type { InstitutionEvent } from './dashboardModel'

type DashboardCalendarProps = { unavailable?: boolean; today: Date; events: InstitutionEvent[]; search: string }

export function DashboardCalendar({ unavailable = false, today, events, search }: DashboardCalendarProps) {
  const start = startOfMonth(today)
  const calendarDays: Array<Date | null> = [
    ...Array<null>(start.getDay()).fill(null),
    ...eachDayOfInterval({ start, end: endOfMonth(today) }),
  ]
  return <Card className="tw:h-full">
    <div className="ds-dashboard-panel-heading tw:mb-6"><h3 className="tw:font-semibold tw:mb-0 tw:text-sm" style={{ color: 'var(--foreground)' }}>{format(today, 'MMMM yyyy')}</h3><Button href={`/calendar${search}`} color="secondary" size="sm" iconTrailing={ArrowRight}>Full View</Button></div>
    <div className="tw:grid tw:mb-6" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => <div key={`${day}-${index}`} className="tw:text-center tw:font-semibold tw:py-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{day}</div>)}
      {calendarDays.map((day, index) => {
        if (!day) return <div key={`empty-${index}`} />
        const selected = isToday(day)
        const hasEvent = events.some(event => {
          const eventDate = event.event_date ? new Date(event.event_date) : null
          return eventDate && eventDate.getDate() === day.getDate() && eventDate.getMonth() === day.getMonth()
        })
        return <div key={day.toISOString()} className="ds-dashboard-calendar-day tw:rounded-full tw:relative" style={{ fontSize: '.9375rem', backgroundColor: selected ? 'var(--primary)' : undefined, color: selected ? 'var(--primary-foreground)' : 'var(--foreground)', fontWeight: selected ? 700 : undefined }}>{day.getDate()}{hasEvent && !selected && <div className="tw:absolute tw:rounded-full" style={{ bottom: 2, left: '50%', transform: 'translateX(-50%)', width: 4, height: 4, backgroundColor: 'var(--primary)' }} />}</div>
      })}
    </div>
    <div className="tw:flex tw:flex-col tw:gap-2">
      {unavailable ? <p role="status" className="tw:text-sm tw:text-muted-foreground">Events unavailable. Retry above to check upcoming dates.</p> : events.length === 0 ? <p className="tw:mb-0 tw:py-2 tw:text-center" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>No upcoming institutional events.</p> : events.slice(0, 3).map(event => {
        const eventType = event.event_type === 'exam' ? 'exam' : event.event_type === 'deadline' ? 'deadline' : 'important'
        return <div key={event.id} className="tw:flex tw:items-center tw:gap-4 tw:px-2 tw:py-1"><div className="tw:rounded-full tw:shrink-0" style={{ width: 6, height: 6, backgroundColor: eventType === 'important' ? 'var(--destructive)' : eventType === 'exam' ? 'var(--primary)' : 'var(--warning-foreground)' }} /><span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{event.event_date ? format(new Date(event.event_date), 'MMM d') : ''}</span><span className="tw:grow" style={{ fontSize: '.9375rem', color: 'var(--foreground)' }}>{event.title}</span></div>
      })}
    </div>
  </Card>
}
