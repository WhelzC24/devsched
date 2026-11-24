import '@/styles/role-pages.css'
import useNotifications from '../hooks/useNotifications'
import NotificationPermissionPrompt from '../components/NotificationPermissionPrompt'
import { Bell, ExternalLink, CheckCheck } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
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
  if (type === 'task_due_soon' || type === 'assignment_follow_up') return 'Deadlines'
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
  const { notifications, loading, loadFailed, markRead, markAllRead, refresh } = useNotifications()
  const [tab, setTab] = useState<Tab>('All')
  const categoryCard = useRef<HTMLDivElement>(null)
  const restoreCategoryFocus = useRef(false)

  useLayoutEffect(() => {
    if (tab !== 'All' || !restoreCategoryFocus.current) return
    restoreCategoryFocus.current = false
    categoryCard.current?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus()
  }, [tab])

  function showAllNotifications() {
    restoreCategoryFocus.current = true
    setTab('All')
  }

  const filtered = tab === 'All' ? notifications
    : tab === 'Read' ? notifications.filter(n => n.read)
    : notifications.filter(n => getTypeGroup(n.type) === tab)

  const unread = notifications.filter(n => !n.read)

  return (
    <PageLayout
      sidebar={
        <PageSidebar title="Notification tools">
          <div className="tw:flex tw:flex-col tw:gap-4">
            <Card>
              <p className="ds-role-eyebrow tw:mb-2">Inbox</p>
              <p className="tw:mb-4" style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}>{unread.length} unread notification{unread.length === 1 ? '' : 's'}</p>
              {unread.length > 0 && <Button size="sm" color="tertiary" iconLeading={CheckCheck} onClick={markAllRead} className="tw:w-full tw:justify-center">Mark All Read</Button>}
            </Card>
            <Card ref={categoryCard}>
              <p className="ds-role-eyebrow tw:mb-2">Category</p>
              <SegmentedControl options={TABS.map(t => ({ id: t, label: t }))} value={tab} onChange={(id) => setTab(id as Tab)} aria-label="Filter notifications" />
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div>
      <div className="tw:md:hidden tw:mb-4"><NotificationPermissionPrompt inline /></div>
      {loadFailed && (
        <Card className="tw:mb-4">
          <p role="status">Notifications couldn’t refresh. {notifications.length > 0 && 'Showing the last loaded notifications.'}</p>
          <Button size="sm" color="secondary" onClick={() => void refresh()}>Retry</Button>
        </Card>
      )}
      {/* Notification list */}
      <TabTransition tabKey={tab}>
      {loading ? (
        <ListSkeleton items={5} />
      ) : filtered.length === 0 && loadFailed ? null : filtered.length === 0 ? (
        <Card className="border-2 tw:border-dashed tw:text-center tw:py-8" style={{ borderColor: 'var(--border)' }}>
          <Bell size={40} className="tw:mx-auto tw:mb-4" style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} />
          <p className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>No notifications{tab !== 'All' ? ` in ${tab}` : ''}</p>
          <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>{tab === 'All' ? 'New notifications will appear here.' : 'Try another category or view all notifications.'}</p>
          {tab !== 'All' && <Button size="sm" color="secondary" className="tw:mt-3 tw:min-h-11" onClick={showAllNotifications}>Show all notifications</Button>}
        </Card>
      ) : (
        <div className="tw:flex tw:flex-col tw:gap-2 stagger-in">
          {filtered.map((n) => {
            const meta = NOTIFICATION_TYPE_META[n.type] || DEFAULT_NOTIFICATION_TYPE_META
            const Icon = meta.icon
            return (
              <Card
                key={n.id}
                noPadding
                interactive={!n.read}
                onClick={!n.read ? () => markRead(n.id) : undefined}
                className="tw:p-3 tw:sm:p-6"
                style={!n.read ? { boxShadow: 'inset 0 0 0 1px var(--primary)' } : undefined}
              >
                <div className="tw:flex tw:items-start tw:gap-3 tw:sm:gap-4">
                  <div className={cx('tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg', meta.iconBg)} style={{ width: '2.25rem', height: '2.25rem' }}>
                    <Icon className={meta.iconColor} size={18} />
                  </div>
                  <div style={{ flex: '1 1 0%', minWidth: 0 }}>
                    <div className="tw:flex tw:flex-wrap tw:items-start tw:justify-between tw:gap-x-2 tw:gap-y-1">
                      <h4 className="tw:min-w-0 tw:flex-1 tw:basis-32 tw:text-sm tw:font-semibold tw:mb-0 tw:text-foreground tw:[overflow-wrap:anywhere]">
                        {n.title}
                      </h4>
                      <span className="tw:shrink-0" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{formatTime(n.created_at)}</span>
                    </div>
                    {n.message && (
                      <p
                        className="tw:mt-1 tw:mb-0 tw:[overflow-wrap:anywhere]"
                        style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                      >
                        {n.message}
                      </p>
                    )}
                    <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:mt-2">
                      <Pill size="sm" color={meta.pillColor} uppercase>{meta.label}</Pill>
                      {!n.read && (
                        <Pill size="sm" color="coral" dot>Unread</Pill>
                      )}
                      {n.link && (
                        <Link
                          to={n.link}
                          onKeyDown={event => event.stopPropagation()}
                          className="tw:ml-auto tw:text-link tw:no-underline tw:flex tw:items-center tw:gap-1 tw:font-medium"
                          style={{ fontSize: '.75rem' }}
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
