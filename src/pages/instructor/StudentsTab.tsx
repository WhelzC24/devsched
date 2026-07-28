import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Search, Filter, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { getProfiles } from '../../lib/profilePii'

type Student = {
  id: string
  email: string | null
  full_name: string | null
  role: string | null
  section: string
}

type EnrollmentRow = {
  student_id: string
  course_sections: { name: string | null } | { name: string | null }[] | null
}

function singleSection(section: EnrollmentRow['course_sections']) {
  return Array.isArray(section) ? section[0] ?? null : section
}

export default function StudentsTab() {
  const navigate = useNavigate()
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSection, setActiveSection] = useState('All Sections')

  const loadStudents = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, role')
        .eq('role', 'student')
      if (error) { setLoading(false); return }

      const studentProfiles = await getProfiles((data || []).map(student => student.id))
      const studentList = (data || []).map(student => ({ ...student, ...studentProfiles.get(student.id) }))

      const { data: enrollments } = await supabase
        .from('enrollments')
        .select('student_id, course_sections(name)')

      const sectionByStudent: Record<string, string> = {}
      if (enrollments) {
        for (const e of enrollments as unknown as EnrollmentRow[]) {
          sectionByStudent[e.student_id] = singleSection(e.course_sections)?.name || '—'
        }
      }

      setStudents(studentList.map(s => ({ ...s, section: sectionByStudent[s.id] || '—' })) as Student[])
    } catch (err) {
      console.error('Failed to load students:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => { void loadStudents() })
  }, [loadStudents])

  const filtered = students.filter(s =>
    (activeSection === 'All Sections' || s.section === activeSection) &&
    (!searchQuery || s.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.email?.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  const sections = ['All Sections', ...Array.from(new Set(students.map(student => student.section).filter(section => section !== '—')))]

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
        <div className="flex items-center gap-2">
          <button onClick={() => toast.info('Use the section chips to filter handled students.')} className="btn btn-ghost text-xs py-2 px-3">
            <Filter className="h-3.5 w-3.5" />
            Filter
          </button>
          <span className="rounded-lg border border-border-cream bg-surface px-3 py-2 text-[11px] text-deep-400">Admins manage official enrollments</span>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="stat-card">
          <div className="text-2xl font-bold text-deep-50">{filtered.length}</div>
          <div className="text-[11px] text-deep-300">Total Students</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-emerald">{students.length}</div>
          <div className="text-[11px] text-deep-300">Enrolled</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-amber">—</div>
          <div className="text-[11px] text-deep-300">Needs Attention</div>
        </div>
      </div>

      {/* Student table */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-deep-50">All Students</h3>
          <button onClick={() => {
            const rows = [['Name', 'Email', 'Section', 'Status']]
            for (const s of filtered) {
              rows.push([s.full_name || '', s.email || '', s.section || '', 'Active'])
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
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Email</th>
                <th>Section</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="text-center py-8 text-deep-500">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-8 text-deep-500">No students found</td></tr>
              ) : filtered.map((s) => (
                <tr key={s.id}>
                  <td className="font-medium text-deep-50">{s.full_name || '—'}</td>
                  <td className="text-deep-400 text-[11px]">{s.email}</td>
                  <td className="text-deep-400 text-[11px]">{s.section}</td>
                  <td>
                    <span className="tag-pill text-[9px] bg-emerald-500/15 text-emerald">
                      Active
                    </span>
                  </td>
                  <td>
                    <button onClick={() => navigate('/profile')} className="text-deep-500 hover:text-deep-50 transition-colors p-1">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
