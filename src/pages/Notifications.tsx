import useNotifications from '../hooks/useNotifications'
import { Bell, ExternalLink, CheckCheck } from 'lucide-react'
import { useState } from 'react'
import { ListSkeleton } from '../components/Skeleton'
import TabTransition from '../components/TabTransition'
import { NOTIFICATION_TYPE_META, DEFAULT_NOTIFICATION_TYPE_META } from '../lib/notificationTypeMeta'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { SegmentedControl } from '@/components/application/tabs/segmented-control'
import { cx } from '@/utils/cx'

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
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-bold text-deep-50">Notifications</h2>
          {unread.length > 0 && (
            <Pill color="coral" size="sm">{unread.length} unread</Pill>
          )}
        </div>
        {unread.length > 0 && (
          <Button size="sm" color="tertiary" iconLeading={CheckCheck} onPress={markAllRead} aria-label="Mark all notifications as read">
            Mark All Read
          </Button>
        )}
      </div>

      {/* Filter tabs */}
      <SegmentedControl
        variant="pill"
        options={TABS.map(t => ({ id: t, label: t }))}
        selectedKeys={[tab]}
        onSelectionChange={(keys) => {
          const next = [...keys][0]
          if (typeof next === 'string') setTab(next as Tab)
        }}
      />

      {/* Notification list */}
      <TabTransition tabKey={tab}>
      {loading ? (
        <ListSkeleton items={5} />
      ) : filtered.length === 0 ? (
        <Card className="border-2 border-dashed border-border-warm text-center py-12">
          <Bell className="h-10 w-10 mx-auto mb-3 text-deep-400/50" />
          <p className="text-sm font-semibold text-deep-100">No notifications{tab !== 'All' ? ` in ${tab}` : ''}</p>
          <p className="text-xs text-deep-300 mt-1">New ones will appear here in real-time.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((n) => {
            const meta = NOTIFICATION_TYPE_META[n.type] || DEFAULT_NOTIFICATION_TYPE_META
            const Icon = meta.icon
            return (
              <Card
                key={n.id}
                noPadding
                interactive={!n.read}
                onClick={!n.read ? () => markRead(n.id) : undefined}
                className={cx('p-4', !n.read ? 'ring-1 ring-accent/20' : 'opacity-60')}
              >
                <div className="flex items-start gap-3">
                  <div className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', meta.iconBg)}>
                    <Icon className={cx('h-[18px] w-[18px]', meta.iconColor)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className={cx('text-sm font-semibold', !n.read ? 'text-deep-50' : 'text-deep-300')}>
                        {n.title}
                      </h4>
                      <span className="text-[10px] text-deep-400 shrink-0">{formatTime(n.created_at)}</span>
                    </div>
                    {n.message && (
                      <p className="text-xs text-deep-300 mt-0.5 line-clamp-2">{n.message}</p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <Pill size="sm" color={meta.pillColor} uppercase>{meta.label}</Pill>
                      {!n.read && (
                        <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
                      )}
                      {n.link && (
                        <a
                          href={n.link}
                          className="ml-auto text-[10px] font-medium text-accent-dark hover:text-accent flex items-center gap-0.5"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      </TabTransition>
    </div>
  )
}
