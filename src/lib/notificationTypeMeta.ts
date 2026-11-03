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
  task_assigned: { label: 'Task Assigned', icon: CheckSquare, iconBg: 'tw:bg-secondary', iconColor: 'tw:text-primary', pillColor: 'coral' },
  task_completed: { label: 'Task Completed', icon: CheckSquare, iconBg: 'tw:bg-success', iconColor: 'tw:text-success-foreground', pillColor: 'success' },
  task_due_soon: { label: 'Task Due Soon', icon: AlertTriangle, iconBg: 'tw:bg-destructive/10', iconColor: 'tw:text-destructive', pillColor: 'error' },
  assignment_follow_up: { label: 'Assignment Follow-up', icon: CheckSquare, iconBg: 'tw:bg-warning', iconColor: 'tw:text-warning-foreground', pillColor: 'warning' },
  project_update: { label: 'Project Update', icon: Bell, iconBg: 'tw:bg-secondary', iconColor: 'tw:text-primary', pillColor: 'coral' },
  project_announcement: { label: 'Project Announcement', icon: Megaphone, iconBg: 'tw:bg-info', iconColor: 'tw:text-info-foreground', pillColor: 'info' },
  new_enrollment: { label: 'New Enrollment', icon: UserPlus, iconBg: 'tw:bg-info', iconColor: 'tw:text-info-foreground', pillColor: 'purple' },
  new_event: { label: 'New Event', icon: Calendar, iconBg: 'tw:bg-warning', iconColor: 'tw:text-warning-foreground', pillColor: 'gold' },
  system_alert: { label: 'System Alert', icon: ShieldAlert, iconBg: 'tw:bg-warning', iconColor: 'tw:text-warning-foreground', pillColor: 'warning' },
  urgent_admin: { label: 'Urgent Admin', icon: ShieldAlert, iconBg: 'tw:bg-destructive/10', iconColor: 'tw:text-destructive', pillColor: 'error' },
  info: { label: 'Info', icon: Info, iconBg: 'tw:bg-muted', iconColor: 'tw:text-muted-foreground', pillColor: 'neutral' },
  announcement: { label: 'Announcement', icon: Megaphone, iconBg: 'tw:bg-info', iconColor: 'tw:text-info-foreground', pillColor: 'info' },
  emergency: { label: 'Emergency', icon: ShieldAlert, iconBg: 'tw:bg-destructive/10', iconColor: 'tw:text-destructive', pillColor: 'error' },
  holiday: { label: 'Holiday', icon: Calendar, iconBg: 'tw:bg-success', iconColor: 'tw:text-success-foreground', pillColor: 'success' },
}

/** Fallback for any type not (yet) present in the map above. */
export const DEFAULT_NOTIFICATION_TYPE_META: NotificationTypeMeta = {
  label: 'Notification',
  icon: Bell,
  iconBg: 'tw:bg-muted',
  iconColor: 'tw:text-muted-foreground',
  pillColor: 'neutral',
}
