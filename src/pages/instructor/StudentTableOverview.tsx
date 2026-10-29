import { useDashboardMetric } from '../../features/dashboard/useDashboardMetric'
import { DashboardResourceStatus } from '../../features/dashboard/DashboardResourceStatus'
import { useState, useMemo } from 'react'
import { Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { toast } from 'sonner'
import useAuth from '../../hooks/useAuth'
import { getProfiles } from '../../lib/profilePii'
import { Table } from '../../components/application/table/table'
import { Card } from '../../components/base/card/card'
import { Pill, type PillColor } from '../../components/base/badges/pill'
import { ProgressBar, type ProgressBarColor } from '../../components/base/progress-bar/progress-bar'
import { Skeleton } from '../../components/Skeleton'
import { Button } from '../../components/base/buttons/button'
import { SortableHead } from './sortableColumnHeader'
import { nextSortState, type SortState } from './sorting'

type SectionRow = {
  id: string
  name: string | null
}

type EnrollmentRow = {
  student_id: string
  section_id: string
}

type TaskRow = {
  due_date: string | null
  status: string | null
  assigned_to: string | null
}

type OverviewRow = {
  id: string
  name: string
  section: string
  tasksDue7: string
  workload: number
  workloadColor: ProgressBarColor
  completion: number
  status: string
  statusPill: PillColor
}

type SortColumn = 'name' | 'section' | 'tasksDue7' | 'workload' | 'completion' | 'status'

const workloadSubscriptions = ['course_sections', 'enrollments', 'tasks'].map(table => ({ table }))
const emptyRows: OverviewRow[] = []

export default function StudentTableOverview() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const userId = user?.id
  const metric = useDashboardMetric<OverviewRow[]>(userId, 'instructor-student-workload', loadData, workloadSubscriptions)
  const rows = metric.data ?? emptyRows
  const loading = metric.loading && !metric.data

  function handleExportCSV() {
    if (rows.length === 0) {
      toast.info('No data to export')
      return
    }
    const headers = ['Student', 'Section', 'Tasks Due (7D)', 'Workload %', 'Completion %', 'Status']
    const csvRows = rows.map(r =>
      [r.name, r.section, r.tasksDue7, r.workload, r.completion, r.status].join(',')
    )
    const csv = [headers.join(','), ...csvRows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'student_workload.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV exported', { description: 'student_workload.csv' })
  }

  async function loadData() {
      // Handled sections only
      const { data: sections, error: sectionError } = await supabase
        .from('course_sections')
        .select('id, name')
        .eq('instructor_id', userId)
      if (sectionError) throw sectionError
      const handledSections = (sections ?? []) as SectionRow[]
      if (handledSections.length === 0) return []

      const sectionIds = handledSections.map(s => s.id)
      const sectionNameById: Record<string, string> = {}
      for (const s of handledSections) sectionNameById[s.id] = s.name || '—'

      const { data: enrollments, error: enrollmentError } = await supabase
        .from('enrollments')
        .select('student_id, section_id')
        .in('section_id', sectionIds)
      if (enrollmentError) throw enrollmentError
      const enrollmentRows = (enrollments ?? []) as EnrollmentRow[]
      const studentIds = Array.from(new Set(enrollmentRows.map(r => r.student_id)))
      if (studentIds.length === 0) return []

      const sectionByStudent: Record<string, string> = {}
      for (const e of enrollmentRows) {
        if (!sectionByStudent[e.student_id]) {
          sectionByStudent[e.student_id] = sectionNameById[e.section_id] || '—'
        }
      }

      // Tasks assigned to handled students
      const { data: tasks, error: taskError } = await supabase
        .from('tasks')
        .select('due_date, status, assigned_to')
        .in('assigned_to', studentIds)

      if (taskError) throw taskError
      const now = new Date()
      const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
      const tasksByStudent: Record<string, { due7: number; total: number; completed: number }> = {}
      for (const t of (tasks ?? []) as TaskRow[]) {
        if (!t.assigned_to) continue
        if (!tasksByStudent[t.assigned_to]) {
          tasksByStudent[t.assigned_to] = { due7: 0, total: 0, completed: 0 }
        }
        tasksByStudent[t.assigned_to].total++
        if (t.status === 'completed') tasksByStudent[t.assigned_to].completed++
        if (t.due_date) {
          const dueDate = new Date(t.due_date)
          if (dueDate >= now && dueDate <= sevenDaysLater) {
            tasksByStudent[t.assigned_to].due7++
          }
        }
      }

      const profilesById = await getProfiles(studentIds)
      const computed = studentIds.map((id) => {
        const profile = profilesById.get(id)
        const taskStats = tasksByStudent[id] || { due7: 0, total: 0, completed: 0 }
        const workload = taskStats.total > 0 ? Math.round((taskStats.due7 / Math.max(taskStats.total, 1)) * 100) : 0
        const completion = taskStats.total > 0 ? Math.round((taskStats.completed / taskStats.total) * 100) : 0

        let status = 'On Track'
        let statusPill: PillColor = 'success'
        let workloadColor: ProgressBarColor = 'coral'
        if (workload > 80) {
          status = 'Heavy Week'
          statusPill = 'warning'
          workloadColor = 'warning'
        } else if (workload > 60) {
          status = 'Busy'
          statusPill = 'coral'
        } else if (workload < 30) {
          workloadColor = 'success'
        }

        return {
          id,
          name: profile?.full_name || profile?.email || '—',
          section: sectionByStudent[id] || '—',
          tasksDue7: String(taskStats.due7),
          workload,
          workloadColor,
          completion,
          status,
          statusPill,
        }
      })

    return computed
  }

  const [sort, setSort] = useState<SortState<SortColumn>>({ column: 'name', direction: 'asc' })

  function toggleSort(column: SortColumn) {
    setSort(prev => nextSortState(prev, column))
  }

  const sortedRows = useMemo(() => {
    const copy = [...rows]
    copy.sort((a, b) => {
      let cmp: number
      switch (sort.column) {
        case 'tasksDue7':
          cmp = Number(a.tasksDue7) - Number(b.tasksDue7)
          break
        case 'workload':
          cmp = a.workload - b.workload
          break
        case 'completion':
          cmp = a.completion - b.completion
          break
        default:
          cmp = a[sort.column].localeCompare(b[sort.column])
      }
      return sort.direction === 'asc' ? cmp : -cmp
    })
    return copy
  }, [rows, sort])

  return (
    <Card id="student-workload-overview">
      <div className="ds-dashboard-panel-heading tw:mb-6">
        <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Student Workload Overview</h3>
        <button onClick={handleExportCSV} className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:p-0 tw:font-semibold tw:no-underline" style={{ fontSize: '.8125rem', color: 'var(--primary)' }}>Export CSV</button>
      </div>
      <DashboardResourceStatus label="Student workload overview" resource={metric} />
      {loading ? (
        <div className="tw:flex tw:flex-col tw:gap-2">
          <Skeleton style={{ height: 40, width: '100%' }} />
          <Skeleton style={{ height: 40, width: '100%' }} />
          <Skeleton style={{ height: 40, width: '100%' }} />
          <Skeleton style={{ height: 40, width: '100%' }} />
        </div>
      ) : metric.data === undefined ? null : rows.length === 0 ? (
        <div className="tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
          <Users className="tw:mb-4" size={32} style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
          <p className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>No students in your handled sections</p>
          <p className="tw:mt-1 tw:mb-4" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>
            Workload and completion appear here once an admin enrols students in a section you handle.
          </p>
          <Button size="sm" color="secondary" onClick={() => navigate('/courses')}>
            Go to Courses
          </Button>
        </div>
      ) : (
        <div className="tw:overflow-auto tw:rounded-lg tw:border" style={{ maxHeight: 420, borderColor: 'var(--border)' }}>
          <Table aria-label="Student workload overview">
            <Table.Header>
              <SortableHead column="name" label="Student" sort={sort} onToggle={toggleSort} />
              <SortableHead column="section" label="Section" sort={sort} onToggle={toggleSort} />
              <SortableHead column="tasksDue7" label="Tasks Due (7D)" sort={sort} onToggle={toggleSort} className="tw:text-center" />
              <SortableHead column="workload" label="Workload" sort={sort} onToggle={toggleSort} />
              <SortableHead column="completion" label="Completion" sort={sort} onToggle={toggleSort} />
              <SortableHead column="status" label="Status" sort={sort} onToggle={toggleSort} />
            </Table.Header>
            <Table.Body>
              {sortedRows.map(row => (
                <Table.Row key={row.id}>
                  <Table.Cell>
                    <span className="tw:font-medium" style={{ color: 'var(--foreground)' }}>{row.name}</span>
                  </Table.Cell>
                  <Table.Cell>
                    <span style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>{row.section}</span>
                  </Table.Cell>
                  <Table.Cell className="tw:text-center">{row.tasksDue7}</Table.Cell>
                  <Table.Cell>
                    <div className="tw:flex tw:items-center tw:gap-2">
                      <div style={{ width: 64 }}>
                        <ProgressBar value={row.workload} size="sm" color={row.workloadColor} />
                      </div>
                      <span style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{row.workload}%</span>
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="tw:flex tw:items-center tw:gap-2">
                      <div style={{ width: 48 }}>
                        <ProgressBar value={row.completion} size="sm" color="success" />
                      </div>
                      <span style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{row.completion}%</span>
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <Pill color={row.statusPill} size="sm" uppercase>{row.status}</Pill>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
      )}
    </Card>
  )
}
