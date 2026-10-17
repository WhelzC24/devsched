import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { Calendar, CalendarClock, Plus, Download, Clock, MapPin, RefreshCw } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { formatCalendarTimeRange } from '../../features/academic-calendar/calendarEventModel'

// Indexed by `Date.prototype.getDay()`, which is Sunday-based (0 = Sunday).
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const WEEKDAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']

type ScheduleEntry = {
  time: string
  course: string
  room: string
  section: string
}

type DeadlineEntry = {
  date: string
  title: string
  course: string
  submissions: string
}

type InstitutionalEventRow = {
  event_date: string | null
  start_time: string | null
  end_time: string | null
  title: string
  description: string | null
  location: string | null
}

type ClassScheduleRow = {
  event_date: string
  start_time: string | null
  end_time: string | null
  title: string
  location: string | null
  sectionLabel: string
}

function formatDate(d: Date) {
  return format(d, 'yyyy-MM-dd')
}

export default function ScheduleTab() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const search = searchParams.toString() ? `?${searchParams.toString()}` : ''
  const [scheduleData, setScheduleData] = useState<Record<string, ScheduleEntry[]>>({})
  const [deadlines, setDeadlines] = useState<DeadlineEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [failedSources, setFailedSources] = useState<string[]>([])
  const [refreshKey, setRefreshKey] = useState(0)
  const lastSuccessfulClasses = useRef<{ campus: ClassScheduleRow[]; course: ClassScheduleRow[] }>({ campus: [], course: [] })
  const [week] = useState(() => {
    const now = new Date()
    const monday = new Date(now)
    const dayOfWeek = monday.getDay() // 0=Sun, 1=Mon...
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    monday.setDate(monday.getDate() + diffToMonday)

    const friday = new Date(monday)
    friday.setDate(monday.getDate() + 4)

    return {
      todayIso: formatDate(now),
      mondayIso: formatDate(monday),
      fridayIso: formatDate(friday),
      label: `Week · ${monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}–${friday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
    }
  })

  useEffect(() => {
    async function loadSchedule() {
      try {
        // Keep legacy campus classes visible while new classes are scoped to a section.
        const [legacyClasses, sectionClasses, deadlineResult] = await Promise.all([
          supabase.from('institutional_events').select('*')
            .gte('event_date', week.mondayIso).lte('event_date', week.fridayIso)
            .eq('event_type', 'class').order('event_date', { ascending: true })
            .order('start_time', { ascending: true }),
          supabase.from('course_calendar_events').select('*, course_sections(name, code, section)')
            .gte('event_date', week.mondayIso).lte('event_date', week.fridayIso)
            .order('event_date', { ascending: true }).order('start_time', { ascending: true }),
          supabase.from('institutional_events').select('*')
            .gte('event_date', week.todayIso).eq('event_type', 'deadline')
            .order('event_date', { ascending: true }).limit(10),
        ])
        const failures = [
          legacyClasses.error && 'Campus classes',
          sectionClasses.error && 'Course classes',
          deadlineResult.error && 'Deadlines',
        ].filter((source): source is string => Boolean(source))

        // Build schedule grouped by day of week
        const grouped: Record<string, ScheduleEntry[]> = {}
        if (!legacyClasses.error) {
          lastSuccessfulClasses.current.campus = (legacyClasses.data ?? []).map(event => ({
            ...event,
            sectionLabel: event.description || 'Campus-wide class',
          }))
        }
        if (!sectionClasses.error) {
          lastSuccessfulClasses.current.course = (sectionClasses.data ?? []).map(event => ({
            ...event,
            sectionLabel: event.course_sections
              ? `${event.course_sections.code} - ${event.course_sections.name}${event.course_sections.section ? ` (${event.course_sections.section})` : ''}`
              : 'Course section',
          }))
        }
        const classEvents = [
          ...lastSuccessfulClasses.current.campus,
          ...lastSuccessfulClasses.current.course,
        ].sort((a, b) => a.event_date.localeCompare(b.event_date) ||
          (a.start_time ?? '24:00').localeCompare(b.start_time ?? '24:00'))
        if (classEvents.length > 0) {
          for (const ev of classEvents) {
            const evDate = new Date(ev.event_date + 'T00:00:00')
            const dayName = WEEKDAY_NAMES[evDate.getDay()]
            if (!grouped[dayName]) grouped[dayName] = []
            const timeRange = formatCalendarTimeRange(ev.start_time, ev.end_time)
            grouped[dayName].push({
              time: timeRange || '—',
              course: ev.title,
              room: ev.location || '—',
              section: ev.sectionLabel,
            })
          }
        }
        setScheduleData(grouped)

        // Build deadlines
        if (deadlineResult.data) {
          const mapped: DeadlineEntry[] = (deadlineResult.data as InstitutionalEventRow[]).map((ev) => ({
            date: ev.event_date
              ? new Date(ev.event_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : '—',
            title: ev.title,
            course: ev.description || '—',
            submissions: ev.location || '—',
          }))
          setDeadlines(mapped)
        }

        setFailedSources(failures)
        if (refreshKey > 0) {
          if (failures.length > 0) toast.error('Some schedule data could not be refreshed')
          else toast.success('Schedule refreshed')
        }
      } catch (err) {
        console.error('Failed to load schedule:', err)
        setFailedSources(['Schedule'])
        toast.error(refreshKey > 0 ? 'Failed to refresh schedule' : 'Failed to load schedule')
      } finally {
        setLoading(false)
      }
    }
    void Promise.resolve().then(loadSchedule)
  }, [refreshKey, week])

  function handleExportSchedule() {
    const scheduledEntries = Object.values(scheduleData).flat()
    if (scheduledEntries.length === 0) {
      toast.info('No classes to export', { description: 'This week has no scheduled classes yet.' })
      return
    }
    const icsLines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DevSched//Schedule//EN']
    for (const entries of Object.values(scheduleData)) {
      for (const entry of entries) {
        icsLines.push('BEGIN:VEVENT')
        icsLines.push(`SUMMARY:${entry.course}`)
        icsLines.push(`LOCATION:${entry.room}`)
        icsLines.push(`DESCRIPTION:${entry.section}`)
        icsLines.push('END:VEVENT')
      }
    }
    icsLines.push('END:VCALENDAR')
    const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'weekly_schedule.ics'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Schedule exported', { description: 'weekly_schedule.ics' })
  }

  const weekLabel = week.label
  const hasAnyClasses = WEEKDAY_ORDER.some(day => (scheduleData[day]?.length ?? 0) > 0)
  const classesIncomplete = failedSources.some(source => source === 'Schedule' || source === 'Campus classes' || source === 'Course classes')
  const deadlinesIncomplete = failedSources.some(source => source === 'Schedule' || source === 'Deadlines')

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-2">
          <Button
            size="sm"
            color="tertiary"
            iconLeading={RefreshCw}
            onClick={() => { setLoading(true); setRefreshKey(k => k + 1) }}
          >
            This Week
          </Button>
          <Pill color="gold" size="sm">{weekLabel}</Pill>
        </div>
        <Button size="sm" color="primary" iconLeading={Plus} onClick={() => navigate(`/calendar${search}`)}>
          Add Schedule
        </Button>
      </div>

      {failedSources.length > 0 && (
        <div role="alert" className="rounded-3 border p-3 d-flex align-items-center justify-content-between gap-2" style={{ borderColor: 'var(--color-rose)', backgroundColor: 'var(--color-surface)' }}>
          <span className="small">Could not load {failedSources.join(', ')}. Available schedule items remain visible.</span>
          <Button size="sm" color="secondary" onClick={() => { setLoading(true); setRefreshKey(key => key + 1) }}>Retry</Button>
        </div>
      )}

      <div className="row g-4">
        {/* Weekly schedule */}
        <div className="col-12 col-lg-8">
          <Card>
            <h3 className="small fw-bold mb-4" style={{ color: 'var(--color-deep-50)' }}>Weekly Class Schedule</h3>
            {loading ? (
              <div className="d-flex flex-column gap-3">
                {WEEKDAY_ORDER.map((day) => (
                  <div key={day}>
                    <Skeleton className="mb-2" style={{ height: 12, width: 96 }} />
                    <div className="d-flex flex-column gap-2">
                      <Skeleton style={{ height: 48, width: '100%' }} />
                      <Skeleton style={{ height: 48, width: '100%' }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : !hasAnyClasses ? (
              <div className="rounded-3 border border-dashed p-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
                <CalendarClock className="mb-3" size={32} style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} aria-hidden="true" />
                <p className="small fw-semibold mb-0" style={{ color: 'var(--color-deep-100)' }}>{classesIncomplete ? 'Class schedule may be incomplete' : 'No classes scheduled this week'}</p>
                <p className="mt-1 mb-3" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>
                  {classesIncomplete ? 'Retry to check classes that could not be loaded.' : 'Class sessions added to the academic calendar appear here, Monday through Friday.'}
                </p>
                <Button size="sm" color="primary" iconLeading={classesIncomplete ? RefreshCw : Plus} onClick={classesIncomplete ? () => { setLoading(true); setRefreshKey(key => key + 1) } : () => navigate(`/calendar${search}`)}>
                  {classesIncomplete ? 'Retry Schedule' : 'Add Schedule'}
                </Button>
              </div>
            ) : (
              <div className="d-flex flex-column gap-4">
                {WEEKDAY_ORDER.map((day) => (
                  <div key={day}>
                    <h4 className="fw-semibold text-uppercase mb-2" style={{ fontSize: 'var(--text-2xs)', letterSpacing: '0.12em', color: 'var(--color-gold-dark)' }}>{day}</h4>
                    {scheduleData[day]?.length > 0 ? (
                      <div className="d-flex flex-column gap-2">
                        {scheduleData[day].map((item, i) => (
                          <div
                            key={i}
                            className="d-flex align-items-center gap-3 rounded-2 border px-3 py-3"
                            style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 40%, transparent)' }}
                          >
                            <div className="d-flex flex-shrink-0 align-items-center gap-1 fw-semibold" style={{ width: 112, fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
                              <Clock size={12} className="flex-shrink-0" aria-hidden="true" />
                              {item.time}
                            </div>
                            <div className="flex-grow-1" style={{ minWidth: 0 }}>
                              <div className="text-truncate fw-semibold" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-100)' }}>{item.course}</div>
                              <div className="mt-1 d-flex align-items-center gap-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
                                <MapPin size={10} className="flex-shrink-0" aria-hidden="true" />
                                {item.room}
                              </div>
                            </div>
                            <Pill color="gold" size="sm">{item.section}</Pill>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-2 border border-dashed px-3 py-3" style={{ fontSize: 'var(--text-2xs)', borderColor: 'var(--color-border-warm)', color: 'var(--color-deep-400)' }}>
                        No classes scheduled
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Sidebar: Upcoming deadlines + quick actions */}
        <div className="col-12 col-lg-4 d-flex flex-column gap-4">
          {/* Upcoming deadlines */}
          <Card>
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Upcoming Deadlines</h3>
              {deadlines.length > 0 && (
                <Pill color="warning" size="sm">{deadlines.length} upcoming</Pill>
              )}
            </div>
            {loading ? (
              <div className="d-flex flex-column gap-2">
                <Skeleton style={{ height: 64, width: '100%' }} />
                <Skeleton style={{ height: 64, width: '100%' }} />
                <Skeleton style={{ height: 64, width: '100%' }} />
              </div>
            ) : deadlines.length === 0 ? (
              <div className="rounded-3 border border-dashed p-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
                <CalendarClock className="mb-3" size={28} style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} aria-hidden="true" />
                <p className="small fw-semibold mb-0" style={{ color: 'var(--color-deep-100)' }}>{deadlinesIncomplete ? 'Upcoming deadlines unavailable' : 'No upcoming deadlines'}</p>
                <p className="mt-1 mb-3" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>
                  {deadlinesIncomplete ? 'Retry to load deadline events.' : 'Deadline events on the academic calendar will be listed here.'}
                </p>
                <Button size="sm" color="secondary" iconLeading={deadlinesIncomplete ? RefreshCw : Calendar} onClick={deadlinesIncomplete ? () => { setLoading(true); setRefreshKey(key => key + 1) } : () => navigate(`/calendar${search}`)}>
                  {deadlinesIncomplete ? 'Retry Deadlines' : 'Open Calendar'}
                </Button>
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {deadlines.map((d, i) => (
                  <div key={i} className="rounded-2 border px-3 py-3" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 40%, transparent)' }}>
                    <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                      <span className="text-truncate fw-semibold" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-100)' }}>{d.title}</span>
                      <span className="flex-shrink-0 fw-semibold" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-amber-dark)' }}>{d.date}</span>
                    </div>
                    <p className="mb-0" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{d.course}</p>
                    <div className="d-flex align-items-center justify-content-between mt-2">
                      <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{d.submissions} submitted</span>
                      <button
                        onClick={() => navigate(`/calendar${search}`)}
                        aria-label={`View ${d.title} on the calendar`}
                        className="btn btn-link p-0 fw-semibold text-decoration-none"
                        style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-accent)' }}
                      >
                        View
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Quick actions */}
          <Card>
            <h3 className="small fw-bold mb-3" style={{ color: 'var(--color-deep-50)' }}>Quick Actions</h3>
            <div className="d-flex flex-column gap-1">
              {[
                { icon: Plus, label: 'Schedule Make-up Class', action: () => navigate(`/calendar${search}`) },
                { icon: Calendar, label: 'View Full Calendar', action: () => navigate(`/calendar${search}`) },
                { icon: Download, label: 'Export Schedule', action: handleExportSchedule },
              ].map((action, i) => (
                <Button
                  key={i}
                  size="sm"
                  color="tertiary"
                  iconLeading={action.icon}
                  onClick={action.action}
                  className="w-100 justify-content-start px-2"
                >
                  {action.label}
                </Button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
