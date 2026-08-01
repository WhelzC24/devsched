import { useEffect, useState } from 'react'
import { Calendar, BarChart3, Users, CheckCircle2, Megaphone, Upload } from 'lucide-react'
import { supabase } from '../../lib/supabase'

interface OverviewTabProps {
  switchTab: (id: string) => void
}

export default function OverviewTab({ switchTab }: OverviewTabProps) {
  const [counts, setCounts] = useState({ students: 0, instructors: 0, admins: 0, events: 0, tasks: 0, enrolledStudents: 0 })
  const [systemStatus, setSystemStatus] = useState([
    { label: 'PWA Service Worker', value: '—', ok: false },
    { label: 'Database', value: '—', ok: false },
    { label: 'Notification Queue', value: '—', ok: false },
  ])

  useEffect(() => {
    supabase.from('profiles').select('role', { count: 'exact', head: true }).eq('role', 'student').then(({ count }) => setCounts(c => ({ ...c, students: count ?? 0 })))
    supabase.from('profiles').select('role', { count: 'exact', head: true }).eq('role', 'instructor').then(({ count }) => setCounts(c => ({ ...c, instructors: count ?? 0 })))
    supabase.from('profiles').select('role', { count: 'exact', head: true }).eq('role', 'admin').then(({ count }) => setCounts(c => ({ ...c, admins: count ?? 0 })))
    supabase.from('institutional_events').select('id', { count: 'exact', head: true }).then(({ count }) => setCounts(c => ({ ...c, events: count ?? 0 })))
    supabase.from('tasks').select('id', { count: 'exact', head: true }).then(({ count }) => setCounts(c => ({ ...c, tasks: count ?? 0 })))
    supabase.from('profiles').select('id', { count: 'exact', head: true }).then(({ count }) => setSystemStatus(prev => prev.map(s => s.label === 'Database' ? { ...s, value: count != null ? `${count} users` : '—', ok: count != null } : s)))
    supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false).then(({ count }) => setSystemStatus(prev => prev.map(s => s.label === 'Notification Queue' ? { ...s, value: count != null ? `${count} pending` : '—', ok: count != null } : s)))
    // Distinct students with at least one section enrollment (Supabase has no COUNT DISTINCT over REST)
    supabase.from('enrollments').select('student_id').then(({ data }) => setCounts(c => ({ ...c, enrolledStudents: new Set((data ?? []).map(e => e.student_id)).size })))
    // Real service worker state — production builds register one; dev legitimately reports "Not detected"
    Promise.resolve('serviceWorker' in navigator ? navigator.serviceWorker.getRegistration() : undefined)
      .then(registration => {
        const active = Boolean(navigator.serviceWorker?.controller || registration?.active)
        setSystemStatus(prev => prev.map(s => s.label === 'PWA Service Worker' ? { ...s, value: active ? 'Active' : registration ? 'Registered' : 'Not detected', ok: active || Boolean(registration) } : s))
      })
      .catch(() => setSystemStatus(prev => prev.map(s => s.label === 'PWA Service Worker' ? { ...s, value: 'Not detected', ok: false } : s)))
  }, [])

  const totalUsers = counts.students + counts.instructors + counts.admins

  const quickActions = [
    { icon: Calendar, label: 'Add Calendar Event', action: () => switchTab('calendar'), color: 'from-accent to-accent-dark' },
    { icon: Megaphone, label: 'Send Announcement', action: () => switchTab('announcements'), color: 'from-amber to-rose' },
    { icon: Upload, label: 'Upload Schedule', action: () => switchTab('schedule'), color: 'from-emerald to-emerald-dark' },
  ]

  return (
    <div className="space-y-5">
      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="stat-card">
          <div className="flex items-start justify-between mb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10">
              <Users className="h-[18px] w-[18px] text-accent" />
            </div>
          </div>
          <div className="text-2xl font-bold text-deep-50 mb-0.5">{totalUsers}</div>
          <div className="text-[11px] text-deep-300">Registered Users</div>
          <div className="text-[10px] text-deep-400 mt-1">{counts.students} students · {counts.instructors} instructors · {counts.admins} admins</div>
        </div>
        <button type="button" className="stat-card cursor-pointer w-full text-left" onClick={() => switchTab('calendar')} aria-label={`${counts.events} events published — open the institutional calendar`}>
          <div className="flex items-start justify-between mb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10">
              <Calendar className="h-[18px] w-[18px] text-emerald" />
            </div>
          </div>
          <div className="text-2xl font-bold text-deep-50 mb-0.5">{counts.events}</div>
          <div className="text-[11px] text-deep-300">Events Published</div>
          <div className="text-[10px] text-deep-400 mt-1">On institutional calendar</div>
        </button>
        <button type="button" className="stat-card cursor-pointer w-full text-left" onClick={() => switchTab('schedule')} aria-label={`${counts.tasks} tasks created — open schedules`}>
          <div className="flex items-start justify-between mb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/10">
              <BarChart3 className="h-[18px] w-[18px] text-amber" />
            </div>
          </div>
          <div className="text-2xl font-bold text-deep-50 mb-0.5">{counts.tasks}</div>
          <div className="text-[11px] text-deep-300">Tasks Created</div>
          <div className="text-[10px] text-deep-400 mt-1">Across all courses</div>
        </button>
        <button type="button" className="stat-card cursor-pointer w-full text-left" onClick={() => switchTab('courses')} aria-label={`${counts.enrolledStudents} students enrolled in at least one course section — open courses`}>
          <div className="flex items-start justify-between mb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/10">
              <Users className="h-[18px] w-[18px] text-rose" />
            </div>
          </div>
          <div className="text-2xl font-bold text-deep-50 mb-0.5">{counts.enrolledStudents}</div>
          <div className="text-[11px] text-deep-300">Active Students</div>
          <div className="text-[10px] text-deep-400 mt-1">Enrolled in a course section</div>
        </button>
      </div>

      {/* Quick actions */}
      <div>
        <h3 className="text-sm font-bold text-deep-50 mb-3">Quick Actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {quickActions.map((qa, i) => (
            <button
              key={i}
              onClick={qa.action}
              className="glass-card p-4 flex items-center gap-3 hover:bg-surface-warm/50 transition-all text-left"
            >
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${qa.color}`}>
                <qa.icon className="h-5 w-5 text-deep-50" />
              </div>
              <span className="text-sm font-semibold text-deep-50">{qa.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* System Status */}
      <div className="glass-card p-5">
        <h3 className="text-sm font-bold text-deep-50 mb-4 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-deep-400" />
          System Status
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {systemStatus.map((item, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-3 rounded-lg bg-surface-warm/20">
              <div className={`h-2.5 w-2.5 rounded-full ${item.ok ? 'bg-emerald' : 'bg-deep-300'}`} />
              <div>
                <div className="text-[10px] text-deep-400">{item.label}</div>
                <div className={`text-xs font-medium ${item.ok ? 'text-emerald' : 'text-deep-400'}`}>{item.value}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
