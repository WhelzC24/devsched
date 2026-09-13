import { taskDisplayStatus, needsStudentAction } from '../features/tasks/studentTaskState'
import { TaskLoadError } from '../features/tasks/TaskLoadError'
import { useCallback, useEffect, useState } from 'react'
import useTasks from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import { useLocation, useNavigate } from 'react-router-dom'
import { format, isToday, parseISO, startOfMonth, endOfMonth } from 'date-fns'
import { supabase } from '../lib/supabase'
import { getCurrentProfile, getProfiles } from '../lib/profilePii'
import RecentAlertsCard from './RecentAlertsCard'
import { getDashboardGroupProjects, type DashboardGroupProject } from '../features/dashboard/dashboardGroupProjectsModel'
import {
  daysFromToday,
  type DashboardScheduleItem,
  type InstitutionEvent,
} from '../features/dashboard/dashboardModel'
import { DashboardSummary } from '../features/dashboard/DashboardSummary'
import { DashboardAttention } from '../features/dashboard/DashboardAttention'
import { DashboardTodayTasks } from '../features/dashboard/DashboardTodayTasks'
import { DashboardCalendar } from '../features/dashboard/DashboardCalendar'
import { DashboardSchedule } from '../features/dashboard/DashboardSchedule'
import { DashboardGroupProjects } from '../features/dashboard/DashboardGroupProjects'

export default function Dashboard() {
  const { tasks, loading: tasksLoading, error: tasksError, refresh } = useTasks()
  const { user } = useAuth()
  const userId = user?.id
  const displayName = user?.full_name || user?.email?.split('@')[0] || 'User'
  const { search } = useLocation()
  const navigate = useNavigate()
  const [institutionalEvents, setInstitutionalEvents] = useState<InstitutionEvent[]>([])
  const [profileIncomplete, setProfileIncomplete] = useState(false)
  const [scheduleItems, setScheduleItems] = useState<DashboardScheduleItem[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(true)
  const [groupProjects, setGroupProjects] = useState<DashboardGroupProject[]>([])
  const [groupProjectsLoading, setGroupProjectsLoading] = useState(true)

  useEffect(() => {
    if (!user?.id || user.role === 'admin') return
    getCurrentProfile()
      .then(data => {
        if (!data) return
        const missing = !data.full_name || !data.department || (user.role === 'student' && (!data.student_id || !data.year_level))
        setProfileIncomplete(missing)
      })
      .catch(() => setProfileIncomplete(false))
  }, [user?.id, user?.role])

  useEffect(() => {
    supabase.from('institutional_events').select('*').gte('event_date', new Date().toISOString().split('T')[0]).order('event_date', { ascending: true }).limit(10).then(({ data }) => {
      if (data) setInstitutionalEvents(data as InstitutionEvent[])
    })
  }, [])

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    supabase.from('institutional_events').select('*').gte('event_date', today).lte('event_date', today).order('start_time', { ascending: true }).limit(5).then(({ data }) => {
      if (data) setScheduleItems(data.map((event: InstitutionEvent) => ({
        time: event.start_time ? format(parseISO(`2000-01-01T${event.start_time}`), 'h:mm a') : 'All day',
        title: event.title,
        location: event.location || 'Campus',
        type: event.event_type === 'exam' ? 'Exam' : event.event_type === 'deadline' ? 'Deadline' : 'Event',
        color: event.event_type === 'exam' ? 'rose' : event.event_type === 'deadline' ? 'amber' : 'emerald',
      })))
      setScheduleLoading(false)
    })
  }, [])

  const loadGroupProjects = useCallback(async () => {
    if (!userId) {
      setGroupProjects([])
      setGroupProjectsLoading(false)
      return
    }

    try {
      const [{ data: memberships, error: membershipsError }, { data: ownedProjects, error: ownedProjectsError }] = await Promise.all([
        supabase.from('project_members').select('project_id').eq('user_id', userId),
        supabase.from('projects').select('id, name').eq('created_by', userId).is('archived_at', null),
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
        supabase.from('projects').select('id, name').in('id', projectIds).is('archived_at', null).order('created_at', { ascending: true }),
        supabase.from('tasks').select('project_id, status').in('project_id', projectIds),
        supabase.from('project_members').select('project_id, user_id').in('project_id', projectIds),
      ])
      if (projectsResult.error || tasksResult.error || membersResult.error) {
        console.error('Failed to load course project progress:', projectsResult.error || tasksResult.error || membersResult.error)
        setGroupProjects([])
        return
      }

      const memberRows = (membersResult.data || []) as Array<{ project_id: string | null; user_id: string | null }>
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

  const todayTasks = tasks.filter(task => task.due_date && isToday(parseISO(task.due_date)))
  const dueThisWeek = tasks.filter(needsStudentAction).filter(task => {
    if (!task.due_date) return false
    const due = parseISO(task.due_date)
    const now = new Date()
    const endWeek = new Date(now)
    endWeek.setDate(endWeek.getDate() + 7)
    return due >= now && due <= endWeek
  })
  const highPriorityThisWeek = dueThisWeek.filter(task => ['high', 'critical'].includes(task.priority))
  const completedTasks = tasks.filter(task => taskDisplayStatus(task) === 'completed')
  const completionRate = tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0
  const attentionItems = tasks.filter(needsStudentAction).map(task => ({ task, days: daysFromToday(task.due_date) })).filter(({ task, days }) => days !== null && (days <= 7 || ['high', 'critical'].includes(task.priority))).sort((a, b) => (a.days ?? 99) - (b.days ?? 99)).slice(0, 5)
  const today = new Date()
  const monthStart = startOfMonth(today)
  const monthEnd = endOfMonth(today)
  const daysInMonth = []
  for (let day = new Date(monthStart); day <= monthEnd; day.setDate(day.getDate() + 1)) daysInMonth.push(new Date(day))
  const calendarDays = Array(monthStart.getDay()).fill(null).concat(daysInMonth)

  return <div className="d-flex flex-column gap-5">
    <TaskLoadError error={tasksError} onRetry={refresh} />
    <DashboardSummary displayName={displayName} profileIncomplete={profileIncomplete} todayTasks={todayTasks} dueThisWeek={dueThisWeek} highPriorityThisWeek={highPriorityThisWeek} completedTasks={completedTasks} completionRate={completionRate} groupProjects={groupProjects} search={search} onNewTask={() => navigate(`/tasks?new=1${search ? '&' + search.slice(1) : ''}`)} />
    <DashboardAttention items={attentionItems} loading={tasksLoading} search={search} />
    <div className="row row-cols-1 row-cols-lg-2 g-4"><div className="col"><DashboardTodayTasks tasks={todayTasks} loading={tasksLoading} search={search} /></div><div className="col"><DashboardCalendar today={today} calendarDays={calendarDays} events={institutionalEvents} search={search} /></div></div>
    <div className="row row-cols-1 row-cols-lg-3 g-4"><div className="col"><DashboardSchedule items={scheduleItems} loading={scheduleLoading} /></div><div className="col"><DashboardGroupProjects projects={groupProjects} loading={groupProjectsLoading} search={search} /></div><div className="col"><RecentAlertsCard search={search} /></div></div>
  </div>
}
