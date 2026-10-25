import { insertCreatedRecord } from './createRecord'
import { supabase } from '../lib/supabase'

// Announcements / Broadcast service
export const announcementsService = {
  /**
   * Send a broadcast announcement.
   *
   * Stores one shared notification row with user_id = null. Row-level
   * security exposes it only to the selected audience, and notification_reads
   * keeps each recipient's read state independent.
   */
  async sendBroadcast(opts: {
    id?: string
    type: string
    title: string
    message: string
    audience: 'all' | 'students' | 'instructors'
  }) {
    const { type, title, message, audience } = opts
    const broadcastRecord = {
      id: opts.id ?? crypto.randomUUID(),
      user_id: null,
      type,
      title,
      message,
      created_at: new Date().toISOString(),
      read: false,
      audience,
      link: null,
    }

    await insertCreatedRecord('notifications', [broadcastRecord])
    return broadcastRecord
  },

  /**
   * Fetch broadcast history — notifications where user_id IS NULL.
   * Returns newest first.
   */
  async getBroadcastHistory() {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .is('user_id', null)
      .order('created_at', { ascending: false })

    if (error) throw error
    return (data || []) as Array<{
      id: string
      user_id: string | null
      type: string
      title: string
      message: string
      link: string | null
      read: boolean
      created_at: string
      audience: string | null
    }>
  },
}
