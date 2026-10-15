import { useNavigate, useSearchParams } from 'react-router-dom'
import { Users, ClipboardList, BarChart3, Calendar, BookOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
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

  const [stats, setStats] = useState({ students: 0, sections: 0, tasks: 0, events: 0 })
  const [statsLoading, setStatsLoading] = useState(true)

  useEffect(() => {
    async function loadStats() {
      if (!user) { setStatsLoading(false); return }
      try {
        const now = new Date()
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
        const [sectionsResult, taskCount, eventCount] = await Promise.all([
          supabase.from('course_sections').select('id').eq('instructor_id', user.id),
          // `head: true` makes PostgREST answer with headers and no body, which Chrome logs as
          // net::ERR_ABORTED on every load. A `limit(1)` GET returns the identical exact count.
          supabase.from('tasks').select('id', { count: 'exact' }).eq('created_by', user.id).limit(1),
          supabase.from('institutional_events').select('id', { count: 'exact' }).gte('event_date', monthStart).lt('event_date', monthEnd).limit(1),
        ])
        const sectionIds = (sectionsResult.data ?? []).map(section => section.id)
        const enrollmentCount = sectionIds.length > 0
          ? await supabase.from('enrollments').select('id', { count: 'exact' }).in('section_id', sectionIds).limit(1)
          : { count: 0 }

        setStats({
          students: enrollmentCount.count || 0,
          sections: sectionIds.length,
          tasks: taskCount.count || 0,
          events: eventCount.count || 0,
        })
      } catch (err) {
        console.error('Failed to load stats:', err)
        toast.error('Failed to load dashboard stats')
      } finally {
        setStatsLoading(false)
      }
    }
    queueMicrotask(() => { void loadStats() })
  }, [user])

  const statCards = [
    { icon: Users, label: 'Total Students', value: String(stats.students), sub: `${stats.sections} sections enrolled`, iconColor: 'var(--color-gold-dark)', iconBg: 'color-mix(in srgb, var(--color-gold) 10%, transparent)' },
    { icon: ClipboardList, label: 'Active Tasks', value: String(stats.tasks), sub: 'Across all courses', iconColor: 'var(--color-accent)', iconBg: 'color-mix(in srgb, var(--color-accent) 8%, transparent)' },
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
