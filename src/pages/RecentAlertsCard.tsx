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
    <Card className="tw:h-full">
      <div className="ds-dashboard-panel-heading tw:mb-6">
        <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Recent Alerts</h3>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3">
          {alerts.length > 0 && (
            <button type="button" onClick={markAllRead} className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-link tw:p-0 tw:text-sm tw:font-medium tw:no-underline">Mark All Read</button>
          )}
          <Link to={`/notifications${search}`} className="tw:text-link tw:text-sm tw:font-medium tw:no-underline">View All</Link>
        </div>
      </div>
      <div className="tw:flex tw:flex-col tw:gap-4">
        {loading ? (
          <>
            {[0, 1, 2].map(i => <Skeleton key={i} style={{ height: 48 }} />)}
          </>
        ) : alerts.length === 0 ? (
          <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-8 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
            <p className="tw:mb-0 tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>No unread alerts</p>
            <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>New announcements and deadlines will appear here.</p>
          </div>
        ) : (
          alerts.map((alert) => {
            const meta = NOTIFICATION_TYPE_META[alert.type] || DEFAULT_NOTIFICATION_TYPE_META
            const Icon = meta.icon
            return (
              <div key={alert.id} className="tw:flex tw:items-start tw:gap-4 tw:px-2 tw:py-2 tw:rounded-lg" style={{ backgroundColor: 'var(--muted)' }}>
                <div className={`tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg tw:bg-secondary tw:text-primary`} style={{ width: '2rem', height: '2rem' }}>
                  <Icon size={16} />
                </div>
                <div style={{ flex: '1 1 0%', minWidth: 0 }}>
                  <div className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>{alert.title}</div>
                  {alert.message && <div className="tw:mt-1" style={{ ...clamp2Style, fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{alert.message}</div>}
                  <div className="tw:mt-1" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{formatAlertTime(alert.created_at)}</div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </Card>
  )
}
