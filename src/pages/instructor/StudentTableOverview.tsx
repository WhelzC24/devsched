import { useState, useEffect, useCallback, useMemo } from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { toast } from 'sonner'
import useAuth from '../../hooks/useAuth'
import { getProfiles } from '../../lib/profilePii'
import { Table } from '../../components/application/table/table'
import { Card } from '../../components/base/card/card'
import { Pill, type PillColor } from '../../components/base/badges/pill'
import { ProgressBar, type ProgressBarColor } from '../../components/base/progress-bar/progress-bar'
import { Skeleton } from '../../components/Skeleton'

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

function SortIcon({ column, sort }: { column: SortColumn; sort: { column: SortColumn; direction: 'asc' | 'desc' } }) {
  if (sort.column !== column) return <ChevronsUpDown size={12} className="ms-1 opacity-50" aria-hidden="true" />
  return sort.direction === 'asc' ? <ChevronUp size={12} className="ms-1" aria-hidden="true" /> : <ChevronDown size={12} className="ms-1" aria-hidden="true" />
}

function SortButton({ column, label, sort, onToggle }: { column: SortColumn; label: string; sort: { column: SortColumn; direction: 'asc' | 'desc' }; onToggle: (column: SortColumn) => void }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(column)}
      className="btn btn-link p-0 d-inline-flex align-items-center text-decoration-none text-uppercase small fw-semibold"
      style={{ color: 'var(--color-deep-400)' }}
    >
      {label}
      <SortIcon column={column} sort={sort} />
    </button>
  )
}

export default function StudentTableOverview() {
  const { user } = useAuth()
  const [rows, setRows] = useState<OverviewRow[]>([])
  const [loading, setLoading] = useState(true)

  const userId = user?.id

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

  const loadData = useCallback(async () => {
    try {
      if (!userId) return

      // Handled sections only
      const { data: sections } = await supabase
        .from('course_sections')
        .select('id, name')
        .eq('instructor_id', userId)
      const handledSections = (sections ?? []) as SectionRow[]
      if (handledSections.length === 0) { setRows([]); return }

      const sectionIds = handledSections.map(s => s.id)
      const sectionNameById: Record<string, string> = {}
      for (const s of handledSections) sectionNameById[s.id] = s.name || '—'

      const { data: enrollments } = await supabase
        .from('enrollments')
        .select('student_id, section_id')
        .in('section_id', sectionIds)
      const enrollmentRows = (enrollments ?? []) as EnrollmentRow[]
      const studentIds = Array.from(new Set(enrollmentRows.map(r => r.student_id)))
      if (studentIds.length === 0) { setRows([]); return }

      const sectionByStudent: Record<string, string> = {}
      for (const e of enrollmentRows) {
        if (!sectionByStudent[e.student_id]) {
          sectionByStudent[e.student_id] = sectionNameById[e.section_id] || '—'
        }
      }

      // Tasks assigned to handled students
      const { data: tasks } = await supabase
        .from('tasks')
        .select('due_date, status, assigned_to')
        .in('assigned_to', studentIds)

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

      setRows(computed)
    } catch (err) {
      console.error('Failed to load student overview:', err)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    queueMicrotask(() => {
      setLoading(true)
      if (userId) void loadData()
    })
  }, [loadData, userId])

  const [sort, setSort] = useState<{ column: SortColumn; direction: 'asc' | 'desc' }>({ column: 'name', direction: 'asc' })

  function toggleSort(column: SortColumn) {
    setSort(prev => (prev.column === column ? { column, direction: prev.direction === 'asc' ? 'desc' : 'asc' } : { column, direction: 'asc' }))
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
      <div className="d-flex align-items-center justify-content-between mb-4">
        <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Student Workload Overview</h3>
        <button onClick={handleExportCSV} className="btn btn-link p-0 fw-medium text-decoration-none" style={{ fontSize: '0.75rem', color: 'var(--color-accent-light)' }}>Export CSV</button>
      </div>
      {loading ? (
        <div className="d-flex flex-column gap-2">
          <Skeleton className="rounded-1" style={{ height: 40, width: '100%' }} />
          <Skeleton className="rounded-1" style={{ height: 40, width: '100%' }} />
          <Skeleton className="rounded-1" style={{ height: 40, width: '100%' }} />
          <Skeleton className="rounded-1" style={{ height: 40, width: '100%' }} />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-3 border border-dashed px-4 py-5 text-center small" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', color: 'var(--color-deep-400)' }}>No students found in your handled sections.</div>
      ) : (
        <div className="overflow-y-auto rounded-1 border" style={{ maxHeight: 420, borderColor: 'var(--color-border-cream)' }}>
          <Table aria-label="Student workload overview">
            <Table.Header style={{ position: 'sticky', top: 0, zIndex: 10, backgroundColor: 'var(--color-surface)' }}>
              <Table.Head><SortButton column="name" label="Student" sort={sort} onToggle={toggleSort} /></Table.Head>
              <Table.Head><SortButton column="section" label="Section" sort={sort} onToggle={toggleSort} /></Table.Head>
              <Table.Head className="text-center"><SortButton column="tasksDue7" label="Tasks Due (7D)" sort={sort} onToggle={toggleSort} /></Table.Head>
              <Table.Head><SortButton column="workload" label="Workload" sort={sort} onToggle={toggleSort} /></Table.Head>
              <Table.Head><SortButton column="completion" label="Completion" sort={sort} onToggle={toggleSort} /></Table.Head>
              <Table.Head><SortButton column="status" label="Status" sort={sort} onToggle={toggleSort} /></Table.Head>
            </Table.Header>
            <Table.Body>
              {sortedRows.map(row => (
                <Table.Row key={row.id}>
                  <Table.Cell>
                    <span className="fw-medium" style={{ color: 'var(--color-deep-100)' }}>{row.name}</span>
                  </Table.Cell>
                  <Table.Cell>
                    <span style={{ color: 'var(--color-deep-300)' }}>{row.section}</span>
                  </Table.Cell>
                  <Table.Cell className="text-center">{row.tasksDue7}</Table.Cell>
                  <Table.Cell>
                    <div className="d-flex align-items-center gap-2">
                      <div style={{ width: 64 }}>
                        <ProgressBar value={row.workload} size="sm" color={row.workloadColor} />
                      </div>
                      <span style={{ fontSize: '0.625rem', color: 'var(--color-deep-300)' }}>{row.workload}%</span>
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="d-flex align-items-center gap-2">
                      <div style={{ width: 48 }}>
                        <ProgressBar value={row.completion} size="sm" color="success" />
                      </div>
                      <span style={{ fontSize: '0.625rem', color: 'var(--color-deep-300)' }}>{row.completion}%</span>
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
