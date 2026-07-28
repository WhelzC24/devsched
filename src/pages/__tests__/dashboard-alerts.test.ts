import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { getRecentAlerts } from '../dashboardAlerts'
import type { AppNotification } from '../../hooks/useNotifications'

function notification(overrides: Partial<AppNotification>): AppNotification {
  return {
    id: 'notification-id',
    user_id: 'user-id',
    type: 'info',
    title: 'Notification title',
    message: 'Notification message',
    link: null,
    read: false,
    created_at: '2026-07-18T08:00:00.000Z',
    ...overrides,
  }
}

describe('dashboard recent alerts', () => {
  it('keeps passive notification auth checks from logging transient fetch failures', () => {
    const source = readFileSync('src/hooks/useNotifications.ts', 'utf8')

    expect(source).toContain('async function getCurrentUserId()')
    expect(source).toContain('supabase.auth.getSession()')
    expect(source).not.toContain('const { data: { user } } = await supabase.auth.getUser()')
  })

  it('shows only unread notifications and limits after filtering', () => {
    const alerts = getRecentAlerts([
      notification({ id: 'read-newest', title: 'Read newest', read: true, created_at: '2026-07-18T10:00:00.000Z' }),
      notification({ id: 'unread-1', title: 'Unread 1', created_at: '2026-07-18T09:00:00.000Z' }),
      notification({ id: 'unread-2', title: 'Unread 2', created_at: '2026-07-18T08:00:00.000Z' }),
      notification({ id: 'unread-3', title: 'Unread 3', created_at: '2026-07-18T07:00:00.000Z' }),
      notification({ id: 'unread-4', title: 'Unread 4', created_at: '2026-07-18T06:00:00.000Z' }),
      notification({ id: 'unread-5', title: 'Unread 5', created_at: '2026-07-18T05:00:00.000Z' }),
    ])

    expect(alerts.map(alert => alert.id)).toEqual(['unread-1', 'unread-2', 'unread-3', 'unread-4'])
  })

  it('preserves notification metadata needed by the dashboard card', () => {
    const [alert] = getRecentAlerts([
      notification({
        id: 'urgent-alert',
        type: 'urgent_admin',
        title: 'Emergency alert',
        message: 'Classes are suspended today.',
        link: '/notifications',
      }),
    ])

    expect(alert).toMatchObject({
      id: 'urgent-alert',
      type: 'urgent_admin',
      title: 'Emergency alert',
      message: 'Classes are suspended today.',
      link: '/notifications',
      read: false,
    })
  })

  it('accepts institutional broadcast alert types used by admin announcements', () => {
    const [alert] = getRecentAlerts([
      notification({ type: 'holiday', title: 'Holiday announcement' }),
    ])

    expect(alert.type).toBe('holiday')
  })
})
