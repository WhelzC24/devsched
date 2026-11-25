import '../features/dashboard/dashboard.css'
import { DashboardResourceStatus } from '../features/dashboard/DashboardResourceStatus'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Users, ClipboardList, BarChart3, Calendar, BookOpen } from 'lucide-react'
import { currentMonthRange, loadInstructorMetrics } from '../features/dashboard/dashboardMetrics'
import { useDashboardMetric } from '../features/dashboard/useDashboardMetric'
import useAuth from '../hooks/useAuth'
import DashboardTab from './instructor/DashboardTab'
import StudentsTab from './instructor/StudentsTab'
import TabTransition from '../components/TabTransition'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'
import { format } from 'date-fns'
import { DashboardCalendar } from '../features/dashboard/DashboardCalendar'
import { institutionEventSubscriptions, loadDashboardEvents } from '../features/dashboard/dashboardResources'

const metricSubscriptions = ['course_sections', 'enrollments', 'projects', 'tasks', 'institutional_events'].map(table => ({ table }))

function CourseScopedWorkNotice() {
  const navigate = useNavigate()
  return (
    <Card>
      <div className="tw:flex tw:items-start tw:gap-4">
        <div className="tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 40, height: 40, backgroundColor: 'color-mix(in srgb, var(--primary) 10%, transparent)', color: 'var(--primary)' }}>
          <BookOpen size={20} aria-hidden="true" />
        </div>
        <div>
          <h2 className="tw:text-base tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Open a Course Workspace</h2>
          <p className="tw:mt-1 tw:text-sm tw:mb-0" style={{ maxWidth: '36rem', color: 'var(--muted-foreground)' }}>
            Assignments and group projects are now managed inside each handled course so coursework, roster, submissions, and collaboration stay together.
          </p>
          <Button size="sm" color="primary" className="tw:mt-4" onClick={() => navigate('/courses')}>
            Go to Courses
          </Button>
        </div>
      </div>
    </Card>
  )
}

export default function InstructorDashboard() {
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const requestedTab = searchParams.get('tab') ?? ''
  const tab = ['students', 'assignments', 'projects', 'calendar', 'schedule'].includes(requestedTab)
    ? requestedTab
    : 'dashboard'

  const today = new Date()
  const dateKey = format(today, 'yyyy-MM-dd')
  const events = useDashboardMetric(tab === 'dashboard' ? user?.id : undefined, `instructor-events:${dateKey}`, () => loadDashboardEvents(dateKey), institutionEventSubscriptions)
  const metrics = useDashboardMetric(user?.id, `instructor-metrics:${currentMonthRange().from}`, () => loadInstructorMetrics(user!.id), metricSubscriptions)
  const stats = metrics.data ?? { students: '—', sections: '—', tasks: '—', events: '—' }
  const statsLoading = metrics.loading && !metrics.data

  if (tab === 'calendar' || tab === 'schedule') {
    const calendarParams = new URLSearchParams(searchParams)
    if (tab === 'calendar') calendarParams.delete('tab')
    return <Navigate to={{ pathname: '/calendar', search: calendarParams.toString() }} replace />
  }

  const statCards = [
    { icon: Users, label: 'Total Students', value: String(stats.students), sub: 'Unique enrolled students', iconColor: 'var(--primary)', iconBg: 'color-mix(in srgb, var(--primary) 10%, transparent)' },
    { icon: ClipboardList, label: 'Active Tasks', value: String(stats.tasks), sub: 'Open work in handled courses', iconColor: 'var(--primary)', iconBg: 'color-mix(in srgb, var(--primary) 8%, transparent)' },
    { icon: Calendar, label: 'Institutional Events', value: String(stats.events), sub: 'This month', iconColor: 'var(--success-foreground)', iconBg: 'color-mix(in srgb, var(--success-foreground) 8%, transparent)' },
    { icon: BarChart3, label: 'Sections', value: String(stats.sections), sub: 'Course sections', iconColor: 'var(--info-foreground)', iconBg: 'color-mix(in srgb, var(--info-foreground) 10%, transparent)' },
  ]

  return (
    <div data-tour-target="instructor-dashboard">
    <DashboardResourceStatus label="Dashboard metrics" resource={metrics} />
    <TabTransition tabKey={tab}>
      {tab === 'dashboard' && <div className="ds-dashboard">
        <DashboardResourceStatus label="Institutional events" resource={events} />
        <DashboardTab key={user?.id ?? 'signed-out'} stats={statCards} statsLoading={statsLoading}
          calendar={<DashboardCalendar today={today} events={events.data ?? []} unavailable={events.data === undefined && !events.loading} search="" />} />
      </div>}
      {tab === 'students' && <StudentsTab />}
      {(tab === 'assignments' || tab === 'projects') && <CourseScopedWorkNotice />}
    </TabTransition>
    </div>
  )
}
