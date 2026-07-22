import { useState, useEffect } from 'react'
import { UserCheck, BookOpen, Settings, Download, Search, Users as UsersIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

type ProfileRow = {
  id: string
  full_name: string | null
  email: string | null
  role: string | null
}

export default function UsersTab() {
  const navigate = useNavigate()
  const [users, setUsers] = useState<ProfileRow[]>([])
  const [counts, setCounts] = useState({ students: 0, instructors: 0, admins: 0 })
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    supabase.from('profiles').select('*').order('full_name', { ascending: true }).then(({ data }) =>
      setUsers((data || []) as ProfileRow[])
    )
    supabase.from('profiles').select('role', { count: 'exact', head: true }).eq('role', 'student').then(({ count }) => setCounts(c => ({ ...c, students: count ?? 0 })))
    supabase.from('profiles').select('role', { count: 'exact', head: true }).eq('role', 'instructor').then(({ count }) => setCounts(c => ({ ...c, instructors: count ?? 0 })))
    supabase.from('profiles').select('role', { count: 'exact', head: true }).eq('role', 'admin').then(({ count }) => setCounts(c => ({ ...c, admins: count ?? 0 })))
  }, [])

  const filtered = users.filter(u =>
    !searchQuery ||
    u.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.role?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  function exportList() {
    const csv = [['Name', 'Email', 'Role'].join(',')]
    users.forEach((u) => csv.push([u.full_name || '', u.email || '', u.role || ''].join(',')))
    const blob = new Blob([csv.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'users_export.csv'; a.click()
    URL.revokeObjectURL(url)
    toast.success('Exported', { description: `${users.length} user records.` })
  }

  function roleBadge(role: string) {
    return role === 'admin' ? 'bg-rose-500/15 text-rose'
      : role === 'instructor' ? 'bg-accent-light/15 text-accent-light'
      : 'bg-emerald-500/15 text-emerald'
  }

  const totalUsers = counts.students + counts.instructors + counts.admins

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: UsersIcon, value: String(totalUsers), label: 'Total Users', sub: 'Registered', color: 'text-accent', bg: 'bg-accent/10' },
          { icon: UserCheck, value: String(counts.students), label: 'Students', sub: 'Enrolled', color: 'text-emerald', bg: 'bg-emerald-500/10' },
          { icon: BookOpen, value: String(counts.instructors), label: 'Instructors', sub: 'Faculty', color: 'text-accent-light', bg: 'bg-accent-light/10' },
          { icon: Settings, value: String(counts.admins), label: 'Admins', sub: 'System', color: 'text-rose', bg: 'bg-rose-500/10' },
        ].map((s, i) => (
          <div key={i} className="stat-card">
            <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${s.bg}`}>
              <s.icon className={`h-[18px] w-[18px] ${s.color}`} />
            </div>
            <div className="text-2xl font-bold text-deep-50 mt-3 mb-0.5">{s.value}</div>
            <div className="text-[11px] text-deep-300">{s.label}</div>
            <div className="text-[10px] text-deep-400 mt-1">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* User table */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-deep-50">User Directory</h3>
          <button onClick={exportList} className="text-xs text-accent-light hover:text-accent font-medium">
            <Download className="h-3.5 w-3.5 inline mr-0.5" />
            Export CSV
          </button>
        </div>

        <div className="relative mb-4 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-deep-400" />
          <input className="input-field pl-9 py-2 text-xs w-full" placeholder="Search users..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        </div>

        <div className="overflow-x-auto">
          <table className="data-table w-full">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Course</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={5} className="text-center text-xs text-deep-400 py-8">No users found.</td></tr>
              ) : filtered.map((u, i) => (
                <tr key={u.id || i}>
                  <td className="font-medium text-deep-50 text-xs">{u.full_name || '—'}</td>
                  <td className="text-deep-400 text-[11px]">{u.email || '—'}</td>
                  <td>
                    <span className={`tag-pill text-[8px] ${roleBadge(u.role || 'student')}`}>
                      {u.role ? u.role.charAt(0).toUpperCase() + u.role.slice(1) : 'Student'}
                    </span>
                  </td>
                  <td className="text-deep-400 text-[11px]">
                    {u.role === 'student' ? 'BSCS' : u.role === 'instructor' ? 'Faculty' : 'IT Dept'}
                  </td>
                  <td>
                    <button onClick={() => navigate('/profile')} className="p-1 rounded text-deep-400 hover:text-white transition-colors">
                      <Settings className="h-3.5 w-3.5" />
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
