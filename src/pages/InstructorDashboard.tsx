import { Link, useSearchParams } from 'react-router-dom'
import { Users, ClipboardList, BarChart3, Calendar, BookOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import useAuth from '../hooks/useAuth'
import DashboardTab from './instructor/DashboardTab'
import StudentsTab from './instructor/StudentsTab'
import CalendarTab from './instructor/CalendarTab'
import ScheduleTab from './instructor/ScheduleTab'
import TabTransition from '../components/TabTransition'

function CourseScopedWorkNotice() {
  return (
    <div className="glass-card p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent-dark">
          <BookOpen className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-deep-50">Open a Course Workspace</h2>
          <p className="mt-1 max-w-xl text-sm text-deep-300">
            Assignments and group projects are now managed inside each handled course so coursework, roster, submissions, and collaboration stay together.
          </p>
          <Link to="/courses" className="btn btn-primary mt-4 px-4 py-2 text-xs">Go to Courses</Link>
        </div>
      </div>
    </div>
  )
}

export default function InstructorDashboard() {
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const tab = searchParams.get('tab') || 'dashboard'

  const [stats, setStats] = useState({ students: 0, sections: 0, tasks: 0, events: 0 })

  useEffect(() => {
    async function loadStats() {
      if (!user) return
      try {
        const now = new Date()
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
        const [sectionsResult, taskCount, eventCount] = await Promise.all([
          supabase.from('course_sections').select('id').eq('instructor_id', user.id),
          supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('created_by', user.id),
          supabase.from('institutional_events').select('*', { count: 'exact', head: true }).gte('event_date', monthStart).lt('event_date', monthEnd),
        ])
        const sectionIds = (sectionsResult.data ?? []).map(section => section.id)
        const enrollmentCount = sectionIds.length > 0
          ? await supabase.from('enrollments').select('*', { count: 'exact', head: true }).in('section_id', sectionIds)
          : { count: 0 }

        setStats({
          students: enrollmentCount.count || 0,
          sections: sectionIds.length,
          tasks: taskCount.count || 0,
          events: eventCount.count || 0,
        })
      } catch (err) {
        console.error('Failed to load stats:', err)
      }
    }
    queueMicrotask(() => { void loadStats() })
  }, [user])

  const statCards = [
    { icon: Users, label: 'Total Students', value: String(stats.students), sub: `${stats.sections} sections enrolled`, color: 'text-accent', bg: 'bg-accent/10' },
    { icon: ClipboardList, label: 'Active Tasks', value: String(stats.tasks), sub: 'Across all courses', color: 'text-accent-light', bg: 'bg-accent-light/10' },
    { icon: Calendar, label: 'Institutional Events', value: String(stats.events), sub: 'This month', color: 'text-emerald', bg: 'bg-emerald/10' },
    { icon: BarChart3, label: 'Sections', value: String(stats.sections), sub: 'Course sections', color: 'text-amber', bg: 'bg-amber/10' },
  ]

  return (
    <div className="space-y-5">
      <TabTransition tabKey={tab}>
        {tab === 'dashboard' && <DashboardTab stats={statCards} />}
        {tab === 'students' && <StudentsTab />}
        {(tab === 'assignments' || tab === 'projects') && <CourseScopedWorkNotice />}
        {tab === 'calendar' && <CalendarTab />}
        {tab === 'schedule' && <ScheduleTab />}
      </TabTransition>
    </div>
  )
}
