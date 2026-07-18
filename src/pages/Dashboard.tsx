import { useEffect, useState } from 'react'
import useTasks from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import useNotifications from '../hooks/useNotifications'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { format, isToday, parseISO, startOfMonth, endOfMonth } from 'date-fns'
import { supabase } from '../lib/supabase'
import {
  ClipboardList, AlarmClock, Handshake, CheckCircle2, Plus,
  AlertTriangle
} from 'lucide-react'

interface InstitutionEvent {
  id: number
  title: string
  event_date: string
  event_type: string
  description: string | null
  start_time: string | null
  end_time: string | null
  location: string | null
}

export default function Dashboard() {
  const { tasks } = useTasks()
  const { user } = useAuth()
  const { notifications, markAllRead } = useNotifications()
  const displayName = user?.full_name || user?.email?.split('@')[0] || 'User'
  const location = useLocation()
  const search = location.search
  const navigate = useNavigate()
  const [institutionalEvents, setInstitutionalEvents] = useState<InstitutionEvent[]>([])

  // Check profile completeness
  const [profileIncomplete, setProfileIncomplete] = useState(false)
  useEffect(() => {
    if (!user?.id || user.role === 'admin') return
    supabase.from('profiles')
      .select('full_name, department, student_id, year_level')
      .eq('id', user.id)
      .single()
      .then(({ data }) => {
        if (!data) return
        const missing = !data.full_name || !data.department
          || (user.role === 'student' && (!data.student_id || !data.year_level))
        setProfileIncomplete(!!missing)
      })
  }, [user?.id, user?.role])

  useEffect(() => {
    supabase.from('institutional_events')
      .select('*')
      .gte('event_date', new Date().toISOString().split('T')[0])
      .order('event_date', { ascending: true })
      .limit(10)
      .then(({ data }) => {
        if (data) setInstitutionalEvents(data as InstitutionEvent[])
      })
  }, [])

  // Stats
  const todayTasks = tasks.filter((t) => {
    if (!t.due_date) return false
    const dueDate = typeof t.due_date === 'string' ? parseISO(t.due_date) : new Date(t.due_date)
    return isToday(dueDate)
  })

  const dueThisWeek = tasks.filter((t) => {
    if (!t.due_date) return false
    const due = typeof t.due_date === 'string' ? parseISO(t.due_date) : new Date(t.due_date)
    const now = new Date()
    const endWeek = new Date(now)
    endWeek.setDate(endWeek.getDate() + 7)
    return due >= now && due <= endWeek
  })

  const highPriorityThisWeek = dueThisWeek.filter((t) => t.priority === 'high')
  const completedTasks = tasks.filter((t) => t.status === 'completed')
  const completionRate = tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0

  // Today's schedule (from institutional_events)
  const [scheduleItems, setScheduleItems] = useState<{ time: string; title: string; location: string; type: string; color: string }[]>([])
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    supabase.from('institutional_events').select('*').gte('event_date', today).lte('event_date', today).order('start_time', { ascending: true }).limit(5).then(({ data }) => {
      if (data) setScheduleItems(data.map((e: InstitutionEvent) => ({
        time: e.start_time
          ? format(parseISO(`2000-01-01T${e.start_time}`), 'h:mm a')
          : 'All day',
        title: e.title,
        location: e.location || 'Campus',
        type: e.event_type === 'exam' ? 'Exam' : e.event_type === 'deadline' ? 'Deadline' : 'Event',
        color: e.event_type === 'exam' ? 'rose' : e.event_type === 'deadline' ? 'amber' : 'emerald',
      })))
    })
  }, [])

  const [groupProjects, setGroupProjects] = useState<{ name: string; progress: number; color: string; members: number }[]>([])
  useEffect(() => {
    supabase.from('projects').select('*').then(({ data }) => {
      if (data) setGroupProjects(data.map((p: Record<string, unknown>) => ({
        name: p.name as string,
        progress: (p.progress as number) || 0,
        color: (p.progress as number) >= 80 ? 'bg-emerald' : (p.progress as number) >= 50 ? 'bg-accent-light' : 'bg-amber',
        members: (p.member_count as number) || 1,
      })))
    })
  }, [])

  // Derive alerts from useNotifications (handles personal + broadcasts properly)
  const alerts = notifications.slice(0, 4).map(n => ({
    text: n.title,
    time: new Date(n.created_at).toLocaleDateString(),
  }))

  // Calendar widget
  const today = new Date()
  const monthStart = startOfMonth(today)
  const monthEnd = endOfMonth(today)
  const daysInMonth = []
  for (let d = new Date(monthStart); d <= monthEnd; d.setDate(d.getDate() + 1)) {
    daysInMonth.push(new Date(d))
  }
  const startDay = monthStart.getDay()
  const calendarDays = Array(startDay).fill(null).concat(daysInMonth)

  return (
    <div className="space-y-5">
      {/* Greeting header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-deep-50 tracking-tight">
            Good {(() => {
              const h = new Date().getHours()
              if (h < 12) return 'morning'
              if (h < 17) return 'afternoon'
              return 'evening'
            })()}, {displayName.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-deep-300">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => navigate(`/tasks${search}`)}
            className="btn btn-primary py-2 px-4 text-xs flex items-center gap-1.5"
            aria-label="Create new task"
          >
            <Plus size={14} />
            New Task
          </button>
        </div>
      </div>

      {/* Incomplete Profile Warning */}
      {profileIncomplete && (
        <Link
          to="/profile"
          className="flex items-start gap-3 rounded-xl border border-amber/30 bg-amber/8 px-5 py-4 hover:bg-amber/10 transition-colors"
        >
          <AlertTriangle className="h-5 w-5 text-amber mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber">Complete your profile</p>
            <p className="text-xs text-amber/80 leading-relaxed">
              Your profile is missing some information.{' '}
              <span className="underline underline-offset-2">Update it here</span> to get the most out of DevSched.
            </p>
          </div>
        </Link>
      )}

      {/* Stats cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: ClipboardList, label: 'Tasks Today', value: todayTasks.length.toString(), sub: `${todayTasks.filter(t => t.status === 'todo').length} open`, color: 'text-accent', bg: 'bg-accent/8' },
          { icon: AlarmClock, label: 'Due This Week', value: dueThisWeek.length.toString(), sub: `${highPriorityThisWeek.length} high priority`, color: 'text-amber', bg: 'bg-amber/8' },
          { icon: Handshake, label: 'Group Projects', value: groupProjects.length.toString(), sub: `${groupProjects.filter(p => p.progress < 100).length} active`, color: 'text-emerald', bg: 'bg-emerald/8' },
          { icon: CheckCircle2, label: 'Completed', value: `${completionRate}%`, sub: `${completedTasks.length} tasks done`, color: 'text-emerald', bg: 'bg-emerald/8' },
        ].map((stat, i) => (
          <div key={i} className="stat-card">
            <div className="flex items-start justify-between mb-3">
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.bg}`}>
                <stat.icon className={`h-[18px] w-[18px] ${stat.color}`} />
              </div>
            </div>
            <div className="text-2xl font-bold text-deep-50 mb-0.5">{stat.value}</div>
            <div className="text-[11px] font-medium text-deep-300">{stat.label}</div>
            <div className="text-[10px] font-medium text-deep-400 mt-1">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Middle row: Tasks + Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Today's Tasks */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Today's Tasks</h3>
            <Link to={`/tasks${search}`} className="text-xs text-accent hover:text-accent-dark font-medium">
              View All →
            </Link>
          </div>
          <div className="space-y-1.5">
            {todayTasks.slice(0, 5).map((task) => {
              const priorityColors: Record<string, string> = { high: 'bg-rose/8 text-rose', medium: 'bg-amber/8 text-amber', low: 'bg-emerald/8 text-emerald' }
              return (
                <div key={task.id} className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-accent/3 transition-colors">
                  <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    task.status === 'completed' ? 'border-emerald bg-emerald/15' : 'border-border-warm'
                  }`}>
                    {task.status === 'completed' && <CheckCircle2 className="h-3 w-3 text-emerald" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-medium ${task.status === 'completed' ? 'text-deep-400 line-through' : 'text-deep-100'} truncate`}>
                      {task.title}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className={`tag-pill text-[9px] ${priorityColors[task.priority] || 'bg-surface-warm/50 text-deep-400'}`}>
                        {task.priority?.toUpperCase() || 'NORMAL'}
                      </span>
                      <span className="text-[10px] text-deep-400">{'General'}</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-deep-400 shrink-0">
                    {task.due_date ? format(typeof task.due_date === 'string' ? parseISO(task.due_date) : new Date(task.due_date), 'h:mm a') : ''}
                  </div>
                </div>
              )
            })}
            {todayTasks.length === 0 && (
              <div className="rounded-xl border border-dashed border-deep-400/40 bg-surface px-4 py-8 text-center">
                <p className="text-sm font-medium text-deep-200">No tasks due today</p>
                <p className="mt-1 text-xs text-deep-400">Nothing on your plate right now.</p>
              </div>
            )}
          </div>
        </div>

        {/* Calendar Widget */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">{format(today, 'MMMM yyyy')}</h3>
            <Link to={`/calendar${search}`} className="text-xs text-accent hover:text-accent-dark font-medium">
              Full View →
            </Link>
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-1 mb-4">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <div key={`dh-${i}`} className="text-center text-[10px] font-semibold text-deep-400 py-1">{d}</div>
            ))}
            {calendarDays.map((day, i) => {
              if (!day) return <div key={`empty-${i}`} />
              const isSelected = isToday(day)
              const hasEvent = [...institutionalEvents].some(e => {
                const date = e.event_date ? new Date(e.event_date) : null
                return date && date.getDate() === day.getDate() && date.getMonth() === day.getMonth()
              })
              return (
                <div key={i} className={`text-center py-1.5 rounded-lg text-xs relative ${
                  isSelected ? 'bg-accent text-white font-bold' : 'text-deep-200 hover:bg-surface-warm/50'
                }`}>
                  {day.getDate()}
                  {hasEvent && !isSelected && (
                    <div className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-accent" />
                  )}
                </div>
              )
            })}
          </div>

          {/* Upcoming events */}
          <div className="space-y-2">
            {institutionalEvents.slice(0, 3).map((ev, i) => {
              const eventType = ev.event_type === 'exam' ? 'exam' : ev.event_type === 'deadline' ? 'deadline' : 'important'
              const eventDate = ev.event_date ? format(new Date(ev.event_date), 'MMM d') : ''
              return (
                <div key={i} className="flex items-center gap-3 px-2 py-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full ${
                    eventType === 'important' ? 'bg-rose' : eventType === 'exam' ? 'bg-accent-light' : 'bg-amber'
                  }`} />
                  <span className="text-[11px] text-deep-400">{eventDate}</span>
                  <span className="text-xs text-deep-100 flex-1">{ev.title}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom row: Schedule + Projects + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Today's Schedule */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-deep-50 mb-4">Today's Schedule</h3>
          <div className="space-y-4">
            {scheduleItems.map((item, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                   <div className={`w-2 h-2 rounded-full mt-1.5 ${
                     item.color === 'rose' ? 'bg-rose' : item.color === 'amber' ? 'bg-amber' : 'bg-emerald'
                   }`} />
                  {i < scheduleItems.length - 1 && <div className="w-px flex-1 bg-border-warm mt-1" />}
                </div>
                <div className="flex-1 pb-4">
                  <div className="text-xs text-deep-400 mb-0.5">{item.time}</div>
                  <div className="text-sm font-medium text-deep-100">{item.title}</div>
                  <div className="text-[11px] text-deep-400 mt-0.5">{item.location}</div>
                  <span className={`tag-pill text-[9px] mt-1.5 inline-block ${
                    item.color === 'emerald' ? 'bg-emerald/8 text-emerald' :
                    item.color === 'rose' ? 'bg-rose/8 text-rose' :
                    'bg-amber/8 text-amber'
                  }`}>{item.type}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Group Project Progress */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Group Project Progress</h3>
            <Link to={`/projects${search}`} className="text-xs text-accent hover:text-accent-dark font-medium">
              View All →
            </Link>
          </div>
          <div className="space-y-4">
            {groupProjects.map((proj, i) => (
              <div key={i}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-deep-100">{proj.name}</span>
                  <span className="text-[11px] text-deep-400">{proj.progress}%</span>
                </div>
                <div className="progress-bar">
                  <div className={`progress-bar-fill ${proj.color}`} style={{ width: `${proj.progress}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Alerts */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Recent Alerts</h3>
            <button onClick={markAllRead} className="text-xs text-accent hover:text-accent-dark font-medium">Mark All Read</button>
          </div>
          <div className="space-y-3">
            {alerts.map((alert, i) => {
              const DefaultIcon = AlertTriangle
              return (
                <div key={i} className="flex items-start gap-3 px-2 py-2 rounded-lg hover:bg-accent/3 transition-colors">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${alert.bg || 'bg-amber/8'}`}>
                    {alert.icon ? (
                      <alert.icon className={`h-4 w-4 ${alert.color || 'text-amber'}`} />
                    ) : (
                      <DefaultIcon className="h-4 w-4 text-amber" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-deep-100">{alert.text}</div>
                    <div className="text-[10px] text-deep-400 mt-0.5">{alert.time}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
