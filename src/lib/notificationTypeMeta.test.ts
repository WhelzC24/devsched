import { describe, expect, it } from 'vitest'
import { NOTIFICATION_TYPE_META } from './notificationTypeMeta'

describe('notification type metadata', () => {
  it('presents project announcements as announcements', () => {
    expect(NOTIFICATION_TYPE_META.project_announcement).toMatchObject({
      label: 'Project Announcement',
      pillColor: 'info',
    })
  })
})
