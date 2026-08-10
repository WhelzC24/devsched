import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { Calendar, Plus, Download, Clock, MapPin } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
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

function formatDate(d: Date) {
  return d.toISOString().split('T')[0]
}

export default function ScheduleTab() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const search = searchParams.toString() ? `?${searchParams.toString()}` : ''
  const [scheduleData, setScheduleData] = useState<Record<string, ScheduleEntry[]>>({})
  const [deadlines, setDeadlines] = useState<DeadlineEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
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
        // Fetch class-type events for the current week
        const { data: classEvents } = await supabase
          .from('institutional_events')
          .select('*')
          .gte('event_date', week.mondayIso)
          .lte('event_date', week.fridayIso)
          .eq('event_type', 'class')
          .order('event_date', { ascending: true })
          .order('start_time', { ascending: true })

        // Fetch upcoming deadline-type events
        const { data: deadlineEvents } = await supabase
          .from('institutional_events')
          .select('*')
          .gte('event_date', week.todayIso)
          .eq('event_type', 'deadline')
          .order('event_date', { ascending: true })
          .limit(10)

        // Build schedule grouped by day of week
        const grouped: Record<string, ScheduleEntry[]> = {}
        if (classEvents) {
          for (const ev of classEvents) {
            const evDate = new Date(ev.event_date + 'T00:00:00')
            const dayName = WEEKDAY_NAMES[evDate.getDay()]
            if (!grouped[dayName]) grouped[dayName] = []
            const timeRange = [ev.start_time, ev.end_time].filter(Boolean).join(' – ')
            grouped[dayName].push({
              time: timeRange || '—',
              course: ev.title,
              room: ev.location || '—',
              section: ev.description || '—',
            })
          }
        }
        setScheduleData(grouped)

        // Build deadlines
        if (deadlineEvents) {
          const mapped: DeadlineEntry[] = (deadlineEvents as InstitutionalEventRow[]).map((ev) => ({
            date: ev.event_date
              ? new Date(ev.event_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : '—',
            title: ev.title,
            course: ev.description || '—',
            submissions: ev.location || '—',
          }))
          setDeadlines(mapped)
        }
      } catch (err) {
        console.error('Failed to load schedule:', err)
      } finally {
        setLoading(false)
      }
    }
    void Promise.resolve().then(loadSchedule)
  }, [refreshKey, week])

  function handleExportSchedule() {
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            color="tertiary"
            iconLeading={Calendar}
            onClick={() => { setLoading(true); setRefreshKey(k => k + 1); toast.success('Schedule refreshed') }}
          >
            This Week
          </Button>
          <Pill color="gold" size="sm">{weekLabel}</Pill>
        </div>
        <Button size="sm" color="primary" iconLeading={Plus} onClick={() => navigate(`/calendar${search}`)}>
          Add Schedule
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Weekly schedule */}
        <Card className="lg:col-span-2">
          <h3 className="text-sm font-bold text-deep-50 mb-4">Weekly Class Schedule</h3>
          {loading ? (
            <div className="space-y-4">
              {WEEKDAY_ORDER.map((day) => (
                <div key={day}>
                  <Skeleton className="h-3 w-24 mb-2" />
                  <div className="space-y-2">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-5">
              {WEEKDAY_ORDER.map((day) => (
                <div key={day}>
                  <h4 className="text-[11px] font-semibold text-gold-dark uppercase tracking-[0.12em] mb-2">{day}</h4>
                  {scheduleData[day]?.length > 0 ? (
                    <div className="space-y-2">
                      {scheduleData[day].map((item, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-4 rounded-lg border border-border-cream bg-surface-warm/40 px-3 py-3 transition-colors hover:border-gold/40 hover:bg-surface-warm"
                        >
                          <div className="flex w-28 shrink-0 items-center gap-1.5 text-[10px] font-semibold text-deep-400">
                            <Clock className="h-3 w-3 shrink-0" />
                            {item.time}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold text-deep-100">{item.course}</div>
                            <div className="mt-0.5 flex items-center gap-1 text-[10px] text-deep-400">
                              <MapPin className="h-2.5 w-2.5 shrink-0" />
                              {item.room}
                            </div>
                          </div>
                          <Pill color="gold" size="sm">{item.section}</Pill>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border-warm px-3 py-3 text-[11px] text-deep-400">
                      No classes scheduled
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Sidebar: Upcoming deadlines + quick actions */}
        <div className="space-y-4">
          {/* Upcoming deadlines */}
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-deep-50">Upcoming Deadlines</h3>
              {deadlines.length > 0 && (
                <Pill color="warning" size="sm">{deadlines.length} upcoming</Pill>
              )}
            </div>
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : deadlines.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border-warm px-4 py-6 text-center text-xs text-deep-400">
                No upcoming deadlines.
              </div>
            ) : (
              <div className="space-y-3">
                {deadlines.map((d, i) => (
                  <div key={i} className="rounded-lg border border-border-cream bg-surface-warm/40 px-3 py-3">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="truncate text-xs font-semibold text-deep-100">{d.title}</span>
                      <span className="shrink-0 text-[10px] font-semibold text-amber-dark">{d.date}</span>
                    </div>
                    <p className="text-[10px] text-deep-400">{d.course}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[9px] text-deep-400">{d.submissions} submitted</span>
                      <button onClick={() => navigate(`/calendar${search}`)} className="text-[9px] font-semibold text-accent hover:text-accent-dark">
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
            <h3 className="text-sm font-bold text-deep-50 mb-3">Quick Actions</h3>
            <div className="space-y-1">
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
                  className="w-full justify-start px-2.5"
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
