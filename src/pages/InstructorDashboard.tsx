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
      <div className="d-flex align-items-start gap-3">
        <div className="d-flex flex-shrink-0 align-items-center justify-content-center rounded-3" style={{ width: 40, height: 40, backgroundColor: 'color-mix(in srgb, var(--color-gold) 10%, transparent)', color: 'var(--color-gold-dark)' }}>
          <BookOpen size={20} aria-hidden="true" />
        </div>
        <div>
          <h2 className="fs-6 fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Open a Course Workspace</h2>
          <p className="mt-1 small mb-0" style={{ maxWidth: '36rem', color: 'var(--color-deep-300)' }}>
            Assignments and group projects are now managed inside each handled course so coursework, roster, submissions, and collaboration stay together.
          </p>
          <Button size="sm" color="primary" className="mt-3" onClick={() => navigate('/courses')}>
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
  const tab = searchParams.get('tab') || 'dashboard'

  const metrics = useDashboardMetric(user?.id, `instructor-metrics:${currentMonthRange().from}`, () => loadInstructorMetrics(user!.id), metricSubscriptions)
  const stats = metrics.data ?? { students: '—', sections: '—', tasks: '—', events: '—' }
  const statsLoading = metrics.loading && !metrics.data

  const statCards = [
    { icon: Users, label: 'Total Students', value: String(stats.students), sub: 'Unique enrolled students', iconColor: 'var(--color-gold-dark)', iconBg: 'color-mix(in srgb, var(--color-gold) 10%, transparent)' },
    { icon: ClipboardList, label: 'Active Tasks', value: String(stats.tasks), sub: 'Open work in handled courses', iconColor: 'var(--color-accent)', iconBg: 'color-mix(in srgb, var(--color-accent) 8%, transparent)' },
    { icon: Calendar, label: 'Institutional Events', value: String(stats.events), sub: 'This month', iconColor: 'var(--color-emerald)', iconBg: 'color-mix(in srgb, var(--color-emerald) 8%, transparent)' },
    { icon: BarChart3, label: 'Sections', value: String(stats.sections), sub: 'Course sections', iconColor: 'var(--color-purple-dark)', iconBg: 'color-mix(in srgb, var(--color-purple) 10%, transparent)' },
  ]

  return (
    <PageLayout
      sidebar={
        <PageSidebar title="Instructor dashboard tools">
          <div className="d-flex flex-column gap-3">
            <Card>
              <p className="label-eyebrow mb-2">Teaching scope</p>
              <p className="mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>{stats.sections} handled course section{stats.sections === 1 ? '' : 's'}</p>
            </Card>
            <Card>
              <p className="label-eyebrow mb-3">Current totals</p>
              <div className="d-flex flex-column gap-2">
                {statCards.map((stat) => <div key={stat.label} className="d-flex justify-content-between gap-3" style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}><span>{stat.label}</span><span className="fw-semibold" style={{ color: 'var(--color-deep-100)' }}>{stat.value}</span></div>)}
              </div>
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div data-tour-target="instructor-dashboard">
      {(metrics.error || (!metrics.loading && !metrics.data)) && <div role="alert" className="alert alert-warning">Dashboard metrics unavailable. {metrics.data ? 'Showing last saved values. ' : ''}<button className="btn btn-sm btn-outline-secondary" onClick={() => void metrics.refresh()}>Retry</button></div>}
      <TabTransition tabKey={tab}>
        {tab === 'dashboard' && <DashboardTab stats={statCards} statsLoading={statsLoading} />}
        {tab === 'students' && <StudentsTab />}
        {(tab === 'assignments' || tab === 'projects') && <CourseScopedWorkNotice />}
        {tab === 'calendar' && <CalendarTab />}
        {tab === 'schedule' && <ScheduleTab />}
      </TabTransition>
      </div>
    </PageLayout>
  )
}
