import '../features/dashboard/dashboard.css'
import { DashboardResourceStatus } from '../features/dashboard/DashboardResourceStatus'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Users, ClipboardList, BarChart3, Calendar, BookOpen } from 'lucide-react'
import { currentMonthRange, loadInstructorMetrics } from '../features/dashboard/dashboardMetrics'
import { useDashboardMetric } from '../features/dashboard/useDashboardMetric'
import useAuth from '../hooks/useAuth'
import DashboardTab from './instructor/DashboardTab'
import StudentsTab from './instructor/StudentsTab'
import CalendarTab from './instructor/CalendarTab'
import ScheduleTab from './instructor/ScheduleTab'
import TabTransition from '../components/TabTransition'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'
import { PageLayout } from '../components/PageLayout'
import { PageSidebar } from '../components/PageSidebar'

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

  const metrics = useDashboardMetric(user?.id, `instructor-metrics:${currentMonthRange().from}`, () => loadInstructorMetrics(user!.id), metricSubscriptions)
  const stats = metrics.data ?? { students: '—', sections: '—', tasks: '—', events: '—' }
  const statsLoading = metrics.loading && !metrics.data

  const statCards = [
    { icon: Users, label: 'Total Students', value: String(stats.students), sub: 'Unique enrolled students', iconColor: 'var(--primary)', iconBg: 'color-mix(in srgb, var(--primary) 10%, transparent)' },
    { icon: ClipboardList, label: 'Active Tasks', value: String(stats.tasks), sub: 'Open work in handled courses', iconColor: 'var(--primary)', iconBg: 'color-mix(in srgb, var(--primary) 8%, transparent)' },
    { icon: Calendar, label: 'Institutional Events', value: String(stats.events), sub: 'This month', iconColor: 'var(--success-foreground)', iconBg: 'color-mix(in srgb, var(--success-foreground) 8%, transparent)' },
    { icon: BarChart3, label: 'Sections', value: String(stats.sections), sub: 'Course sections', iconColor: 'var(--info-foreground)', iconBg: 'color-mix(in srgb, var(--info-foreground) 10%, transparent)' },
  ]

  return (
    <PageLayout
      sidebar={
        <PageSidebar title="Instructor dashboard tools">
          <div className="tw:grid tw:grid-cols-1 tw:gap-4">
            <Card>
              <p className="ds-eyebrow tw:mb-2">Teaching scope</p>
              <p className="tw:mb-0" style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}>{stats.sections} handled course section{stats.sections === 1 ? '' : 's'}</p>
            </Card>
            <Card>
              <p className="ds-eyebrow tw:mb-4">Current totals</p>
              <div className="tw:flex tw:flex-col tw:gap-2">
                {statCards.map((stat) => <div key={stat.label} className="tw:flex tw:justify-between tw:gap-4" style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}><span>{stat.label}</span><span className="tw:font-semibold" style={{ color: 'var(--foreground)' }}>{stat.value}</span></div>)}
              </div>
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div data-tour-target="instructor-dashboard">
      <DashboardResourceStatus label="Dashboard metrics" resource={metrics} />
      <TabTransition tabKey={tab}>
        {tab === 'dashboard' && <DashboardTab key={user?.id ?? 'signed-out'} stats={statCards} statsLoading={statsLoading} />}
        {tab === 'students' && <StudentsTab />}
        {(tab === 'assignments' || tab === 'projects') && <CourseScopedWorkNotice />}
        {tab === 'calendar' && <CalendarTab />}
        {tab === 'schedule' && <ScheduleTab />}
      </TabTransition>
      </div>
    </PageLayout>
  )
}
