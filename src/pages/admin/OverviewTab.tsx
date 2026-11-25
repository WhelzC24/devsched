import '../../features/dashboard/dashboard.css'
import { DashboardResourceStatus } from '../../features/dashboard/DashboardResourceStatus'
import { useEffect, useState } from 'react'
import { Calendar, BarChart3, Users, CheckCircle2, Megaphone, Upload, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/base/card/card'
import { CardSkeleton } from '@/components/Skeleton'
import useAuth from '../../hooks/useAuth'
import { loadAdminMetrics } from '../../features/dashboard/dashboardMetrics'
import { useDashboardMetric } from '../../features/dashboard/useDashboardMetric'

const metricSubscriptions = ['enrollments', 'institutional_events', 'tasks', 'notifications'].map(table => ({ table }))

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
    { icon: Calendar, label: 'Add Calendar Event', action: () => switchTab('calendar'), color: 'tw:bg-secondary' },
    { icon: Megaphone, label: 'Send Announcement', action: () => switchTab('announcements'), color: 'tw:bg-secondary' },
    { icon: Upload, label: 'Upload Schedule', action: () => switchTab('schedule'), color: 'tw:bg-secondary' },
  ]

  const metricCards: MetricCard[] = [
    {
      icon: Users, iconBg: 'tw:bg-secondary', iconColor: 'tw:text-primary',
      value: totalUsers, label: 'Registered Users',
      sub: `${counts.students} students · ${counts.instructors} instructors · ${counts.admins} admins`,
    },
    {
      icon: Calendar, iconBg: 'tw:bg-success', iconColor: 'tw:text-success-foreground',
      value: counts.events, label: 'Events Published', sub: 'On institutional calendar',
      tab: 'calendar', ariaLabel: `${counts.events} events published — open the institutional calendar`,
    },
    {
      icon: BarChart3, iconBg: 'tw:bg-warning', iconColor: 'tw:text-warning-foreground',
      value: counts.tasks, label: 'Tasks Created', sub: 'Across all courses',
      tab: 'schedule', ariaLabel: `${counts.tasks} tasks created — open schedules`,
    },
    {
      // Enrolment is a healthy signal, so it stays off the danger tint that the rest of the
      // app reserves for failures and alerts.
      icon: Users, iconBg: 'tw:bg-info', iconColor: 'tw:text-info-foreground',
      value: counts.enrolledStudents, label: 'Active Students', sub: 'Enrolled in a course section',
      tab: 'courses', ariaLabel: `${counts.enrolledStudents} students enrolled in at least one course section — open courses`,
    },
  ]

  return (
    <div data-ds-ui="" className="ds-dashboard">
      <DashboardResourceStatus label="Dashboard metrics" resource={metrics} />
      {/* Stats row */}
      <div className="ds-dashboard-grid ds-dashboard-gap-3">
        {loading
          ? [0, 1, 2, 3].map(i => (
            <div key={i} className="ds-dashboard-half ds-dashboard-quarter">
              <CardSkeleton />
            </div>
          ))
          : metricCards.map(({ icon: Icon, iconBg, iconColor, value, label, sub, tab, ariaLabel }) => (
            <div key={label} className="ds-dashboard-half ds-dashboard-quarter">
              <Card
                interactive={Boolean(tab)}
                onClick={tab ? () => switchTab(tab) : undefined}
                aria-label={ariaLabel}
              >
                <div className="tw:flex tw:items-start tw:justify-between tw:mb-4">
                  <div className={`tw:flex tw:items-center tw:justify-center tw:rounded-lg ${iconBg}`} style={{ width: '2.25rem', height: '2.25rem' }}>
                    <Icon size={18} className={iconColor} />
                  </div>
                </div>
                <div className="tw:text-2xl tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)' }}>{value}</div>
                <div style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{label}</div>
                <div className="tw:mt-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{sub}</div>
              </Card>
            </div>
          ))}
      </div>

      {/* Quick actions */}
      <div>
        <h3 className="tw:text-sm tw:font-semibold tw:mb-4" style={{ color: 'var(--foreground)' }}>Quick Actions</h3>
        <div className="ds-dashboard-grid ds-dashboard-gap-3">
          {quickActions.map((qa, i) => (
            <div key={i} className="ds-dashboard-full ds-dashboard-third">
              <Card interactive onClick={qa.action} className="tw:flex tw:items-center tw:gap-4">
                <div className={`tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg ${qa.color}`} style={{ width: '2.5rem', height: '2.5rem' }}>
                  <qa.icon size={20} className="tw:text-primary" />
                </div>
                <span className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>{qa.label}</span>
              </Card>
            </div>
          ))}
        </div>
      </div>

      {/* System Status */}
      <Card>
        <h3 className="tw:text-sm tw:font-semibold tw:mb-6 tw:flex tw:items-center tw:gap-2" style={{ color: 'var(--foreground)' }}>
          <CheckCircle2 size={16} style={{ color: 'var(--muted-foreground)' }} />
          System Status
        </h3>
        <div className="ds-dashboard-grid ds-dashboard-gap-4">
          {statusRows.map((item, i) => (
            <div key={i} className="ds-dashboard-half ds-dashboard-quarter">
              <div className="tw:flex tw:items-center tw:gap-4 tw:rounded-lg tw:px-4 tw:py-4" style={{ backgroundColor: 'var(--muted)' }}>
                <div className="tw:rounded-full tw:shrink-0" style={{ width: '0.625rem', height: '0.625rem', backgroundColor: item.ok ? 'var(--success-foreground)' : 'var(--muted-foreground)' }} />
                <div>
                  <div style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{item.label}</div>
                  <div className="tw:font-medium tw:text-sm" style={{ color: item.ok ? 'var(--success-foreground)' : 'var(--muted-foreground)' }}>{item.value}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
