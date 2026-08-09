import { useState, useEffect, useCallback, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from 'sonner'
import useAuth from '../../hooks/useAuth'
import { getProfiles } from '../../lib/profilePii'
import {
  useLegacyTable as useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  type LegacyColumnDef as ColumnDef,
} from '@tanstack/react-table/legacy'
import { flexRender, type SortingState } from '@tanstack/react-table'
import { Table } from '../../components/application/table/table'
import type { SortDescriptor } from 'react-aria-components'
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
  workloadColor: string
  completion: number
  status: string
  statusColor: string
  statusBg: string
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
        let statusColor = 'text-emerald'
        let statusBg = 'bg-emerald/15'
        let workloadColor = 'bg-accent'
        if (workload > 80) {
          status = 'Heavy Week'
          statusColor = 'text-amber-dark'
          statusBg = 'bg-amber/15'
          workloadColor = 'bg-amber'
        } else if (workload > 60) {
          status = 'Busy'
          statusColor = 'text-accent-dark'
          statusBg = 'bg-accent/15'
        } else if (workload < 30) {
          workloadColor = 'bg-emerald'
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
          statusColor,
          statusBg,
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

  const columns = useMemo<ColumnDef<OverviewRow>[]>(() => [
    {
      accessorKey: 'name',
      header: 'Student',
      cell: ({ getValue }) => <span className="font-medium text-deep-100">{getValue<string>()}</span>,
    },
    {
      accessorKey: 'section',
      header: 'Section',
      cell: ({ getValue }) => <span className="text-deep-300">{getValue<string>()}</span>,
    },
    {
      accessorKey: 'tasksDue7',
      header: 'Tasks Due (7D)',
      cell: ({ getValue }) => <span className="block text-center">{getValue<string>()}</span>,
    },
    {
      accessorKey: 'workload',
      header: 'Workload',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <div className="w-16 progress-bar">
            <div className={`progress-bar-fill ${row.original.workloadColor}`} style={{ width: `${row.original.workload}%` }} />
          </div>
          <span className="text-[10px] text-deep-300">{row.original.workload}%</span>
        </div>
      ),
    },
    {
      accessorKey: 'completion',
      header: 'Completion',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <div className="w-12 progress-bar">
            <div className="progress-bar-fill bg-emerald" style={{ width: `${row.original.completion}%` }} />
          </div>
          <span className="text-[10px] text-deep-300">{row.original.completion}%</span>
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <span className={`tag-pill text-[9px] ${row.original.statusColor} ${row.original.statusBg}`}>
          {row.original.status}
        </span>
      ),
    },
  ], [])

  const [sorting, setSorting] = useState<SortingState>([])

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const sortDescriptor = sorting[0]
    ? { column: sorting[0].id, direction: sorting[0].desc ? 'descending' as const : 'ascending' as const }
    : undefined

  function handleSortChange(descriptor: SortDescriptor) {
    setSorting(descriptor.column ? [{ id: String(descriptor.column), desc: descriptor.direction === 'descending' }] : [])
  }

  return (
    <div id="student-workload-overview" className="glass-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-deep-50">Student Workload Overview</h3>
        <button onClick={handleExportCSV} className="text-xs text-accent-light hover:text-accent font-medium">Export CSV</button>
      </div>
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-warm bg-surface px-4 py-8 text-center text-sm text-deep-400">No students found in your handled sections.</div>
      ) : (
        <div className="max-h-[420px] overflow-y-auto rounded-lg border border-border-cream">
          <Table aria-label="Student workload overview" sortDescriptor={sortDescriptor} onSortChange={handleSortChange}>
            <Table.Header columns={table.getHeaderGroups()[0].headers} className="sticky top-0 z-10">
              {(header) => (
                <Table.Head
                  id={header.id}
                  allowsSorting={header.column.getCanSort()}
                  label={header.column.id === 'tasksDue7' ? undefined : (header.column.columnDef.header as string)}
                >
                  {header.column.id === 'tasksDue7' && (
                    <span className="w-full text-center text-xs font-semibold whitespace-nowrap text-deep-400">Tasks Due (7D)</span>
                  )}
                </Table.Head>
              )}
            </Table.Header>
            <Table.Body items={table.getRowModel().rows}>
              {(row) => (
                <Table.Row id={row.id} columns={row.getVisibleCells()}>
                  {(cell) => <Table.Cell>{flexRender(cell.column.columnDef.cell, cell.getContext())}</Table.Cell>}
                </Table.Row>
              )}
            </Table.Body>
          </Table>
        </div>
      )}
    </div>
  )
}
