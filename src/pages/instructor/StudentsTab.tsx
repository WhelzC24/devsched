import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Search } from 'lucide-react'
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

type Student = {
  id: string
  email: string | null
  full_name: string | null
  role: string | null
  section: string
  overdue: number
}

type SectionRow = {
  id: string
  name: string | null
}

type EnrollmentRow = {
  student_id: string
  section_id: string
}

type TaskRow = {
  assigned_to: string | null
}

export default function StudentsTab() {
  const { user } = useAuth()
  const [students, setStudents] = useState<Student[]>([])
  const [sectionCount, setSectionCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSection, setActiveSection] = useState('All Sections')

  const userId = user?.id

  const loadStudents = useCallback(async () => {
    try {
      if (!userId) return

      // Handled sections only
      const { data: sections } = await supabase
        .from('course_sections')
        .select('id, name')
        .eq('instructor_id', userId)
      const handledSections = (sections ?? []) as SectionRow[]
      setSectionCount(handledSections.length)
      if (handledSections.length === 0) { setStudents([]); return }

      const sectionIds = handledSections.map(s => s.id)
      const sectionNameById: Record<string, string> = {}
      for (const s of handledSections) sectionNameById[s.id] = s.name || '—'

      const { data: enrollments } = await supabase
        .from('enrollments')
        .select('student_id, section_id')
        .in('section_id', sectionIds)
      const rows = (enrollments ?? []) as EnrollmentRow[]
      const studentIds = Array.from(new Set(rows.map(r => r.student_id)))
      if (studentIds.length === 0) { setStudents([]); return }

      const sectionByStudent: Record<string, string> = {}
      for (const e of rows) {
        if (!sectionByStudent[e.student_id]) {
          sectionByStudent[e.student_id] = sectionNameById[e.section_id] || '—'
        }
      }

      // Overdue assigned tasks per student (needs attention)
      const today = new Date().toISOString().slice(0, 10)
      const { data: overdueTasks } = await supabase
        .from('tasks')
        .select('assigned_to')
        .in('assigned_to', studentIds)
        .lt('due_date', today)
        .not('status', 'in', '(completed,cancelled)')
      const overdueByStudent: Record<string, number> = {}
      for (const t of (overdueTasks ?? []) as TaskRow[]) {
        if (!t.assigned_to) continue
        overdueByStudent[t.assigned_to] = (overdueByStudent[t.assigned_to] ?? 0) + 1
      }

      const profiles = await getProfiles(studentIds)
      setStudents(studentIds.map(id => ({
        id,
        email: profiles.get(id)?.email ?? null,
        full_name: profiles.get(id)?.full_name ?? null,
        role: 'student',
        section: sectionByStudent[id] || '—',
        overdue: overdueByStudent[id] ?? 0,
      })))
    } catch (err) {
      console.error('Failed to load students:', err)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    queueMicrotask(() => {
      setLoading(true)
      if (userId) void loadStudents()
    })
  }, [loadStudents, userId])

  const filtered = students.filter(s =>
    (activeSection === 'All Sections' || s.section === activeSection) &&
    (!searchQuery || s.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.email?.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  const sections = ['All Sections', ...Array.from(new Set(students.map(student => student.section).filter(section => section !== '—')))]
  const needsAttention = students.filter(s => s.overdue > 0).length

  const columns = useMemo<ColumnDef<Student>[]>(() => [
    {
      accessorKey: 'full_name',
      header: 'Student',
      cell: ({ getValue }) => <span className="font-medium text-deep-50">{getValue<string | null>() || '—'}</span>,
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ getValue }) => <span className="text-deep-400 text-[11px]">{getValue<string | null>()}</span>,
    },
    {
      accessorKey: 'section',
      header: 'Section',
      cell: ({ getValue }) => <span className="text-deep-400 text-[11px]">{getValue<string>()}</span>,
    },
    {
      accessorKey: 'overdue',
      header: 'Status',
      cell: ({ row }) => (
        row.original.overdue > 0 ? (
          <span className="tag-pill text-[9px] bg-amber/15 text-amber-dark">
            {row.original.overdue} overdue
          </span>
        ) : (
          <span className="tag-pill text-[9px] bg-emerald/15 text-emerald">
            Active
          </span>
        )
      ),
    },
  ], [])

  const [sorting, setSorting] = useState<SortingState>([])

  const table = useReactTable({
    data: filtered,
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
    <div className="space-y-5">
      {/* Header actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-deep-400" />
            <input
              type="text"
              placeholder="Search students..."
              className="input-field pl-8 py-2 w-56"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-1.5">
            {sections.map((s) => (
              <button key={s} onClick={() => setActiveSection(s)} className={`tag-pill text-[10px] ${s === activeSection ? 'bg-accent/20 text-accent-light' : 'bg-surface-warm/30 text-deep-400 hover:text-deep-50'}`}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <span className="rounded-lg border border-border-cream bg-surface px-3 py-2 text-[11px] text-deep-400">Admins manage official enrollments</span>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="stat-card">
          <div className="text-2xl font-bold text-deep-50">{filtered.length}</div>
          <div className="text-[11px] text-deep-300">Total Students</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-amber">{needsAttention}</div>
          <div className="text-[11px] text-deep-300">Needs Attention</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-emerald">{sectionCount}</div>
          <div className="text-[11px] text-deep-300">Handled Sections</div>
        </div>
      </div>

      {/* Student table */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-deep-50">Handled Students</h3>
          <button onClick={() => {
            const rows = [['Name', 'Email', 'Section', 'Overdue Tasks']]
            for (const s of filtered) {
              rows.push([s.full_name || '', s.email || '', s.section || '', String(s.overdue)])
            }
            const csv = rows.map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
            const blob = new Blob([csv], { type: 'text/csv' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = 'student_list.csv'
            a.click()
            URL.revokeObjectURL(url)
            toast.success('CSV exported', { description: 'student_list.csv' })
          }} className="text-xs text-accent-light hover:text-accent font-medium">Export CSV</button>
        </div>
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-warm bg-surface px-4 py-8 text-center text-deep-400">No students found</div>
        ) : (
          <div className="max-h-[420px] overflow-y-auto rounded-lg border border-border-cream">
            <Table aria-label="Handled students" sortDescriptor={sortDescriptor} onSortChange={handleSortChange}>
              <Table.Header columns={table.getHeaderGroups()[0].headers} className="sticky top-0 z-10">
                {(header) => (
                  <Table.Head id={header.id} allowsSorting={header.column.getCanSort()} label={header.column.columnDef.header as string} />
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
    </div>
  )
}
