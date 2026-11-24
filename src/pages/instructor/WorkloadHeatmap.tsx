import { useDashboardMetric } from '../../features/dashboard/useDashboardMetric'
import { DashboardResourceStatus } from '../../features/dashboard/DashboardResourceStatus'
import { supabase } from '../../lib/supabase'
import useAuth from '../../hooks/useAuth'
import { DashboardWorkloadHeatmap } from '../../features/dashboard/DashboardWorkloadHeatmap'
import { buildWorkloadHeatmap, type HeatmapCell } from '../../features/dashboard/workloadHeatmap'
import { addMonths, startOfMonth } from 'date-fns'

const workloadSubscriptions = ['course_sections', 'enrollments', 'tasks'].map(table => ({ table }))

function WorkloadHeatmap() {
  const { user } = useAuth()
  const userId = user?.id
  const nowKey = new Date()
  const metric = useDashboardMetric<HeatmapCell[]>(userId, `instructor-heatmap:${nowKey.getFullYear()}-${nowKey.getMonth()}`, async () => {
    const monthStart = startOfMonth(nowKey)
    const nextMonth = addMonths(monthStart, 1)

    const { data: sections, error: sectionError } = await supabase
      .from('course_sections')
      .select('id')
      .eq('instructor_id', userId)
    if (sectionError) throw sectionError
    const sectionIds = (sections ?? []).map(s => s.id)
    if (sectionIds.length === 0) return []

    const { data: enrollments, error: enrollmentError } = await supabase
      .from('enrollments')
      .select('student_id')
      .in('section_id', sectionIds)
    if (enrollmentError) throw enrollmentError
    const studentIds = Array.from(new Set((enrollments ?? []).map(e => e.student_id)))
    if (studentIds.length === 0) return []

    const { data: tasks, error: taskError } = await supabase
      .from('tasks')
      .select('due_date')
      .in('assigned_to', studentIds)
      .gte('due_date', monthStart.toISOString())
      .lt('due_date', nextMonth.toISOString())

    if (taskError) throw taskError
    return buildWorkloadHeatmap(nowKey, (tasks ?? []).map(task => task.due_date))
  }, workloadSubscriptions)

  return <DashboardWorkloadHeatmap
    now={nowKey}
    cells={metric.data}
    loading={metric.loading && !metric.data}
    title="Student Workload Heatmap"
    describeTotal={total => `Aggregate task density per day (${total} task${total === 1 ? '' : 's'} across your students)`}
    emptyDescription="Density appears once students in your handled sections have tasks due this month."
    status={<DashboardResourceStatus label="Student workload heatmap" resource={metric} />}
    action={
        <button
          onClick={() => document.getElementById('student-workload-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:p-0 tw:font-semibold tw:no-underline tw:shrink-0"
          style={{ fontSize: '.8125rem', color: 'var(--primary)' }}
        >
          Full Analysis →
        </button>
    }
  />
}

export default WorkloadHeatmap
