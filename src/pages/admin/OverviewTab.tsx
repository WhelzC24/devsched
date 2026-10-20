import { useEffect, useState } from 'react'
import { Calendar, BarChart3, Users, CheckCircle2, Megaphone, Upload, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/base/card/card'
import { CardSkeleton } from '@/components/Skeleton'
import useAuth from '../../hooks/useAuth'
import { loadAdminMetrics } from '../../features/dashboard/dashboardMetrics'
import { useDashboardMetric } from '../../features/dashboard/useDashboardMetric'

const metricSubscriptions = ['profiles', 'enrollments', 'institutional_events', 'tasks', 'notifications'].map(table => ({ table }))

interface OverviewTabProps {
  switchTab: (id: string) => void
}

interface MetricCard {
  icon: LucideIcon
  iconBg: string
  iconColor: string
  value: number | string
  label: string
  sub: string
  /** Present when the tile navigates — drives the interactive hover lift. */
  tab?: string
  ariaLabel?: string
}

export default function OverviewTab({ switchTab }: OverviewTabProps) {
  const { user } = useAuth()
  const metrics = useDashboardMetric(user?.id, 'admin-metrics', loadAdminMetrics, metricSubscriptions)
  const counts = metrics.data ?? { students: '—', instructors: '—', admins: '—', events: '—', tasks: '—', enrolledStudents: '—' }
  const loading = metrics.loading && !metrics.data
  const [systemStatus, setSystemStatus] = useState([
    { label: 'PWA Service Worker', value: '—', ok: false },
  ])

  useEffect(() => {
    // Real service worker state — production builds register one; dev legitimately reports "Not detected"
    Promise.resolve('serviceWorker' in navigator ? navigator.serviceWorker.getRegistration() : undefined)
      .then(registration => {
        const active = Boolean(navigator.serviceWorker?.controller || registration?.active)
        setSystemStatus(prev => prev.map(s => s.label === 'PWA Service Worker' ? { ...s, value: active ? 'Active' : registration ? 'Registered' : 'Not detected', ok: active || Boolean(registration) } : s))
      })
      .catch(() => setSystemStatus(prev => prev.map(s => s.label === 'PWA Service Worker' ? { ...s, value: 'Not detected', ok: false } : s)))
  }, [])

  const totalUsers = metrics.data ? metrics.data.students + metrics.data.instructors + metrics.data.admins : '—'
  const liveMetrics = Boolean(metrics.data && metrics.online && !metrics.loading && !metrics.error)
  const savedSuffix = liveMetrics ? '' : ' (saved)'
  const statusRows = [...systemStatus,
    { label: 'Database', value: metrics.data ? `${totalUsers} users${savedSuffix}` : metrics.loading ? 'Checking…' : 'Unavailable', ok: liveMetrics },
    { label: 'Unread Notifications', value: metrics.data ? `${metrics.data.unread} unread${savedSuffix}` : metrics.loading ? 'Checking…' : 'Unavailable', ok: liveMetrics },
  ]

  const quickActions = [
    { icon: Calendar, label: 'Add Calendar Event', action: () => switchTab('calendar'), color: 'bg-primary' },
    { icon: Megaphone, label: 'Send Announcement', action: () => switchTab('announcements'), color: 'bg-warning' },
    { icon: Upload, label: 'Upload Schedule', action: () => switchTab('schedule'), color: 'bg-success' },
  ]

  const metricCards: MetricCard[] = [
    {
      icon: Users, iconBg: 'bg-primary-subtle', iconColor: 'text-primary',
      value: totalUsers, label: 'Registered Users',
      sub: `${counts.students} students · ${counts.instructors} instructors · ${counts.admins} admins`,
    },
    {
      icon: Calendar, iconBg: 'bg-success-subtle', iconColor: 'text-success',
      value: counts.events, label: 'Events Published', sub: 'On institutional calendar',
      tab: 'calendar', ariaLabel: `${counts.events} events published — open the institutional calendar`,
    },
    {
      icon: BarChart3, iconBg: 'bg-warning-subtle', iconColor: 'text-warning',
      value: counts.tasks, label: 'Tasks Created', sub: 'Across all courses',
      tab: 'schedule', ariaLabel: `${counts.tasks} tasks created — open schedules`,
    },
    {
      // Enrolment is a healthy signal, so it stays off the danger tint that the rest of the
      // app reserves for failures and alerts.
      icon: Users, iconBg: 'bg-info-subtle', iconColor: 'text-info-emphasis',
      value: counts.enrolledStudents, label: 'Active Students', sub: 'Enrolled in a course section',
      tab: 'courses', ariaLabel: `${counts.enrolledStudents} students enrolled in at least one course section — open courses`,
    },
  ]

  return (
    <div className="d-flex flex-column gap-5">
      {!metrics.online && metrics.data && <div role="status" className="alert alert-info">Offline. Showing last saved dashboard values.</div>}
      {(metrics.error || (!metrics.loading && !metrics.data)) && <div role="alert" className="alert alert-warning">Dashboard metrics unavailable. {metrics.data ? 'Showing last saved values. ' : ''}<button className="btn btn-sm btn-outline-secondary" onClick={() => void metrics.refresh()}>Retry</button></div>}
      {/* Stats row */}
      <div className="row g-3">
        {loading
          ? [0, 1, 2, 3].map(i => (
            <div key={i} className="col-6 col-lg-3">
              <CardSkeleton />
            </div>
          ))
          : metricCards.map(({ icon: Icon, iconBg, iconColor, value, label, sub, tab, ariaLabel }) => (
            <div key={label} className="col-6 col-lg-3">
              <Card
                interactive={Boolean(tab)}
                onClick={tab ? () => switchTab(tab) : undefined}
                aria-label={ariaLabel}
              >
                <div className="d-flex align-items-start justify-content-between mb-3">
                  <div className={`d-flex align-items-center justify-content-center rounded-3 ${iconBg}`} style={{ width: '2.25rem', height: '2.25rem' }}>
                    <Icon size={18} className={iconColor} />
                  </div>
                </div>
                <div className="fs-4 fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>{value}</div>
                <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>{label}</div>
                <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{sub}</div>
              </Card>
            </div>
          ))}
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
          {statusRows.map((item, i) => (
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
