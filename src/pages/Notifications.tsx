import useNotifications from '../hooks/useNotifications'
import { Bell, Calendar, CheckSquare, AlertTriangle, UserPlus, Info, ShieldAlert, ExternalLink, CheckCheck, Megaphone } from 'lucide-react'
import { useState } from 'react'
import { ListSkeleton } from '../components/Skeleton'
import TabTransition from '../components/TabTransition'

const TYPE_ICONS: Record<string, React.ElementType> = {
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

const TYPE_COLORS: Record<string, string> = {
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

const TABS = ['All', 'Deadlines', 'Collaborative', 'System', 'Institutional', 'Read'] as const
type Tab = typeof TABS[number]

function getTypeGroup(type: string): Tab {
  if (type === 'task_due_soon') return 'Deadlines'
  if (['task_assigned', 'task_completed', 'project_update'].includes(type)) return 'Collaborative'
  if (['system_alert', 'urgent_admin', 'info', 'emergency'].includes(type)) return 'System'
  if (['new_event', 'announcement', 'holiday'].includes(type)) return 'Institutional'
  return 'All'
}

function formatTime(ts: string) {
  const d = new Date(ts)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffHrs = diffMs / (1000 * 60 * 60)

  if (diffHrs < 1) return `${Math.round(diffMs / (1000 * 60))}m ago`
  if (diffHrs < 24) return `${Math.round(diffHrs)}h ago`
  if (diffHrs < 48) return 'Yesterday'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default function Notifications() {
  const { notifications, loading, markRead, markAllRead } = useNotifications()
  const [tab, setTab] = useState<Tab>('All')

  const filtered = tab === 'All' ? notifications
    : tab === 'Read' ? notifications.filter(n => n.read)
    : notifications.filter(n => getTypeGroup(n.type) === tab)

  const unread = notifications.filter(n => !n.read)

  return (
    <div className="space-y-5">
      {/* Header with actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-deep-50">
            Notifications <span className="text-deep-400 font-normal text-sm">({unread.length} unread)</span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {unread.length > 0 && (
            <button onClick={markAllRead} className="btn btn-ghost text-xs py-2 px-3" aria-label="Mark all notifications as read">
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-lg bg-surface-warm/50 border border-border-cream flex-wrap">
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 text-[11px] font-medium rounded-md transition-all ${
              tab === t
                ? 'bg-surface shadow-sm text-deep-100'
                : 'text-deep-400 hover:text-deep-200'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Notification list */}
      <TabTransition tabKey={tab}>
      {loading ? (
        <ListSkeleton items={5} />
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-deep-400">
          <Bell className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No notifications{tab !== 'All' ? ` in ${tab}` : ''}</p>
          <p className="text-xs text-deep-300 mt-1">New ones will appear here in real-time</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((n) => {
            const Icon = TYPE_ICONS[n.type] || Bell
            const colorClass = TYPE_COLORS[n.type] || 'text-deep-300 bg-surface-warm/50'
            return (
              <div
                key={n.id}
                onClick={() => !n.read && markRead(n.id)}
                className={`glass-card p-4 transition-all cursor-pointer hover:border-accent/20 ${
                  !n.read ? 'ring-1 ring-accent/15' : 'opacity-60'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${colorClass}`}>
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className={`text-sm font-semibold ${!n.read ? 'text-deep-50' : 'text-deep-300'}`}>
                        {n.title}
                      </h4>
                      <span className="text-[10px] text-deep-400 shrink-0">{formatTime(n.created_at)}</span>
                    </div>
                    {n.message && (
                      <p className="text-xs text-deep-300 mt-0.5 line-clamp-2">{n.message}</p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="tag-pill text-[8px] uppercase bg-surface-warm/50 text-deep-400">
                        {n.type.replace(/_/g, ' ')}
                      </span>
                      {!n.read && (
                        <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                      )}
                      {n.link && (
                        <a href={n.link} className="ml-auto text-[10px] text-accent hover:text-accent-dark flex items-center gap-0.5">
                          <ExternalLink className="h-3 w-3" />
                          Open
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
      </TabTransition>
    </div>
  )
}
