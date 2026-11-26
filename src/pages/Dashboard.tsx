import '../features/dashboard/dashboard.css'
import { useDashboardMetric } from '../features/dashboard/useDashboardMetric'
import { DashboardResourceStatus } from '../features/dashboard/DashboardResourceStatus'
import { loadDashboardEvents, loadStudentDashboardBlock, loadStudentDashboardProjects, studentProjectSubscriptions, institutionEventSubscriptions } from '../features/dashboard/dashboardResources'
import { taskDisplayStatus, needsStudentAction } from '../features/tasks/studentTaskState'
import { TaskLoadError } from '../features/tasks/TaskLoadError'
import useTasks from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'
import { useLocation } from 'react-router-dom'
import { format, isToday, parseISO } from 'date-fns'
import { getCurrentProfile } from '../lib/profilePii'
import RecentAlertsCard from './RecentAlertsCard'
import {
  daysFromToday,
  type DashboardScheduleItem,
} from '../features/dashboard/dashboardModel'
import { DashboardWorkloadHeatmap } from '../features/dashboard/DashboardWorkloadHeatmap'
import { buildWorkloadHeatmap } from '../features/dashboard/workloadHeatmap'
import { isTaskInRoleWorkload } from '../features/tasks/taskScope'
import { DashboardSummary } from '../features/dashboard/DashboardSummary'
import { DashboardAttention } from '../features/dashboard/DashboardAttention'
import { DashboardTodayTasks } from '../features/dashboard/DashboardTodayTasks'
import { DashboardSchedule } from '../features/dashboard/DashboardSchedule'
import { DashboardGroupProjects } from '../features/dashboard/DashboardGroupProjects'

export default function Dashboard() {
  const { tasks, loading: tasksLoading, error: tasksError, refresh } = useTasks(undefined, { academicOnly: true })
  const { user } = useAuth()
  const userId = user?.id
  const displayName = user?.full_name || user?.email?.split('@')[0] || 'User'
  const { search } = useLocation()
  const dateKey = format(new Date(), 'yyyy-MM-dd')
  const events = useDashboardMetric(userId, `student-events:${dateKey}`, () => loadDashboardEvents(dateKey), institutionEventSubscriptions)
  const projects = useDashboardMetric(userId, 'student-dashboard-projects', () => loadStudentDashboardProjects(userId!), studentProjectSubscriptions)
  const profile = useDashboardMetric(userId, 'dashboard-profile', getCurrentProfile, [])
  const studentId = user?.role === 'student' ? userId : undefined
  const block = useDashboardMetric(studentId, 'dashboard-student-block', () => loadStudentDashboardBlock(studentId!), [])
  const institutionalEvents = events.data ?? []
  const groupProjects = projects.data ?? []
  const groupProjectsLoading = projects.loading && !projects.data
  const profileIncomplete = Boolean(profile.data && (!profile.data.full_name || !profile.data.department || (user?.role === 'student' && (!profile.data.student_id || !profile.data.year_level))))
  const scheduleLoading = events.loading && !events.data
  const scheduleItems: DashboardScheduleItem[] = institutionalEvents.filter(event => event.event_date === dateKey).slice(0, 5).map(event => ({
    time: event.start_time ? format(parseISO(`2000-01-01T${event.start_time}`), 'h:mm a') : 'All day',
    title: event.title, location: event.location || 'Campus',
    type: event.event_type === 'exam' ? 'Exam' : event.event_type === 'deadline' ? 'Deadline' : 'Event',
    color: event.event_type === 'exam' ? 'rose' : event.event_type === 'deadline' ? 'amber' : 'emerald',
  }))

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

  const tasksUnavailable = Boolean(tasksError && !tasks.length)
  const workload = !userId || tasksUnavailable ? undefined : buildWorkloadHeatmap(today, tasks
    .filter(task => needsStudentAction(task) && isTaskInRoleWorkload(task, { id: userId, role: 'student' }))
    .map(task => task.due_date))

  return <div data-ds-ui="" className="ds-dashboard">
    <TaskLoadError error={tasksError} onRetry={refresh} />
    <DashboardSummary
      taskState={tasksLoading ? 'loading' : tasksUnavailable ? 'unavailable' : 'ready'}
      projectState={projects.data === undefined ? projects.loading ? 'loading' : 'unavailable' : 'ready'}
      displayName={displayName}
      yearLevel={studentId ? profile.data?.year_level : undefined}
      block={block.data}
      profileIncomplete={profileIncomplete}
      todayTasks={todayTasks}
      dueThisWeek={dueThisWeek}
      highPriorityThisWeek={highPriorityThisWeek}
      completedTasks={completedTasks}
      completionRate={completionRate}
      groupProjects={groupProjects}
    />
    <DashboardWorkloadHeatmap
      now={today}
      cells={workload}
      loading={tasksLoading && !tasks.length}
      title="My Workload Heatmap"
      describeTotal={total => `${total} open task${total === 1 ? '' : 's'} due this month`}
      emptyDescription="Open course assignments and project tasks with due dates appear here."
      status={tasksUnavailable && <p className="tw:text-sm tw:text-muted-foreground">Workload unavailable.</p>}
      action={<Button href={`/tasks${search}`} color="secondary" size="sm" iconTrailing={ArrowRight}>View My Tasks</Button>}
    />
    <DashboardResourceStatus label="Course project progress" resource={projects} />
    <DashboardResourceStatus label="Institutional events" resource={events} />
    <DashboardAttention items={attentionItems} loading={tasksLoading} unavailable={Boolean(tasksError && !tasks.length)} search={search} />
    <DashboardTodayTasks tasks={todayTasks} loading={tasksLoading} unavailable={Boolean(tasksError && !tasks.length)} search={search} />
    <div className="ds-dashboard-grid ds-dashboard-cols-1 ds-dashboard-lg-3 ds-dashboard-gap-4"><div className="ds-dashboard-cell"><DashboardSchedule items={scheduleItems} loading={scheduleLoading} unavailable={events.data === undefined && !events.loading} /></div><div className="ds-dashboard-cell"><DashboardGroupProjects projects={groupProjects} loading={groupProjectsLoading} unavailable={projects.data === undefined && !projects.loading} search={search} /></div><div className="ds-dashboard-cell"><RecentAlertsCard search={search} /></div></div>
  </div>
}
