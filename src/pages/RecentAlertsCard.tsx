import type { ElementType } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, Bell, Calendar, CheckSquare, Info, Megaphone, ShieldAlert, UserPlus,
} from 'lucide-react'
import useNotifications, { type NotificationType } from '../hooks/useNotifications'
import { getRecentAlerts } from './dashboardAlerts'
import { Card } from '@/components/base/card/card'

const ALERT_ICONS: Record<NotificationType, ElementType> = {
  task_assigned: CheckSquare,
  task_completed: CheckSquare,
  task_due_soon: AlertTriangle,
  project_update: Bell,
  new_enrollment: UserPlus,
  new_event: Calendar,
  system_alert: ShieldAlert,
  urgent_admin: ShieldAlert,
  info: Info,
  announcement: Megaphone,
  emergency: ShieldAlert,
  holiday: Calendar,
}

const ALERT_COLORS: Record<NotificationType, string> = {
  task_assigned: 'text-accent-light bg-accent-light/8',
  task_completed: 'text-emerald bg-emerald/8',
  task_due_soon: 'text-rose bg-rose/8',
  project_update: 'text-accent bg-accent/8',
  new_enrollment: 'text-accent-dark bg-accent/6',
  new_event: 'text-amber bg-amber/8',
  system_alert: 'text-amber bg-amber/8',
  urgent_admin: 'text-rose bg-rose/10',
  info: 'text-deep-300 bg-surface-warm/50',
  announcement: 'text-accent bg-accent/8',
  emergency: 'text-rose bg-rose/10',
  holiday: 'text-emerald bg-emerald/8',
}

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

type RecentAlertsCardProps = {
  search?: string
}

export default function RecentAlertsCard({ search = '' }: RecentAlertsCardProps) {
  const { notifications, markAllRead } = useNotifications()
  const alerts = getRecentAlerts(notifications)

  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-deep-50">Recent Alerts</h3>
        {alerts.length > 0 ? (
          <button type="button" onClick={markAllRead} className="text-xs text-accent hover:text-accent-dark font-medium">Mark All Read</button>
        ) : (
          <Link to={`/notifications${search}`} className="text-xs text-accent hover:text-accent-dark font-medium">View All</Link>
        )}
      </div>
      <div className="space-y-3">
        {alerts.map((alert) => {
          const Icon = ALERT_ICONS[alert.type] || Bell
          const colorClass = ALERT_COLORS[alert.type] || 'text-deep-300 bg-surface-warm/50'
          return (
            <div key={alert.id} className="flex items-start gap-3 px-2 py-2 rounded-lg bg-accent/3 transition-colors">
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${colorClass}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-deep-100">{alert.title}</div>
                {alert.message && <div className="mt-0.5 line-clamp-2 text-[11px] text-deep-300">{alert.message}</div>}
                <div className="text-[10px] text-deep-400 mt-1">{formatAlertTime(alert.created_at)}</div>
              </div>
            </div>
          )
        })}
        {alerts.length === 0 && (
          <div className="rounded-lg border border-dashed border-deep-400/40 bg-surface px-4 py-7 text-center">
            <p className="text-sm font-medium text-deep-200">No unread alerts</p>
            <p className="mt-1 text-xs text-deep-400">New announcements and deadlines will appear here.</p>
          </div>
        )}
      </div>
    </Card>
  )
}
