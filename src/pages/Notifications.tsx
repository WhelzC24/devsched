import useNotifications from '../hooks/useNotifications'
import NotificationPermissionPrompt from '../components/NotificationPermissionPrompt'
import { Bell, ExternalLink, CheckCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ListSkeleton } from '../components/Skeleton'
import TabTransition from '../components/TabTransition'
import { NOTIFICATION_TYPE_META, DEFAULT_NOTIFICATION_TYPE_META } from '../lib/notificationTypeMeta'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { SegmentedControl } from '@/components/application/tabs/segmented-control'
import { cx } from '@/utils/cx'
import { PageLayout } from '../components/PageLayout'
import { PageSidebar } from '../components/PageSidebar'

const TABS = ['All', 'Deadlines', 'Collaborative', 'System', 'Institutional', 'Read'] as const
type Tab = typeof TABS[number]

function getTypeGroup(type: string): Tab {
  if (type === 'task_due_soon') return 'Deadlines'
  if (['task_assigned', 'task_completed', 'project_update', 'project_announcement'].includes(type)) return 'Collaborative'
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
    <PageLayout
      sidebar={
        <PageSidebar title="Notification tools">
          <div className="d-flex flex-column gap-3">
            <Card>
              <p className="label-eyebrow mb-2">Inbox</p>
              <p className="mb-3" style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>{unread.length} unread notification{unread.length === 1 ? '' : 's'}</p>
              {unread.length > 0 && <Button size="sm" color="tertiary" iconLeading={CheckCheck} onClick={markAllRead} className="w-100 justify-content-center">Mark All Read</Button>}
            </Card>
            <Card>
              <p className="label-eyebrow mb-2">Category</p>
              <SegmentedControl options={TABS.map(t => ({ id: t, label: t }))} value={tab} onChange={(id) => setTab(id as Tab)} aria-label="Filter notifications" />
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div>
      <div className="d-md-none mb-3"><NotificationPermissionPrompt inline /></div>
      {/* Notification list */}
      <TabTransition tabKey={tab}>
      {loading ? (
        <ListSkeleton items={5} />
      ) : filtered.length === 0 ? (
        <Card className="border-2 border-dashed text-center py-5" style={{ borderColor: 'var(--color-border-warm)' }}>
          <Bell size={40} className="mx-auto mb-3" style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} />
          <p className="small fw-semibold mb-0" style={{ color: 'var(--color-deep-100)' }}>No notifications{tab !== 'All' ? ` in ${tab}` : ''}</p>
          <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-300)' }}>New ones will appear here in real-time.</p>
        </Card>
      ) : (
        <div className="d-flex flex-column gap-2 stagger-in">
          {filtered.map((n) => {
            const meta = NOTIFICATION_TYPE_META[n.type] || DEFAULT_NOTIFICATION_TYPE_META
            const Icon = meta.icon
            return (
              <Card
                key={n.id}
                noPadding
                interactive={!n.read}
                onClick={!n.read ? () => markRead(n.id) : undefined}
                className="p-4"
                style={!n.read ? { boxShadow: 'inset 0 0 0 1px rgba(var(--bs-primary-rgb), 0.2)' } : undefined}
              >
                <div className="d-flex align-items-start gap-3">
                  <div className={cx('d-flex flex-shrink-0 align-items-center justify-content-center rounded-3', meta.iconBg)} style={{ width: '2.25rem', height: '2.25rem' }}>
                    <Icon className={meta.iconColor} size={18} />
                  </div>
                  <div style={{ flex: '1 1 0%', minWidth: 0 }}>
                    <div className="d-flex align-items-start justify-content-between gap-2">
                      <h4 className="small fw-semibold mb-0" style={{ color: !n.read ? 'var(--color-deep-50)' : 'var(--color-deep-200)' }}>
                        {n.title}
                      </h4>
                      <span className="flex-shrink-0" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{formatTime(n.created_at)}</span>
                    </div>
                    {n.message && (
                      <p
                        className="mt-1 mb-0"
                        style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                      >
                        {n.message}
                      </p>
                    )}
                    <div className="d-flex align-items-center gap-2 mt-2">
                      <Pill size="sm" color={meta.pillColor} uppercase>{meta.label}</Pill>
                      {!n.read && (
                        <Pill size="sm" color="coral" dot>Unread</Pill>
                      )}
                      {n.link && (
                        <Link
                          to={n.link}
                          className="ms-auto link-primary text-decoration-none d-flex align-items-center gap-1 fw-medium"
                          style={{ fontSize: 'var(--text-2xs)' }}
                        >
                          <ExternalLink size={12} />
                          Open
                        </Link>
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
    </PageLayout>
  )
}
