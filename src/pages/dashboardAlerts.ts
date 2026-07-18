import type { AppNotification } from '../hooks/useNotifications'

export function getRecentAlerts(notifications: AppNotification[], limit = 4) {
  return notifications.filter(n => !n.read).slice(0, limit)
}
