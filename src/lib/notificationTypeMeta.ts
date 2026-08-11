import type { ElementType } from 'react'
import { AlertTriangle, Bell, Calendar, CheckSquare, Info, Megaphone, ShieldAlert, UserPlus } from 'lucide-react'
import type { NotificationType } from '@/hooks/useNotifications'
import type { PillColor } from '@/components/base/badges/pill'

export type NotificationTypeMeta = {
  /** Human-readable label (used for pills and preference toggles). */
  label: string
  icon: ElementType
  /** Icon chip background class. */
  iconBg: string
  /** Icon chip foreground class. */
  iconColor: string
  pillColor: PillColor
}

/**
 * Single source of truth for how each `NotificationType` renders: label, icon, and colors.
 * Shared by `Notifications.tsx` (full list) and `RecentAlertsCard.tsx` (dashboard summary)
 * so their visuals can never drift apart again.
 */
export const NOTIFICATION_TYPE_META: Record<NotificationType, NotificationTypeMeta> = {
  task_assigned: { label: 'Task Assigned', icon: CheckSquare, iconBg: 'bg-accent/10', iconColor: 'text-accent-dark', pillColor: 'coral' },
  task_completed: { label: 'Task Completed', icon: CheckSquare, iconBg: 'bg-emerald/10', iconColor: 'text-emerald-dark', pillColor: 'success' },
  task_due_soon: { label: 'Task Due Soon', icon: AlertTriangle, iconBg: 'bg-rose/10', iconColor: 'text-rose-dark', pillColor: 'error' },
  project_update: { label: 'Project Update', icon: Bell, iconBg: 'bg-accent/10', iconColor: 'text-accent-dark', pillColor: 'coral' },
  new_enrollment: { label: 'New Enrollment', icon: UserPlus, iconBg: 'bg-purple/15', iconColor: 'text-purple-dark', pillColor: 'purple' },
  new_event: { label: 'New Event', icon: Calendar, iconBg: 'bg-gold/15', iconColor: 'text-gold-dark', pillColor: 'gold' },
  system_alert: { label: 'System Alert', icon: ShieldAlert, iconBg: 'bg-amber/10', iconColor: 'text-amber-dark', pillColor: 'warning' },
  urgent_admin: { label: 'Urgent Admin', icon: ShieldAlert, iconBg: 'bg-rose/10', iconColor: 'text-rose-dark', pillColor: 'error' },
  info: { label: 'Info', icon: Info, iconBg: 'bg-surface-warm', iconColor: 'text-deep-300', pillColor: 'neutral' },
  announcement: { label: 'Announcement', icon: Megaphone, iconBg: 'bg-cyan/10', iconColor: 'text-cyan', pillColor: 'info' },
  emergency: { label: 'Emergency', icon: ShieldAlert, iconBg: 'bg-rose/10', iconColor: 'text-rose-dark', pillColor: 'error' },
  holiday: { label: 'Holiday', icon: Calendar, iconBg: 'bg-emerald/10', iconColor: 'text-emerald-dark', pillColor: 'success' },
}

/** Fallback for any type not (yet) present in the map above. */
export const DEFAULT_NOTIFICATION_TYPE_META: NotificationTypeMeta = {
  label: 'Notification',
  icon: Bell,
  iconBg: 'bg-surface-warm',
  iconColor: 'text-deep-300',
  pillColor: 'neutral',
}
