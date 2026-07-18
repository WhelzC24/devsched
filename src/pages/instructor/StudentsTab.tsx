import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { Search, UserPlus, X, Filter, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'

export default function StudentsTab() {
  const navigate = useNavigate()
  const [students, setStudents] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSection, setActiveSection] = useState('All Sections')
  const [showAddModal, setShowAddModal] = useState(false)
  const [addForm, setAddForm] = useState({ email: '', full_name: '', section: '3B' })
  const [addStatus, setAddStatus] = useState('')

  useEffect(() => {
    loadStudents()
  }, [])

  async function loadStudents() {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, role')
        .eq('role', 'student')
      if (error) { setLoading(false); return }

      const studentList = data || []

      const { data: enrollments } = await supabase
        .from('enrollments')
        .select('student_id, course_sections(name)')

      const sectionByStudent: Record<string, string> = {}
      if (enrollments) {
        for (const e of enrollments) {
          sectionByStudent[e.student_id] = (e as any).course_sections?.name || '—'
        }
      }

      setStudents(studentList.map(s => ({ ...s, section: sectionByStudent[s.id] || '—' })))
    } catch (err) {
      console.error('Failed to load students:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault()
    if (!addForm.email.trim() || !addForm.full_name.trim()) return
    setAddStatus('Adding...')
    try {
      // Create auth user via signup, then enroll
      const { data, error } = await supabase.auth.signUp({
        email: addForm.email.trim(),
        password: 'TempPass123!',
        options: { data: { full_name: addForm.full_name.trim() } }
      })
      if (error) throw error
      if (data.user) {
        // Update profile role to student
        await supabase.from('profiles').upsert({
          id: data.user.id,
          email: addForm.email.trim(),
          full_name: addForm.full_name.trim(),
          role: 'student',
        })
        // Get section id
        const { data: sections } = await supabase
          .from('course_sections')
          .select('id')
          .eq('name', addForm.section)
          .single()
        if (sections) {
          await supabase.from('enrollments').insert({
            student_id: data.user.id,
            section_id: sections.id,
          })
        }
        setAddStatus(`Added ${addForm.full_name}! Initial password: TempPass123!`)
        setAddForm({ email: '', full_name: '', section: '3B' })
        loadStudents()
      }
    } catch (err: any) {
      setAddStatus(`Error: ${err.message}`)
    }
  }

  const filtered = students.filter(s =>
    (activeSection === 'All Sections' || s.section === activeSection) &&
    (!searchQuery || s.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.email?.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  const sections = ['All Sections', '3A', '3B']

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
          <button onClick={() => toast.info('Advanced filters coming soon')} className="btn btn-ghost text-xs py-2 px-3">
            <Filter className="h-3.5 w-3.5" />
            Filter
          </button>
          <button className="btn btn-primary text-xs py-2 px-3" onClick={() => setShowAddModal(true)}>
            <UserPlus className="h-3.5 w-3.5" />
            Add Student
          </button>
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

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-border-cream bg-surface p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-deep-50">Add Student</h2>
              <button onClick={() => setShowAddModal(false)} className="rounded-lg p-1.5 text-deep-400 hover:bg-surface-warm hover:text-deep-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Full Name *</label>
                <input
                  className="input-field w-full"
                  placeholder="e.g. Dela Cruz, Juan"
                  value={addForm.full_name}
                  onChange={e => setAddForm(f => ({ ...f, full_name: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Email *</label>
                <input
                  type="email"
                  className="input-field w-full"
                  placeholder="e.g. juan.delacruz@bisu.edu.ph"
                  value={addForm.email}
                  onChange={e => setAddForm(f => ({ ...f, email: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Section</label>
                <select
                  className="input-field w-full"
                  value={addForm.section}
                  onChange={e => setAddForm(f => ({ ...f, section: e.target.value }))}
                >
                  <option value="3A">3A</option>
                  <option value="3B">3B</option>
                  <option value="3C">3C</option>
                </select>
              </div>
              {addStatus && (
                <div className={`rounded-lg px-3 py-2 text-xs ${
                  addStatus.startsWith('Error') ? 'bg-rose-500/10 border border-rose-500/20 text-rose' :
                  addStatus.startsWith('Added') ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald' :
                  'text-deep-400'
                }`}>
                  {addStatus}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="btn-ghost text-xs px-4 py-2 rounded-lg">Cancel</button>
                <button type="submit" className="btn btn-primary text-xs px-5 py-2 rounded-lg">
                  Add Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
