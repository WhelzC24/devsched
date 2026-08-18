import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Search, Users, AlertTriangle, BookOpen } from 'lucide-react'
import { toast } from 'sonner'
import useAuth from '../../hooks/useAuth'
import { getProfiles } from '../../lib/profilePii'
import { Table } from '../../components/application/table/table'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '../../components/base/card/card'
import { Pill } from '../../components/base/badges/pill'
import { Input } from '../../components/base/input/input'
import { SegmentedControl } from '../../components/application/tabs/segmented-control'
import { Button } from '../../components/base/buttons/button'
import { SortableHead } from './sortableColumnHeader'
import { nextSortState, type SortState } from './sorting'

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

type SortColumn = 'full_name' | 'email' | 'section' | 'overdue'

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
      toast.error('Failed to load students')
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

  const [sort, setSort] = useState<SortState<SortColumn>>({ column: 'full_name', direction: 'asc' })

  function toggleSort(column: SortColumn) {
    setSort(prev => nextSortState(prev, column))
  }

  const sortedStudents = useMemo(() => {
    const copy = [...filtered]
    copy.sort((a, b) => {
      let cmp: number
      if (sort.column === 'overdue') {
        cmp = a.overdue - b.overdue
      } else {
        cmp = (a[sort.column] || '').localeCompare(b[sort.column] || '')
      }
      return sort.direction === 'asc' ? cmp : -cmp
    })
    return copy
  }, [filtered, sort])

  function handleExportCSV() {
    if (filtered.length === 0) {
      toast.info('No students to export')
      return
    }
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
  }

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header actions */}
      <div className="d-flex flex-column flex-lg-row gap-3 align-items-lg-center justify-content-lg-between">
        <div className="d-flex flex-column flex-sm-row flex-wrap gap-2 align-items-sm-center">
          <div style={{ width: '100%', maxWidth: 256 }}>
            <Input
              icon={Search}
              placeholder="Search students..."
              aria-label="Search students"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
          <SegmentedControl
            options={sections.map((s) => ({ id: s, label: s }))}
            value={activeSection}
            onChange={id => setActiveSection(String(id))}
            aria-label="Filter by section"
          />
        </div>
        <p className="mb-0 text-lg-end" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>Admins manage official enrollments</p>
      </div>

      {/* Stats row */}
      <div className="row row-cols-1 row-cols-sm-3 g-3">
        <div className="col">
          <Card className="h-100">
            <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--color-cyan) 12%, transparent)' }}>
              <Users size={18} style={{ color: 'var(--color-cyan)' }} aria-hidden="true" />
            </div>
            {loading ? (
              <Skeleton className="mt-3 mb-1" style={{ height: 30, width: '40%' }} />
            ) : (
              <div className="mt-3 fs-3 fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>{filtered.length}</div>
            )}
            <div className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>Total Students</div>
          </Card>
        </div>
        <div className="col">
          <Card className="h-100">
            <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--color-amber) 12%, transparent)' }}>
              <AlertTriangle size={18} style={{ color: 'var(--color-amber-dark)' }} aria-hidden="true" />
            </div>
            {loading ? (
              <Skeleton className="mt-3 mb-1" style={{ height: 30, width: '40%' }} />
            ) : (
              <div className="mt-3 fs-3 fw-bold mb-1" style={{ color: 'var(--color-amber-dark)' }}>{needsAttention}</div>
            )}
            <div className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>Needs Attention</div>
          </Card>
        </div>
        <div className="col">
          <Card className="h-100">
            <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--color-gold) 12%, transparent)' }}>
              <BookOpen size={18} className="text-gold" aria-hidden="true" />
            </div>
            {loading ? (
              <Skeleton className="mt-3 mb-1" style={{ height: 30, width: '40%' }} />
            ) : (
              <div className="mt-3 fs-3 fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>{sectionCount}</div>
            )}
            <div className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>Handled Sections</div>
          </Card>
        </div>
      </div>

      {/* Student table */}
      <Card>
        <div className="d-flex align-items-center justify-content-between mb-4">
          <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Handled Students</h3>
          <button
            onClick={handleExportCSV}
            className="btn btn-link p-0 fw-semibold text-decoration-none"
            style={{ fontSize: 'var(--text-xs)', color: 'var(--color-accent)' }}
          >
            Export CSV
          </button>
        </div>
        {loading ? (
          <div className="d-flex flex-column gap-2">
            <Skeleton style={{ height: 40, width: '100%' }} />
            <Skeleton style={{ height: 40, width: '100%' }} />
            <Skeleton style={{ height: 40, width: '100%' }} />
            <Skeleton style={{ height: 40, width: '100%' }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3 border border-dashed p-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
            <Users className="mb-3" size={32} style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} aria-hidden="true" />
            {students.length === 0 ? (
              <>
                <p className="small fw-semibold mb-0" style={{ color: 'var(--color-deep-100)' }}>No students enrolled yet</p>
                <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>
                  Students appear here once an admin enrols them in a section you handle.
                </p>
              </>
            ) : (
              <>
                <p className="small fw-semibold mb-0" style={{ color: 'var(--color-deep-100)' }}>No students match your filters</p>
                <p className="mt-1 mb-3" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>
                  Try a different search term or section filter.
                </p>
                <Button
                  size="sm"
                  color="secondary"
                  onClick={() => { setSearchQuery(''); setActiveSection('All Sections') }}
                >
                  Clear filters
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className="overflow-y-auto rounded-3 border" style={{ maxHeight: 420, borderColor: 'var(--color-border-cream)' }}>
            <Table aria-label="Handled students">
              <Table.Header>
                <SortableHead column="full_name" label="Student" sort={sort} onToggle={toggleSort} />
                <SortableHead column="email" label="Email" sort={sort} onToggle={toggleSort} />
                <SortableHead column="section" label="Section" sort={sort} onToggle={toggleSort} />
                <SortableHead column="overdue" label="Status" sort={sort} onToggle={toggleSort} />
              </Table.Header>
              <Table.Body>
                {sortedStudents.map(student => (
                  <Table.Row key={student.id}>
                    <Table.Cell>
                      <span className="fw-medium" style={{ color: 'var(--color-deep-100)' }}>{student.full_name || '—'}</span>
                    </Table.Cell>
                    <Table.Cell>
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>{student.email}</span>
                    </Table.Cell>
                    <Table.Cell>
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>{student.section}</span>
                    </Table.Cell>
                    <Table.Cell>
                      {student.overdue > 0 ? (
                        <Pill color="warning" size="sm" uppercase>{student.overdue} overdue</Pill>
                      ) : (
                        <Pill color="success" size="sm" uppercase>Active</Pill>
                      )}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        )}
      </Card>
    </div>
  )
}
