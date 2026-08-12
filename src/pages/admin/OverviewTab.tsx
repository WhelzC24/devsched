import { useEffect, useState } from 'react'
import { Calendar, BarChart3, Users, CheckCircle2, Megaphone, Upload } from 'lucide-react'
import { Card } from '@/components/base/card/card'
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
    { icon: Calendar, label: 'Add Calendar Event', action: () => switchTab('calendar'), color: 'bg-primary' },
    { icon: Megaphone, label: 'Send Announcement', action: () => switchTab('announcements'), color: 'bg-warning' },
    { icon: Upload, label: 'Upload Schedule', action: () => switchTab('schedule'), color: 'bg-success' },
  ]

  return (
    <div className="d-flex flex-column gap-5">
      {/* Stats row */}
      <div className="row g-3">
        <div className="col-6 col-lg-3">
          <Card>
            <div className="d-flex align-items-start justify-content-between mb-3">
              <div className="d-flex align-items-center justify-content-center rounded-3 bg-primary-subtle" style={{ width: '2.25rem', height: '2.25rem' }}>
                <Users size={18} className="text-primary" />
              </div>
            </div>
            <div className="fs-4 fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>{totalUsers}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Registered Users</div>
            <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{counts.students} students · {counts.instructors} instructors · {counts.admins} admins</div>
          </Card>
        </div>
        <div className="col-6 col-lg-3">
          <Card interactive onClick={() => switchTab('calendar')} aria-label={`${counts.events} events published — open the institutional calendar`}>
            <div className="d-flex align-items-start justify-content-between mb-3">
              <div className="d-flex align-items-center justify-content-center rounded-3 bg-success-subtle" style={{ width: '2.25rem', height: '2.25rem' }}>
                <Calendar size={18} className="text-success" />
              </div>
            </div>
            <div className="fs-4 fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>{counts.events}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Events Published</div>
            <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>On institutional calendar</div>
          </Card>
        </div>
        <div className="col-6 col-lg-3">
          <Card interactive onClick={() => switchTab('schedule')} aria-label={`${counts.tasks} tasks created — open schedules`}>
            <div className="d-flex align-items-start justify-content-between mb-3">
              <div className="d-flex align-items-center justify-content-center rounded-3 bg-warning-subtle" style={{ width: '2.25rem', height: '2.25rem' }}>
                <BarChart3 size={18} className="text-warning" />
              </div>
            </div>
            <div className="fs-4 fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>{counts.tasks}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Tasks Created</div>
            <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>Across all courses</div>
          </Card>
        </div>
        <div className="col-6 col-lg-3">
          <Card interactive onClick={() => switchTab('courses')} aria-label={`${counts.enrolledStudents} students enrolled in at least one course section — open courses`}>
            <div className="d-flex align-items-start justify-content-between mb-3">
              <div className="d-flex align-items-center justify-content-center rounded-3 bg-danger-subtle" style={{ width: '2.25rem', height: '2.25rem' }}>
                <Users size={18} className="text-danger" />
              </div>
            </div>
            <div className="fs-4 fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>{counts.enrolledStudents}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Active Students</div>
            <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>Enrolled in a course section</div>
          </Card>
        </div>
      </div>

      {/* Quick actions */}
      <div>
        <h3 className="small fw-bold mb-3" style={{ color: 'var(--color-deep-50)' }}>Quick Actions</h3>
        <div className="row g-3">
          {quickActions.map((qa, i) => (
            <div key={i} className="col-12 col-sm-4">
              <Card interactive onClick={qa.action} className="d-flex align-items-center gap-3">
                <div className={`d-flex flex-shrink-0 align-items-center justify-content-center rounded-3 ${qa.color}`} style={{ width: '2.5rem', height: '2.5rem' }}>
                  <qa.icon size={20} className="text-white" />
                </div>
                <span className="small fw-semibold" style={{ color: 'var(--color-deep-50)' }}>{qa.label}</span>
              </Card>
            </div>
          ))}
        </div>
      </div>

      {/* System Status */}
      <Card>
        <h3 className="small fw-bold mb-4 d-flex align-items-center gap-2" style={{ color: 'var(--color-deep-50)' }}>
          <CheckCircle2 size={16} style={{ color: 'var(--color-deep-400)' }} />
          System Status
        </h3>
        <div className="row g-4">
          {systemStatus.map((item, i) => (
            <div key={i} className="col-6 col-lg-3">
              <div className="d-flex align-items-center gap-3 rounded-3 px-3 py-3" style={{ backgroundColor: 'var(--color-surface-warm)' }}>
                <div className="rounded-circle flex-shrink-0" style={{ width: '0.625rem', height: '0.625rem', backgroundColor: item.ok ? 'var(--color-emerald)' : 'var(--color-deep-300)' }} />
                <div>
                  <div style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{item.label}</div>
                  <div className="fw-medium small" style={{ color: item.ok ? 'var(--color-emerald)' : 'var(--color-deep-400)' }}>{item.value}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
