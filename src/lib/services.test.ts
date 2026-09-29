import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  notificationInserts: [] as Array<Array<Record<string, unknown>>>,
}))

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'notifications') {
        return {
          insert: async (rows: Array<Record<string, unknown>>) => {
            state.notificationInserts.push(rows)
            return { error: null }
          },
        }
      }

      throw new Error(`Unexpected table: ${table}`)
    },
  },
}))

import { announcementsService } from './services'

beforeEach(() => {
  state.notificationInserts = []
})

it('stores one shared notification for a student-targeted announcement', async () => {
  await announcementsService.sendBroadcast({
    type: 'announcement',
    title: 'General notice',
    message: 'Classes resume tomorrow.',
    audience: 'students',
  })

  expect(state.notificationInserts).toHaveLength(1)
  expect(state.notificationInserts[0]).toHaveLength(1)
  expect(state.notificationInserts[0][0]).toMatchObject({
    user_id: null,
    type: 'announcement',
    title: 'General notice',
    message: 'Classes resume tomorrow.',
    read: false,
    audience: 'students',
  })
})
