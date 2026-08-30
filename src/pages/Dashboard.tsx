import { useCallback, useEffect, useState } from 'react'
import useTasks, { type Task } from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { format, isToday, parseISO, startOfMonth, endOfMonth } from 'date-fns'
import { supabase } from '../lib/supabase'
import { getCurrentProfile, getProfiles } from '../lib/profilePii'
import RecentAlertsCard from './RecentAlertsCard'
import { getDashboardGroupProjects, type DashboardGroupProject } from './dashboardGroupProjects'
import { taskContextLabel } from './taskContext'
import { Skeleton } from '../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { statusEdgeClass } from '../components/statusEdge'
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
  const { tasks, loading: tasksLoading } = useTasks()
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
      .catch(() => setProfileIncomplete(false))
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
  const [scheduleLoading, setScheduleLoading] = useState(true)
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
      setScheduleLoading(false)
    })
  }, [])

  const [groupProjects, setGroupProjects] = useState<DashboardGroupProject[]>([])
  const [groupProjectsLoading, setGroupProjectsLoading] = useState(true)
  const loadGroupProjects = useCallback(async () => {
    if (!userId) {
      setGroupProjects([])
      setGroupProjectsLoading(false)
      return
    }

    try {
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
          .select('project_id, user_id')
          .in('project_id', projectIds),
      ])

      if (projectsResult.error || tasksResult.error || membersResult.error) {
        console.error('Failed to load course project progress:', projectsResult.error || tasksResult.error || membersResult.error)
        setGroupProjects([])
        return
      }

      const memberRows = (membersResult.data || []) as Array<{ project_id: string | null; user_id: string | null }>
      // Profiles come from the decryption RPC rather than a join, so the avatar arrives with
      // the name in one call instead of a second round trip per member.
      const profilesById = await getProfiles(memberRows.map(member => member.user_id))

      setGroupProjects(getDashboardGroupProjects(
        (projectsResult.data || []) as Array<{ id: string; name: string }>,
        (tasksResult.data || []) as Array<{ project_id: string | null; status: string | null }>,
        memberRows,
        profilesById,
      ))
    } catch (error) {
      console.error('Failed to load course projects:', error)
      setGroupProjects([])
    } finally {
      setGroupProjectsLoading(false)
    }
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
    <div className="d-flex flex-column gap-5">
      {/* Greeting header */}
      <div className="d-flex align-items-start justify-content-between gap-4 flex-wrap">
        <div>
          <h2 className="fs-3 fw-bold mb-0" style={{ letterSpacing: 'var(--tracking-display)', color: 'var(--color-deep-50)' }}>
            Good {(() => {
              const h = new Date().getHours()
              if (h < 12) return 'morning'
              if (h < 17) return 'afternoon'
              return 'evening'
            })()}, {displayName.split(' ')[0]}
          </h2>
          <p className="mt-1 mb-0 small" style={{ color: 'var(--color-deep-300)' }}>{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
        </div>
        <div className="d-flex align-items-center gap-2 flex-shrink-0">
          <Button
            size="sm"
            color="primary"
            iconLeading={Plus}
            aria-label="Create new task"
            onClick={() => navigate(`/tasks?new=1${search ? '&' + search.slice(1) : ''}`)}
          >
            New Task
          </Button>
        </div>
      </div>

      {/* Incomplete Profile Warning */}
      {profileIncomplete && (
        <Link
          to="/profile"
          className="d-flex align-items-start gap-3 rounded-3 border px-4 py-3 text-decoration-none"
          style={{ borderColor: 'color-mix(in srgb, var(--color-amber) 30%, transparent)', backgroundColor: 'color-mix(in srgb, var(--color-amber) 8%, transparent)' }}
        >
          <AlertTriangle className="flex-shrink-0 mt-1" style={{ width: 20, height: 20, color: 'var(--color-amber)' }} />
          <div className="d-flex flex-column gap-1">
            <p className="mb-0 small fw-semibold" style={{ color: 'var(--color-amber)' }}>Complete your profile</p>
            <p className="mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-amber)', opacity: 0.8, lineHeight: 1.625 }}>
              Your profile is missing some information.{' '}
              <span className="text-decoration-underline">Update it here</span> to get the most out of DevSched.
            </p>
          </div>
        </Link>
      )}

      {/* Stats cards */}
      <div className="row row-cols-2 row-cols-lg-4 g-3">
        {[
          { icon: ClipboardList, label: 'Tasks Today', value: todayTasks.length.toString(), sub: `${todayTasks.filter(t => t.status === 'todo').length} open`, bg: 'color-mix(in srgb, var(--color-accent) 8%, transparent)', iconColor: 'var(--color-accent)' },
          { icon: AlarmClock, label: 'Due This Week', value: dueThisWeek.length.toString(), sub: `${highPriorityThisWeek.length} high priority`, bg: 'color-mix(in srgb, var(--color-amber) 8%, transparent)', iconColor: 'var(--color-amber)' },
          { icon: Handshake, label: 'Course Projects', value: groupProjects.length.toString(), sub: `${groupProjects.filter(p => p.progress < 100).length} active`, bg: 'color-mix(in srgb, var(--color-emerald) 8%, transparent)', iconColor: 'var(--color-emerald)' },
          { icon: CheckCircle2, label: 'Completed', value: `${completionRate}%`, sub: `${completedTasks.length} tasks done`, bg: 'color-mix(in srgb, var(--color-emerald) 8%, transparent)', iconColor: 'var(--color-emerald)' },
        ].map((stat, i) => (
          <div className="col" key={i}>
            <Card className="h-100">
              <div className="d-flex align-items-start justify-content-between mb-3">
                <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 36, height: 36, backgroundColor: stat.bg }}>
                  <stat.icon style={{ width: 18, height: 18, color: stat.iconColor }} />
                </div>
              </div>
              <div className="fs-3 fw-bold mb-1" style={{ color: stat.iconColor }}>{stat.value}</div>
              <div className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{stat.label}</div>
              <div className="fw-medium mt-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{stat.sub}</div>
            </Card>
          </div>
        ))}
      </div>

      <Card>
        <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
          <div>
            <h3 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>What Needs Attention</h3>
            <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-300)' }}>Your next course assignments and project tasks.</p>
          </div>
          <Link to={`/tasks${search}`} className="fw-semibold text-decoration-none" style={{ fontSize: '0.75rem', color: 'var(--color-accent)' }}>View workload &rarr;</Link>
        </div>
        {tasksLoading ? (
          <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-2">
            {[0, 1, 2].map(i => (
              <div className="col" key={i}>
                <Skeleton style={{ height: 88, borderRadius: 'var(--bs-border-radius-lg)' }} />
              </div>
            ))}
          </div>
        ) : attentionItems.length === 0 ? (
          <div className="rounded-3 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
            <p className="mb-0 small fw-medium" style={{ color: 'var(--color-deep-100)' }}>You’re all caught up.</p>
            <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-300)' }}>New course work and project tasks will appear here.</p>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-2">
            {attentionItems.map(({ task, days }) => {
              const action = taskAction(task, search)
              const dueLabel = days === null ? 'No due date' : days < 0 ? `${Math.abs(days)} day${days === -1 ? '' : 's'} overdue` : days === 0 ? 'Due today' : `Due in ${days} day${days === 1 ? '' : 's'}`
              const overdue = days !== null && days < 0
              // Leading status rule, from the shared helper so the thresholds match
              // the task board and the project board rather than being restated here.
              const edge = statusEdgeClass(task.due_date, task.status)
              return (
                <div className="col" key={task.id}>
                  <Link to={action.href} className={`d-block h-100 rounded-3 border px-4 py-3 text-decoration-none ${edge}`} style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                    <div className="d-flex align-items-start justify-content-between gap-3">
                      <div style={{ minWidth: 0 }}>
                        <p className="text-truncate mb-0 small fw-semibold" style={{ color: 'var(--color-deep-100)' }}>{task.title}</p>
                        <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{task.project_id ? 'Project task' : task.section_id ? 'Course assignment' : 'Personal task'}</p>
                      </div>
                      <Pill color={overdue ? 'error' : 'warning'} size="sm">{dueLabel}</Pill>
                    </div>
                    <div className="mt-3 d-flex align-items-center justify-content-between" style={{ fontSize: 'var(--text-2xs)' }}>
                      <span style={{ color: 'var(--color-deep-400)' }}>Priority: {task.priority}</span>
                      <span className="fw-semibold" style={{ color: 'var(--color-accent-dark)' }}>{action.label}</span>
                    </div>
                  </Link>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {/* Middle row: Tasks + Calendar */}
      <div className="row row-cols-1 row-cols-lg-2 g-4">
        {/* Today's Tasks */}
        <div className="col">
          <Card className="h-100">
            <div className="d-flex align-items-center justify-content-between mb-4">
              <h3 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>Today's Tasks</h3>
              <Link to={`/tasks${search}`} className="fw-medium text-decoration-none" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-accent)' }}>
                View All &rarr;
              </Link>
            </div>
            <div className="d-flex flex-column gap-2">
              {todayTasks.slice(0, 5).map((task) => {
                const priorityColor: Record<string, PillColor> = { high: 'error', medium: 'warning', low: 'success' }
                return (
                  <div key={task.id} className="d-flex align-items-center gap-3 rounded-3 px-3 py-2">
                    <div className="d-flex flex-shrink-0 align-items-center justify-content-center rounded-circle" style={{
                      width: 20, height: 20, border: `2px solid ${task.status === 'completed' ? 'var(--color-emerald)' : 'var(--color-border-warm)'}`,
                      backgroundColor: task.status === 'completed' ? 'color-mix(in srgb, var(--color-emerald) 15%, transparent)' : undefined,
                    }}>
                      {task.status === 'completed' && <CheckCircle2 style={{ width: 12, height: 12, color: 'var(--color-emerald)' }} />}
                    </div>
                    <div className="flex-grow-1" style={{ minWidth: 0 }}>
                      <div className="small fw-medium text-truncate" style={{ color: task.status === 'completed' ? 'var(--color-deep-400)' : 'var(--color-deep-100)', textDecoration: task.status === 'completed' ? 'line-through' : undefined }}>
                        {task.title}
                      </div>
                      <div className="d-flex align-items-center gap-2 mt-1">
                        <Pill color={priorityColor[task.priority] || 'neutral'} size="sm" uppercase>
                          {task.priority?.toUpperCase() || 'NORMAL'}
                        </Pill>
                        <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{taskContextLabel(task)}</span>
                      </div>
                    </div>
                    <div className="flex-shrink-0" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
                      {task.due_date ? format(typeof task.due_date === 'string' ? parseISO(task.due_date) : new Date(task.due_date), 'h:mm a') : ''}
                    </div>
                  </div>
                )
              })}
              {tasksLoading ? (
                <>
                  {[0, 1].map(i => <Skeleton key={i} style={{ height: 44 }} />)}
                </>
              ) : todayTasks.length === 0 && (
                <div className="rounded-3 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
                  <p className="mb-0 small fw-medium" style={{ color: 'var(--color-deep-100)' }}>No tasks due today</p>
                  <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>Nothing on your plate right now.</p>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Calendar Widget */}
        <div className="col">
          <Card className="h-100">
            <div className="d-flex align-items-center justify-content-between mb-4">
              <h3 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>{format(today, 'MMMM yyyy')}</h3>
              <Link to={`/calendar${search}`} className="fw-medium text-decoration-none" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-accent)' }}>
                Full View &rarr;
              </Link>
            </div>

            {/* Calendar grid */}
            <div className="d-grid mb-4" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <div key={`dh-${i}`} className="text-center fw-semibold py-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{d}</div>
              ))}
              {calendarDays.map((day, i) => {
                if (!day) return <div key={`empty-${i}`} />
                const isSelected = isToday(day)
                const hasEvent = institutionalEvents.some(e => {
                  const date = e.event_date ? new Date(e.event_date) : null
                  return date && date.getDate() === day.getDate() && date.getMonth() === day.getMonth()
                })
                return (
                  <div key={i} className="text-center py-2 rounded-3 position-relative" style={{
                    fontSize: 'var(--text-xs)',
                    backgroundColor: isSelected ? 'var(--color-accent)' : undefined,
                    color: isSelected ? 'var(--color-canvas)' : 'var(--color-deep-200)',
                    fontWeight: isSelected ? 700 : undefined,
                  }}>
                    {day.getDate()}
                    {hasEvent && !isSelected && (
                      <div className="position-absolute rounded-circle" style={{ bottom: 2, left: '50%', transform: 'translateX(-50%)', width: 4, height: 4, backgroundColor: 'var(--color-accent)' }} />
                    )}
                  </div>
                )
              })}
            </div>

            {/* Upcoming events */}
            <div className="d-flex flex-column gap-2">
              {institutionalEvents.length === 0 ? (
                <p className="mb-0 py-2 text-center" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>No upcoming institutional events.</p>
              ) : (
                institutionalEvents.slice(0, 3).map((ev, i) => {
                  const eventType = ev.event_type === 'exam' ? 'exam' : ev.event_type === 'deadline' ? 'deadline' : 'important'
                  const eventDate = ev.event_date ? format(new Date(ev.event_date), 'MMM d') : ''
                  return (
                    <div key={i} className="d-flex align-items-center gap-3 px-2 py-1">
                      <div className="rounded-circle flex-shrink-0" style={{
                        width: 6, height: 6,
                        backgroundColor: eventType === 'important' ? 'var(--color-rose)' : eventType === 'exam' ? 'var(--color-accent-light)' : 'var(--color-amber)',
                      }} />
                      <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{eventDate}</span>
                      <span className="flex-grow-1" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-100)' }}>{ev.title}</span>
                    </div>
                  )
                })
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Bottom row: Schedule + Group Projects + Alerts */}
      <div className="row row-cols-1 row-cols-lg-3 g-4">
        {/* Today's Schedule */}
        <div className="col">
          <Card className="h-100">
            <h3 className="fw-bold mb-4 small" style={{ color: 'var(--color-deep-50)' }}>Today's Schedule</h3>
            <div className="d-flex flex-column gap-4">
              {scheduleItems.map((item, i) => (
                <div key={i} className="d-flex gap-3">
                  <div className="d-flex flex-column align-items-center">
                    <div className="rounded-circle mt-1 flex-shrink-0" style={{
                      width: 8, height: 8,
                      backgroundColor: item.color === 'rose' ? 'var(--color-rose)' : item.color === 'amber' ? 'var(--color-amber)' : 'var(--color-emerald)',
                    }} />
                    {i < scheduleItems.length - 1 && <div className="flex-grow-1 mt-1" style={{ width: 1, backgroundColor: 'var(--color-border-warm)' }} />}
                  </div>
                  <div className="flex-grow-1 pb-4">
                    <div className="mb-1" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-400)' }}>{item.time}</div>
                    <div className="small fw-medium" style={{ color: 'var(--color-deep-100)' }}>{item.title}</div>
                    <div className="mt-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{item.location}</div>
                    <Pill
                      size="sm"
                      className="mt-2"
                      color={item.color === 'emerald' ? 'success' : item.color === 'rose' ? 'error' : 'warning'}
                    >
                      {item.type}
                    </Pill>
                  </div>
                </div>
              ))}
              {scheduleLoading ? (
                <>
                  {[0, 1].map(i => <Skeleton key={i} style={{ height: 44 }} />)}
                </>
              ) : scheduleItems.length === 0 && (
                <div className="rounded-3 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
                  <p className="mb-0 small fw-medium" style={{ color: 'var(--color-deep-100)' }}>Nothing scheduled today</p>
                  <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>Institutional events for today will appear here.</p>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Group Project Progress */}
        <div className="col">
          <Card className="h-100">
            <div className="d-flex align-items-center justify-content-between mb-4">
              <h3 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>Group Project Progress</h3>
              <Link to={`/projects${search}`} className="fw-medium text-decoration-none" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-accent)' }}>
                View All &rarr;
              </Link>
            </div>
            <div className="d-flex flex-column gap-4">
              {groupProjects.map((proj) => (
                <Link key={proj.id} to={`/projects/${proj.id}${search}`} className="d-block rounded-3 p-2 text-decoration-none" style={{ margin: '0 -0.5rem' }}>
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="fw-medium" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-100)' }}>{proj.name}</span>
                    <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{proj.progress}%</span>
                  </div>
                  <ProgressBar value={proj.progress} size="sm" color={proj.color} />
                  <div className="mt-2 d-flex align-items-center gap-2">
                    {proj.memberFaces.length > 0 && (
                      <AvatarStack
                        members={proj.memberFaces.map(face => ({
                          initials: face.initials,
                          alt: face.name,
                          src: face.avatarUrl ?? undefined,
                        }))}
                        size="xs"
                        max={4}
                      />
                    )}
                    <span className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{proj.members} member{proj.members === 1 ? '' : 's'}</span>
                  </div>
                </Link>
              ))}
              {groupProjectsLoading ? (
                <>
                  {[0, 1].map(i => <Skeleton key={i} style={{ height: 64 }} />)}
                </>
              ) : groupProjects.length === 0 && (
                <div className="rounded-3 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
                  <p className="mb-0 small fw-medium" style={{ color: 'var(--color-deep-100)' }}>No course projects yet</p>
                  <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>Joined projects will show progress here.</p>
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="col">
          <RecentAlertsCard search={search} />
        </div>
      </div>
    </div>
  )
}
