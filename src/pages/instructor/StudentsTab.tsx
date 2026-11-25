import '@/styles/role-pages.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Search, Users, AlertTriangle, BookOpen, Download, KeyRound } from 'lucide-react'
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
import { useStudentSignins } from './useStudentSignins'
import { formatAcademicDateTime } from '../../features/academic/sharedDateFormat'
import { useRealtimeRefresh, type RealtimeRefreshSubscription } from '../../hooks/useRealtimeRefresh'

const studentScopeSubscriptions: RealtimeRefreshSubscription[] = [{ table: 'course_sections' }, { table: 'enrollments' }]

type Student = {
  id: string
  email: string | null
  full_name: string | null
  role: string | null
  section: string
  year: string | null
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

type SortColumn = 'full_name' | 'email' | 'year' | 'overdue'

export default function StudentsTab() {
  const { user } = useAuth()
  return <StudentsTable key={user?.id} />
}

function StudentsTable() {
  const { user } = useAuth()
  const [students, setStudents] = useState<Student[]>([])
  const [sectionCount, setSectionCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSection, setActiveSection] = useState('All Sections')

  const [resettingId, setResettingId] = useState<string | null>(null)
  const sendingReset = useRef(false)

  async function sendReset(student: Student) {
    if (!student.email || sendingReset.current) return
    sendingReset.current = true
    setResettingId(student.id)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(student.email, {
        redirectTo: `${window.location.origin}/auth`,
      })
      if (error) throw error
      toast.success('Password reset email sent', { description: student.email })
    } catch (error) {
      toast.error('Password reset email was not sent', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      sendingReset.current = false
      setResettingId(null)
    }
  }

  const userId = user?.id
  const studentIds = useMemo(() => students.map(student => student.id).sort(), [students])
  const signins = useStudentSignins(userId, studentIds)
  const loadVersion = useRef(0)

  const loadStudents = useCallback(async () => {
    const request = ++loadVersion.current
    try {
      if (!userId) return

      // Handled sections only
      const { data: sections } = await supabase
        .from('course_sections')
        .select('id, name')
        .eq('instructor_id', userId)
        .is('archived_at', null)
      const handledSections = (sections ?? []) as SectionRow[]
      if (request !== loadVersion.current) return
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
      if (request !== loadVersion.current) return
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
      if (request !== loadVersion.current) return
      setStudents(studentIds.map(id => ({
        id,
        email: profiles.get(id)?.email ?? null,
        full_name: profiles.get(id)?.full_name ?? null,
        role: 'student',
        year: profiles.get(id)?.year_level || null,
        section: sectionByStudent[id] || '—',
        overdue: overdueByStudent[id] ?? 0,
      })))
    } catch (err) {
      if (request !== loadVersion.current) return
      console.error('Failed to load students:', err)
      toast.error('Failed to load students')
    } finally {
      if (request === loadVersion.current) setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    let active = true
    const version = loadVersion
    queueMicrotask(() => {
      if (!active) return
      setLoading(true)
      if (userId) void loadStudents()
    })
    return () => { active = false; version.current++ }
  }, [loadStudents, userId])
  useRealtimeRefresh({ channelName: userId ? `handled-students:${userId}` : null, subscriptions: studentScopeSubscriptions, enabled: Boolean(userId), onRefresh: loadStudents })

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
    const rows = [['Name', 'Email', 'Year', 'Overdue Tasks']]
    for (const s of filtered) {
      rows.push([s.full_name || '', s.email || '', s.year || '', String(s.overdue)])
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
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-6">
      {/* Header actions */}
      <div className="tw:flex tw:flex-col tw:xl:flex-row tw:gap-4 tw:xl:items-center tw:xl:justify-between">
        <div className="tw:flex tw:flex-col tw:sm:flex-row tw:flex-wrap tw:gap-2 tw:sm:items-center">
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
        <p className="tw:mb-0 tw:xl:text-right" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Admins manage official enrollments</p>
      </div>

      {/* Stats row */}
      <div className="ds-role-grid ds-role-cols-1 ds-role-sm-3 ds-role-gap-3">
        <div className="ds-role-cell">
          <Card className="tw:h-full">
            <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--info-foreground) 12%, transparent)' }}>
              <Users size={18} style={{ color: 'var(--info-foreground)' }} aria-hidden="true" />
            </div>
            {loading ? (
              <Skeleton className="tw:mt-4 tw:mb-1" style={{ height: 30, width: '40%' }} />
            ) : (
              <div className="tw:mt-4 tw:text-3xl tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)' }}>{filtered.length}</div>
            )}
            <div className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Total Students</div>
          </Card>
        </div>
        <div className="ds-role-cell">
          <Card className="tw:h-full">
            <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--warning-foreground) 12%, transparent)' }}>
              <AlertTriangle size={18} style={{ color: 'var(--warning-foreground)' }} aria-hidden="true" />
            </div>
            {loading ? (
              <Skeleton className="tw:mt-4 tw:mb-1" style={{ height: 30, width: '40%' }} />
            ) : (
              <div className="tw:mt-4 tw:text-3xl tw:font-semibold tw:mb-1" style={{ color: 'var(--warning-foreground)' }}>{needsAttention}</div>
            )}
            <div className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Needs Attention</div>
          </Card>
        </div>
        <div className="ds-role-cell">
          <Card className="tw:h-full">
            <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--primary) 12%, transparent)' }}>
              <BookOpen size={18} className="tw:text-warning-foreground" aria-hidden="true" />
            </div>
            {loading ? (
              <Skeleton className="tw:mt-4 tw:mb-1" style={{ height: 30, width: '40%' }} />
            ) : (
              <div className="tw:mt-4 tw:text-3xl tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)' }}>{sectionCount}</div>
            )}
            <div className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Handled Sections</div>
          </Card>
        </div>
      </div>

      {/* Student table */}
      <Card>
        <div className="tw:mb-3 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
          <h3 className="tw:mb-0 tw:text-base tw:font-semibold">Handled Students</h3>
          <Button color="secondary" size="sm" iconLeading={Download} onClick={handleExportCSV}>
            Export CSV
          </Button>
        </div>
        <p className="tw:mb-3 tw:text-sm tw:text-muted-foreground">Last successful sign-in is account-level authentication time. It refreshes about once a minute while this page is visible.</p>
        {signins.unavailable && <div role="status" className="tw:mb-3 tw:flex tw:flex-wrap tw:items-center tw:gap-2"><span>Sign-in history is unavailable.</span><Button color="secondary" size="sm" onClick={() => void signins.refresh()}>Retry sign-in history</Button></div>}
        {loading ? (
          <div className="tw:flex tw:flex-col tw:gap-2">
            <Skeleton style={{ height: 40, width: '100%' }} />
            <Skeleton style={{ height: 40, width: '100%' }} />
            <Skeleton style={{ height: 40, width: '100%' }} />
            <Skeleton style={{ height: 40, width: '100%' }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
            <Users className="tw:mb-4" size={32} style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
            {students.length === 0 ? (
              <>
                <p className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>No students enrolled yet</p>
                <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>
                  Students appear here once an admin enrols them in a section you handle.
                </p>
              </>
            ) : (
              <>
                <p className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>No students match your filters</p>
                <p className="tw:mt-1 tw:mb-4" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>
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
          <div className="tw:overflow-auto tw:rounded-lg tw:border" style={{ maxHeight: 420, borderColor: 'var(--border)' }}>
            <Table aria-label="Handled students">
              <Table.Header className="tw:[&_th>button]:border-transparent tw:[&_th>button]:px-1">
                <SortableHead column="full_name" label="Student" sort={sort} onToggle={toggleSort} />
                <SortableHead column="email" label="Email" sort={sort} onToggle={toggleSort} />
                <SortableHead column="year" label="Year" sort={sort} onToggle={toggleSort} />
                <SortableHead column="overdue" label="Status" sort={sort} onToggle={toggleSort} />
                <Table.Head>Last successful sign-in</Table.Head>
                <Table.Head>Account recovery</Table.Head>
              </Table.Header>
              <Table.Body>
                {sortedStudents.map(student => (
                  <Table.Row key={student.id}>
                    <Table.Cell>
                      <span className="tw:font-medium" style={{ color: 'var(--foreground)' }}>{student.full_name || '—'}</span>
                    </Table.Cell>
                    <Table.Cell>
                      <span className="tw:text-sm tw:text-muted-foreground tw:[overflow-wrap:anywhere]">{student.email}</span>
                    </Table.Cell>
                    <Table.Cell>
                      <span style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{student.year || '—'}</span>
                    </Table.Cell>
                    <Table.Cell>
                      {student.overdue > 0 ? (
                        <Pill color="warning" size="sm" uppercase>{student.overdue} overdue</Pill>
                      ) : (
                        <Pill color="success" size="sm" uppercase>Active</Pill>
                      )}
                    </Table.Cell>
                    <Table.Cell>
                      {signins.loading ? 'Loading...' : signins.unavailable ? 'Unavailable' : signins.times.get(student.id)
                        ? <time dateTime={signins.times.get(student.id)!}>{formatAcademicDateTime(signins.times.get(student.id)!)}</time>
                        : 'No successful sign-in recorded'}
                    </Table.Cell>
                    <Table.Cell>
                      <Button size="sm" color="secondary" iconLeading={KeyRound}
                        isDisabled={!student.email || resettingId !== null} isLoading={resettingId === student.id}
                        aria-label={`Send password reset email to ${student.email || student.full_name || 'student'}`}
                        onClick={() => void sendReset(student)}>Send reset link</Button>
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
