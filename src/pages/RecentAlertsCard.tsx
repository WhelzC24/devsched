import { Link } from 'react-router-dom'
import useNotifications from '../hooks/useNotifications'
import { getRecentAlerts } from './dashboardAlerts'
import { NOTIFICATION_TYPE_META, DEFAULT_NOTIFICATION_TYPE_META } from '../lib/notificationTypeMeta'
import { Card } from '@/components/base/card/card'
import { Skeleton } from '../components/Skeleton'

function formatAlertTime(ts: string) {
  const d = new Date(ts)
  const diffMs = Date.now() - d.getTime()
  const diffMins = Math.max(0, Math.round(diffMs / (1000 * 60)))
  const diffHrs = diffMs / (1000 * 60 * 60)

  if (diffHrs < 1) return `${diffMins}m ago`
  if (diffHrs < 24) return `${Math.round(diffHrs)}h ago`
  if (diffHrs < 48) return 'Yesterday'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const clamp2Style = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical' as const,
  overflow: 'hidden',
}

type RecentAlertsCardProps = {
  search?: string
}

export default function RecentAlertsCard({ search = '' }: RecentAlertsCardProps) {
  const { notifications, markAllRead, loading } = useNotifications()
  const alerts = getRecentAlerts(notifications)

  return (
    <Card>
      <div className="d-flex align-items-center justify-content-between mb-4">
        <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Recent Alerts</h3>
        {alerts.length > 0 ? (
          <button type="button" onClick={markAllRead} className="btn btn-link link-primary p-0 small fw-medium text-decoration-none">Mark All Read</button>
        ) : (
          <Link to={`/notifications${search}`} className="link-primary small fw-medium text-decoration-none">View All</Link>
        )}
      </div>
      <div className="d-flex flex-column gap-3">
        {alerts.map((alert) => {
          const meta = NOTIFICATION_TYPE_META[alert.type] || DEFAULT_NOTIFICATION_TYPE_META
          const Icon = meta.icon
          return (
            <div key={alert.id} className="d-flex align-items-start gap-3 px-2 py-2 rounded-3" style={{ backgroundColor: 'rgba(var(--bs-primary-rgb), 0.03)' }}>
              <div className={`d-flex flex-shrink-0 align-items-center justify-content-center rounded-3 ${meta.iconBg} ${meta.iconColor}`} style={{ width: '2rem', height: '2rem' }}>
                <Icon size={16} />
              </div>
              <div style={{ flex: '1 1 0%', minWidth: 0 }}>
                <div className="small fw-semibold" style={{ color: 'var(--color-deep-100)' }}>{alert.title}</div>
                {alert.message && <div className="mt-1" style={{ ...clamp2Style, fontSize: '0.6875rem', color: 'var(--color-deep-300)' }}>{alert.message}</div>}
                <div className="mt-1" style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)' }}>{formatAlertTime(alert.created_at)}</div>
              </div>
            </div>
          )
        })}
        {loading ? (
          <>
            {[0, 1, 2].map(i => <Skeleton key={i} style={{ height: 48 }} />)}
          </>
        ) : alerts.length === 0 && (
          <div className="rounded-3 border px-4 py-4 text-center" style={{ borderStyle: 'dashed', borderColor: 'var(--color-deep-400)', backgroundColor: 'var(--color-surface)' }}>
            <p className="small fw-medium mb-0" style={{ color: 'var(--color-deep-200)' }}>No unread alerts</p>
            <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>New announcements and deadlines will appear here.</p>
          </div>
        )}
      </div>
    </Card>
  )
}
