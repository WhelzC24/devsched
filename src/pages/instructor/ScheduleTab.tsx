import '../../features/academic-calendar/academic-calendar.css'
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
  const calendarParams = new URLSearchParams(searchParams)
  calendarParams.delete('tab')
  const calendarUrl = { pathname: '/calendar', search: calendarParams.toString() }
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
    <div data-ds-ui="" className="ds-schedule tw:flex tw:flex-col tw:gap-6">
      {/* Header */}
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-4">
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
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
        <Button size="sm" color="primary" iconLeading={Plus} onClick={() => navigate(calendarUrl)}>
          Add Schedule
        </Button>
      </div>

      {failedSources.length > 0 && (
        <div role="alert" className="tw:rounded-lg tw:border tw:p-4 tw:flex tw:items-center tw:justify-between tw:gap-2" style={{ borderColor: 'var(--destructive)', backgroundColor: 'var(--card)' }}>
          <span className="tw:text-sm">Could not load {failedSources.join(', ')}. Available schedule items remain visible.</span>
          <Button size="sm" color="secondary" onClick={() => { setLoading(true); setRefreshKey(key => key + 1) }}>Retry</Button>
        </div>
      )}

      <div className="ds-calendar-grid ds-calendar-gap-4">
        {/* Weekly schedule */}
        <div className="ds-calendar-full ds-schedule-main">
          <Card>
            <h3 className="tw:text-sm tw:font-semibold tw:mb-6" style={{ color: 'var(--foreground)' }}>Weekly Class Schedule</h3>
            {loading ? (
              <div className="tw:flex tw:flex-col tw:gap-4">
                {WEEKDAY_ORDER.map((day) => (
                  <div key={day}>
                    <Skeleton className="tw:mb-2" style={{ height: 12, width: 96 }} />
                    <div className="tw:flex tw:flex-col tw:gap-2">
                      <Skeleton style={{ height: 48, width: '100%' }} />
                      <Skeleton style={{ height: 48, width: '100%' }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : !hasAnyClasses ? (
              <div className="tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                <CalendarClock className="tw:mb-4" size={32} style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
                <p className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>{classesIncomplete ? 'Class schedule may be incomplete' : 'No classes scheduled this week'}</p>
                <p className="tw:mt-1 tw:mb-4" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>
                  {classesIncomplete ? 'Retry to check classes that could not be loaded.' : 'Class sessions added to the academic calendar appear here, Monday through Friday.'}
                </p>
                <Button size="sm" color="primary" iconLeading={classesIncomplete ? RefreshCw : Plus} onClick={classesIncomplete ? () => { setLoading(true); setRefreshKey(key => key + 1) } : () => navigate(calendarUrl)}>
                  {classesIncomplete ? 'Retry Schedule' : 'Add Schedule'}
                </Button>
              </div>
            ) : (
              <div className="tw:flex tw:flex-col tw:gap-6">
                {WEEKDAY_ORDER.map((day) => (
                  <div key={day}>
                    <h4 className="tw:font-semibold tw:uppercase tw:mb-2" style={{ fontSize: '.875rem', letterSpacing: '0.12em', color: 'var(--primary)' }}>{day}</h4>
                    {scheduleData[day]?.length > 0 ? (
                      <div className="tw:flex tw:flex-col tw:gap-2">
                        {scheduleData[day].map((item, i) => (
                          <div
                            key={i}
                            className="tw:flex tw:flex-wrap tw:items-center tw:gap-4 tw:rounded-md tw:border tw:px-4 tw:py-4"
                            style={{ borderColor: 'var(--border)', backgroundColor: 'color-mix(in srgb, var(--muted) 40%, transparent)' }}
                          >
                            <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-1 tw:font-semibold" style={{ width: 112, fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                              <Clock size={12} className="tw:shrink-0" aria-hidden="true" />
                              {item.time}
                            </div>
                            <div className="tw:grow" style={{ minWidth: 0 }}>
                              <div className="tw:truncate tw:font-semibold" style={{ fontSize: '.9375rem', color: 'var(--foreground)' }}>{item.course}</div>
                              <div className="tw:mt-1 tw:flex tw:items-center tw:gap-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                                <MapPin size={10} className="tw:shrink-0" aria-hidden="true" />
                                {item.room}
                              </div>
                            </div>
                            <Pill color="gold" size="sm">{item.section}</Pill>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="tw:rounded-md tw:border tw:border-dashed tw:px-4 tw:py-4" style={{ fontSize: '.875rem', borderColor: 'var(--border)', color: 'var(--muted-foreground)' }}>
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
        <div className="ds-calendar-full ds-schedule-aside tw:flex tw:flex-col tw:gap-6">
          {/* Upcoming deadlines */}
          <Card>
            <div className="tw:flex tw:items-center tw:justify-between tw:mb-4">
              <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Upcoming Deadlines</h3>
              {deadlines.length > 0 && (
                <Pill color="warning" size="sm">{deadlines.length} upcoming</Pill>
              )}
            </div>
            {loading ? (
              <div className="tw:flex tw:flex-col tw:gap-2">
                <Skeleton style={{ height: 64, width: '100%' }} />
                <Skeleton style={{ height: 64, width: '100%' }} />
                <Skeleton style={{ height: 64, width: '100%' }} />
              </div>
            ) : deadlines.length === 0 ? (
              <div className="tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                <CalendarClock className="tw:mb-4" size={28} style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
                <p className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>{deadlinesIncomplete ? 'Upcoming deadlines unavailable' : 'No upcoming deadlines'}</p>
                <p className="tw:mt-1 tw:mb-4" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>
                  {deadlinesIncomplete ? 'Retry to load deadline events.' : 'Deadline events on the academic calendar will be listed here.'}
                </p>
                <Button size="sm" color="secondary" iconLeading={deadlinesIncomplete ? RefreshCw : Calendar} onClick={deadlinesIncomplete ? () => { setLoading(true); setRefreshKey(key => key + 1) } : () => navigate(calendarUrl)}>
                  {deadlinesIncomplete ? 'Retry Deadlines' : 'Open Calendar'}
                </Button>
              </div>
            ) : (
              <div className="tw:flex tw:flex-col tw:gap-4">
                {deadlines.map((d, i) => (
                  <div key={i} className="tw:rounded-md tw:border tw:px-4 tw:py-4" style={{ borderColor: 'var(--border)', backgroundColor: 'color-mix(in srgb, var(--muted) 40%, transparent)' }}>
                    <div className="tw:flex tw:items-center tw:justify-between tw:gap-2 tw:mb-1">
                      <span className="tw:truncate tw:font-semibold" style={{ fontSize: '.9375rem', color: 'var(--foreground)' }}>{d.title}</span>
                      <span className="tw:shrink-0 tw:font-semibold" style={{ fontSize: '.875rem', color: 'var(--warning-foreground)' }}>{d.date}</span>
                    </div>
                    <p className="tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{d.course}</p>
                    <div className="tw:flex tw:items-center tw:justify-between tw:mt-2">
                      <span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{d.submissions} submitted</span>
                      <button
                        onClick={() => navigate(calendarUrl)}
                        aria-label={`View ${d.title} on the calendar`}
                        className="ds-calendar-action tw:p-0 tw:font-semibold tw:no-underline"
                        style={{ fontSize: '.875rem', color: 'var(--primary)' }}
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
            <h3 className="tw:text-sm tw:font-semibold tw:mb-4" style={{ color: 'var(--foreground)' }}>Quick Actions</h3>
            <div className="tw:flex tw:flex-col tw:gap-1">
              {[
                { icon: Plus, label: 'Schedule Make-up Class', action: () => navigate(calendarUrl) },
                { icon: Calendar, label: 'View Full Calendar', action: () => navigate(calendarUrl) },
                { icon: Download, label: 'Export Schedule', action: handleExportSchedule },
              ].map((action, i) => (
                <Button
                  key={i}
                  size="sm"
                  color="tertiary"
                  iconLeading={action.icon}
                  onClick={action.action}
                  className="tw:w-full tw:justify-start tw:px-2"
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
