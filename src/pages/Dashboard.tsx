import { useCallback, useEffect, useState } from 'react'
import useTasks, { type Task } from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { format, isToday, parseISO, startOfMonth, endOfMonth } from 'date-fns'
import { supabase } from '../lib/supabase'
import { getCurrentProfile } from '../lib/profilePii'
import RecentAlertsCard from './RecentAlertsCard'
import { getDashboardGroupProjects, type DashboardGroupProject } from './dashboardGroupProjects'
import { Card } from '@/components/base/card/card'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'
import { AvatarStack } from '@/components/base/avatar/avatar-stack'
import { Button } from '@/components/base/buttons/button'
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

function isOpenTask(task: Task) {
  return task.status !== 'completed' && task.status !== 'cancelled'
}

function daysFromToday(value: string | null) {
  if (!value) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(value)
  due.setHours(0, 0, 0, 0)
  return Math.round((due.getTime() - today.getTime()) / 86_400_000)
}

function taskAction(task: Task, search: string) {
  if (task.project_id) return { label: 'Open Project', href: `/projects/${task.project_id}${search}` }
  if (task.section_id) return { label: 'Open Course', href: `/courses/${task.section_id}${search}` }
  return { label: 'Open Task', href: `/tasks${search}` }
}

export default function Dashboard() {
  const { tasks } = useTasks()
  const { user } = useAuth()
  const userId = user?.id
  const displayName = user?.full_name || user?.email?.split('@')[0] || 'User'
  const location = useLocation()
  const search = location.search
  const navigate = useNavigate()
  const [institutionalEvents, setInstitutionalEvents] = useState<InstitutionEvent[]>([])

  // Check profile completeness
  const [profileIncomplete, setProfileIncomplete] = useState(false)
  useEffect(() => {
    if (!user?.id || user.role === 'admin') return
    getCurrentProfile()
      .then(data => {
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
  const attentionItems = tasks
    .filter(isOpenTask)
    .map(task => ({ task, days: daysFromToday(task.due_date) }))
    .filter(({ task, days }) => days !== null && (days <= 7 || ['high', 'critical'].includes(task.priority)))
    .sort((a, b) => (a.days ?? 99) - (b.days ?? 99))
    .slice(0, 5)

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

  const [groupProjects, setGroupProjects] = useState<DashboardGroupProject[]>([])
  const loadGroupProjects = useCallback(async () => {
    if (!userId) {
      setGroupProjects([])
      return
    }

    const [{ data: memberships, error: membershipsError }, { data: ownedProjects, error: ownedProjectsError }] = await Promise.all([
      supabase
        .from('project_members')
        .select('project_id')
        .eq('user_id', userId),
      supabase
        .from('projects')
        .select('id, name')
        .eq('created_by', userId)
        .is('archived_at', null),
    ])

    if (membershipsError || ownedProjectsError) {
        console.error('Failed to load course project memberships:', membershipsError || ownedProjectsError)
      setGroupProjects([])
      return
    }

    const projectIds = Array.from(new Set([
      ...(memberships || []).map(member => member.project_id).filter(Boolean),
      ...(ownedProjects || []).map(project => project.id).filter(Boolean),
    ])) as string[]

    if (projectIds.length === 0) {
      setGroupProjects([])
      return
    }

    const [projectsResult, tasksResult, membersResult] = await Promise.all([
      supabase
        .from('projects')
        .select('id, name')
        .in('id', projectIds)
        .is('archived_at', null)
        .order('created_at', { ascending: true }),
      supabase
        .from('tasks')
        .select('project_id, status')
        .in('project_id', projectIds),
      supabase
        .from('project_members')
        .select('project_id')
        .in('project_id', projectIds),
    ])

    if (projectsResult.error || tasksResult.error || membersResult.error) {
        console.error('Failed to load course project progress:', projectsResult.error || tasksResult.error || membersResult.error)
      setGroupProjects([])
      return
    }

    setGroupProjects(getDashboardGroupProjects(
      (projectsResult.data || []) as Array<{ id: string; name: string }>,
      (tasksResult.data || []) as Array<{ project_id: string | null; status: string | null }>,
      (membersResult.data || []) as Array<{ project_id: string | null }>,
    ))
  }, [userId])

  useEffect(() => {
    void Promise.resolve().then(loadGroupProjects)
  }, [loadGroupProjects])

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
          <Button
            size="sm"
            color="primary"
            iconLeading={Plus}
            aria-label="Create new task"
            onPress={() => navigate(`/tasks?new=1${search ? '&' + search.slice(1) : ''}`)}
          >
            New Task
          </Button>
        </div>
      </div>

      {/* Incomplete Profile Warning */}
      {profileIncomplete && (
        <Link
          to="/profile"
          className="flex items-start gap-3 rounded-lg border border-amber/30 bg-amber/8 px-5 py-4 hover:bg-amber/10 transition-colors"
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
          { icon: ClipboardList, label: 'Tasks Today', value: todayTasks.length.toString(), sub: `${todayTasks.filter(t => t.status === 'todo').length} open`, bg: 'bg-accent/8', iconColor: 'text-accent' },
          { icon: AlarmClock, label: 'Due This Week', value: dueThisWeek.length.toString(), sub: `${highPriorityThisWeek.length} high priority`, bg: 'bg-amber/8', iconColor: 'text-amber' },
          { icon: Handshake, label: 'Course Projects', value: groupProjects.length.toString(), sub: `${groupProjects.filter(p => p.progress < 100).length} active`, bg: 'bg-emerald/8', iconColor: 'text-emerald' },
          { icon: CheckCircle2, label: 'Completed', value: `${completionRate}%`, sub: `${completedTasks.length} tasks done`, bg: 'bg-emerald/8', iconColor: 'text-emerald' },
        ].map((stat, i) => (
          <Card key={i} className="p-4">
            <div className="flex items-start justify-between mb-3">
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.bg}`}>
                <stat.icon className={`h-[18px] w-[18px] ${stat.iconColor}`} />
              </div>
            </div>
            <div className="text-2xl font-bold text-accent mb-0.5">{stat.value}</div>
            <div className="text-[11px] font-medium text-deep-300">{stat.label}</div>
            <div className="text-[10px] font-medium text-deep-300 mt-1">{stat.sub}</div>
          </Card>
        ))}
      </div>

      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-deep-50">What Needs Attention</h3>
            <p className="mt-1 text-xs text-deep-300">Your next course assignments and project tasks.</p>
          </div>
          <Link to={`/tasks${search}`} className="text-xs font-semibold text-accent hover:text-accent-dark">View workload →</Link>
        </div>
        {attentionItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center">
            <p className="text-sm font-medium text-deep-100">You’re all caught up.</p>
            <p className="mt-1 text-xs text-deep-300">New course work and project tasks will appear here.</p>
          </div>
        ) : (
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {attentionItems.map(({ task, days }) => {
              const action = taskAction(task, search)
              const dueLabel = days === null ? 'No due date' : days < 0 ? `${Math.abs(days)} day${days === -1 ? '' : 's'} overdue` : days === 0 ? 'Due today' : `Due in ${days} day${days === 1 ? '' : 's'}`
              const overdue = days !== null && days < 0
              return (
                <Link key={task.id} to={action.href} className="rounded-lg border border-border-cream bg-surface px-4 py-3 transition-colors hover:border-accent/30 hover:shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-deep-100">{task.title}</p>
                      <p className="mt-1 text-[11px] text-deep-300">{task.project_id ? 'Project task' : task.section_id ? 'Course assignment' : 'Personal task'}</p>
                    </div>
                    <Pill color={overdue ? 'error' : 'warning'} size="sm">{dueLabel}</Pill>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="text-deep-400">Priority: {task.priority}</span>
                    <span className="font-semibold text-accent-dark">{action.label}</span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </Card>

      {/* Middle row: Tasks + Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Today's Tasks */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Today's Tasks</h3>
            <Link to={`/tasks${search}`} className="text-xs text-accent hover:text-accent-dark font-medium">
              View All →
            </Link>
          </div>
          <div className="space-y-1.5">
            {todayTasks.slice(0, 5).map((task) => {
              const priorityColor: Record<string, PillColor> = { high: 'error', medium: 'warning', low: 'success' }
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
                      <Pill color={priorityColor[task.priority] || 'neutral'} size="sm" uppercase>
                        {task.priority?.toUpperCase() || 'NORMAL'}
                      </Pill>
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
              <div className="rounded-lg border border-dashed border-deep-400/40 bg-surface px-4 py-8 text-center">
                <p className="text-sm font-medium text-deep-200">No tasks due today</p>
                <p className="mt-1 text-xs text-deep-400">Nothing on your plate right now.</p>
              </div>
            )}
          </div>
        </Card>

        {/* Calendar Widget */}
        <Card>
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
                  isSelected ? 'bg-accent text-primary-foreground font-bold' : 'text-deep-200 hover:bg-surface-warm/50'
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
        </Card>
      </div>

      {/* Bottom row: Schedule + Group Projects + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Today's Schedule */}
        <Card>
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
                  <Pill
                    size="sm"
                    className="mt-1.5"
                    color={item.color === 'emerald' ? 'success' : item.color === 'rose' ? 'error' : 'warning'}
                  >
                    {item.type}
                  </Pill>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Group Project Progress */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Group Project Progress</h3>
            <Link to={`/projects${search}`} className="text-xs text-accent hover:text-accent-dark font-medium">
              View All →
            </Link>
          </div>
          <div className="space-y-4">
            {groupProjects.map((proj) => (
              <Link key={proj.id} to={`/projects/${proj.id}${search}`} className="block rounded-lg p-2 -mx-2 hover:bg-accent/5 transition-colors">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-deep-100">{proj.name}</span>
                  <span className="text-[11px] text-deep-400">{proj.progress}%</span>
                </div>
                <ProgressBar value={proj.progress} size="sm" fillClassName={proj.color} />
                <div className="mt-1.5 flex items-center gap-2">
                  {proj.members > 0 && (
                    <AvatarStack members={Array.from({ length: proj.members }, () => ({}))} size="xs" max={4} />
                  )}
                  <span className="text-[10px] font-medium text-deep-400">{proj.members} member{proj.members === 1 ? '' : 's'}</span>
                </div>
              </Link>
            ))}
            {groupProjects.length === 0 && (
              <div className="rounded-lg border border-dashed border-deep-400/40 bg-surface px-4 py-8 text-center">
                <p className="text-sm font-medium text-deep-200">No course projects yet</p>
                <p className="mt-1 text-xs text-deep-400">Joined projects will show progress here.</p>
              </div>
            )}
          </div>
        </Card>

        <RecentAlertsCard search={search} />
      </div>
    </div>
  )
}
