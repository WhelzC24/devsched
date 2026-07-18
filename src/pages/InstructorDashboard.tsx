import { useSearchParams } from 'react-router-dom'
import { Users, ClipboardList, BarChart3, Calendar } from 'lucide-react'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import DashboardTab from './instructor/DashboardTab'
import StudentsTab from './instructor/StudentsTab'
import AssignmentsTab from './instructor/AssignmentsTab'
import ProjectsTab from './instructor/ProjectsTab'
import CalendarTab from './instructor/CalendarTab'
import ScheduleTab from './instructor/ScheduleTab'

export default function InstructorDashboard() {
  const [searchParams] = useSearchParams()
  const tab = searchParams.get('tab') || 'dashboard'

  const [stats, setStats] = useState({ students: 0, sections: 0, tasks: 0, events: 0 })

  useEffect(() => {
    async function loadStats() {
      try {
        const [studentCount, sectionCount, taskCount, eventCount] = await Promise.all([
          supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'student'),
          supabase.from('course_sections').select('*', { count: 'exact', head: true }),
          supabase.from('tasks').select('*', { count: 'exact', head: true }),
          supabase.from('institutional_events').select('*', { count: 'exact', head: true }),
        ])
        setStats({
          students: studentCount.count || 0,
          sections: sectionCount.count || 0,
          tasks: taskCount.count || 0,
          events: eventCount.count || 0,
        })
      } catch (err) {
        console.error('Failed to load stats:', err)
      }
    }
    loadStats()
  }, [])

  const statCards = [
    { icon: Users, label: 'Total Students', value: String(stats.students), sub: `${stats.sections} sections enrolled`, color: 'text-accent', bg: 'bg-accent/10' },
    { icon: ClipboardList, label: 'Active Tasks', value: String(stats.tasks), sub: 'Across all courses', color: 'text-accent-light', bg: 'bg-accent-light/10' },
    { icon: Calendar, label: 'Institutional Events', value: String(stats.events), sub: 'This month', color: 'text-emerald', bg: 'bg-emerald-500/10' },
    { icon: BarChart3, label: 'Enrolled Students', value: String(stats.students), sub: `${stats.sections} sections`, color: 'text-amber', bg: 'bg-amber-500/10' },
  ]

  return (
    <div className="space-y-5">
      {tab === 'dashboard' && <DashboardTab stats={statCards} />}
      {tab === 'students' && <StudentsTab />}
      {tab === 'assignments' && <AssignmentsTab />}
      {tab === 'projects' && <ProjectsTab />}
      {tab === 'calendar' && <CalendarTab />}
      {tab === 'schedule' && <ScheduleTab />}
    </div>
  )
}
