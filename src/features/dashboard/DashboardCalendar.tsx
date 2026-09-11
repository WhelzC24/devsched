import { format, isToday } from 'date-fns'
import { Link } from 'react-router-dom'
import { Card } from '@/components/base/card/card'
import type { InstitutionEvent } from './dashboardModel'

type DashboardCalendarProps = { today: Date; calendarDays: Array<Date | null>; events: InstitutionEvent[]; search: string }

export function DashboardCalendar({ today, calendarDays, events, search }: DashboardCalendarProps) {
  return <Card className="h-100">
    <div className="d-flex align-items-center justify-content-between mb-4"><h3 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>{format(today, 'MMMM yyyy')}</h3><Link to={`/calendar${search}`} className="fw-medium text-decoration-none" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-accent)' }}>Full View &rarr;</Link></div>
    <div className="d-grid mb-4" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => <div key={`${day}-${index}`} className="text-center fw-semibold py-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{day}</div>)}
      {calendarDays.map((day, index) => {
        if (!day) return <div key={`empty-${index}`} />
        const selected = isToday(day)
        const hasEvent = events.some(event => {
          const eventDate = event.event_date ? new Date(event.event_date) : null
          return eventDate && eventDate.getDate() === day.getDate() && eventDate.getMonth() === day.getMonth()
        })
        return <div key={day.toISOString()} className="text-center py-2 rounded-3 position-relative" style={{ fontSize: 'var(--text-xs)', backgroundColor: selected ? 'var(--color-accent)' : undefined, color: selected ? 'var(--color-canvas)' : 'var(--color-deep-200)', fontWeight: selected ? 700 : undefined }}>{day.getDate()}{hasEvent && !selected && <div className="position-absolute rounded-circle" style={{ bottom: 2, left: '50%', transform: 'translateX(-50%)', width: 4, height: 4, backgroundColor: 'var(--color-accent)' }} />}</div>
      })}
    </div>
    <div className="d-flex flex-column gap-2">
      {events.length === 0 ? <p className="mb-0 py-2 text-center" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>No upcoming institutional events.</p> : events.slice(0, 3).map(event => {
        const eventType = event.event_type === 'exam' ? 'exam' : event.event_type === 'deadline' ? 'deadline' : 'important'
        return <div key={event.id} className="d-flex align-items-center gap-3 px-2 py-1"><div className="rounded-circle flex-shrink-0" style={{ width: 6, height: 6, backgroundColor: eventType === 'important' ? 'var(--color-rose)' : eventType === 'exam' ? 'var(--color-accent-light)' : 'var(--color-amber)' }} /><span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{event.event_date ? format(new Date(event.event_date), 'MMM d') : ''}</span><span className="flex-grow-1" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-100)' }}>{event.title}</span></div>
      })}
    </div>
  </Card>
}
