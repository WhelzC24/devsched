import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { Calendar, Plus, Download } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Skeleton } from '../../components/Skeleton'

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
        <div className="flex items-center gap-1.5">
          <button onClick={() => { setLoading(true); setRefreshKey(k => k + 1); toast.success('Schedule refreshed') }} className="btn btn-ghost text-xs py-2 px-3">
            <Calendar className="h-3.5 w-3.5" />
            This Week
          </button>
          <span className="tag-pill text-[10px] bg-accent/20 text-accent-light">{weekLabel}</span>
        </div>
          <button onClick={() => navigate(`/calendar${search}`)} className="btn btn-primary text-xs py-2 px-3">
            <Plus className="h-3.5 w-3.5" />
            Add Schedule
          </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Weekly schedule */}
        <div className="lg:col-span-2 glass-card p-5">
            <h3 className="text-sm font-bold text-deep-50 mb-4">Weekly Class Schedule</h3>
          {loading ? (
            <div className="space-y-4">
              {WEEKDAY_ORDER.map((day) => (
                <div key={day}>
                  <Skeleton className="h-4 w-24 mb-2" />
                  <div className="space-y-2">
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {WEEKDAY_ORDER.map((day) => (
                <div key={day}>
                  <h4 className="text-[11px] font-semibold text-accent-light uppercase tracking-wider mb-2">{day}</h4>
                  {scheduleData[day]?.length > 0 ? (
                    <div className="space-y-2">
                      {scheduleData[day].map((item, i) => (
                        <div key={i} className="flex items-center gap-4 p-3 rounded-lg bg-deep-600/20 hover:bg-deep-600/40 transition-colors">
                          <div className="w-28 shrink-0 text-[10px] font-medium text-deep-200">{item.time}</div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-deep-100">{item.course}</div>
                            <div className="text-[10px] text-deep-400">{item.room} · {item.section}</div>
                          </div>
                          <span className="tag-pill text-[8px] bg-deep-600/30 text-deep-300">{item.section}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-3 text-[11px] text-deep-500 italic">No classes scheduled</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar: Upcoming deadlines + quick actions */}
        <div className="space-y-4">
          {/* Upcoming deadlines */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-deep-50">Upcoming Deadlines</h3>
              {deadlines.length > 0 && (
                <span className="tag-pill text-[8px] bg-rose-500/15 text-rose">{deadlines.length} upcoming</span>
              )}
            </div>
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            ) : deadlines.length === 0 ? (
              <div className="text-center py-6 text-deep-400 text-xs">No upcoming deadlines.</div>
            ) : (
              <div className="space-y-3">
                {deadlines.map((d, i) => (
                  <div key={i} className="p-3 rounded-lg bg-deep-600/20">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-xs font-medium text-deep-100">{d.title}</span>
                      <span className="text-[10px] text-rose font-medium">{d.date}</span>
                    </div>
                    <p className="text-[10px] text-deep-400">{d.course}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[9px] text-deep-500">{d.submissions} submitted</span>
                      <button onClick={() => navigate(`/calendar${search}`)} className="text-[9px] text-accent-light hover:text-accent">View</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick actions */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-bold text-deep-50 mb-3">Quick Actions</h3>
            <div className="space-y-2">
              {[
                { icon: Plus, label: 'Schedule Make-up Class', action: () => navigate(`/calendar${search}`) },
                { icon: Calendar, label: 'View Full Calendar', action: () => navigate(`/calendar${search}`) },
                { icon: Download, label: 'Export Schedule', action: handleExportSchedule },
              ].map((action, i) => (
                <button key={i} onClick={action.action} className="flex w-full items-center gap-3 p-2.5 rounded-lg text-xs text-deep-200 hover:text-deep-50 hover:bg-accent/5 transition-colors">
                  <action.icon className="h-3.5 w-3.5 text-deep-400" />
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
