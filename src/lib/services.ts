import { supabase } from '../lib/supabase'

type NotificationInsert = {
  user_id: string | null
  type: string
  title: string
  message: string
  created_at: string
  read: boolean
  audience: 'all' | 'students' | 'instructors' | null
}

// Announcements / Broadcast service
export const announcementsService = {
  /**
   * Send a broadcast announcement.
   *
   * For 'all' audience: inserts one notification row with user_id = null
   * (the broadcast record). For role-specific audiences, inserts individual
   * notification rows per user PLUS a broadcast record (user_id = null) for
   * history tracking.
   */
  async sendBroadcast(opts: {
    type: string
    title: string
    message: string
    audience: 'all' | 'students' | 'instructors'
  }) {
    const { type, title, message, audience } = opts
    const now = new Date().toISOString()

    // Base broadcast record (user_id = null → signifies a broadcast)
    const broadcastRecord = {
      user_id: null,
      type,
      title,
      message,
      created_at: now,
      read: false,
      audience,
    }

    if (audience === 'all') {
      // Single broadcast record — every user picks it up via RLS
      const { error } = await supabase.from('notifications').insert([broadcastRecord])
      if (error) throw error
      return
    }

    // Role-specific: fetch target users
    const role = audience === 'students' ? 'student' : 'instructor'
    const { data: users, error: fetchError } = await supabase
      .from('profiles')
      .select('id')
      .eq('role', role)

    if (fetchError) throw fetchError
    if (!users || users.length === 0) {
      throw new Error(`No ${audience} found in the system`)
    }

    // Build individual notification rows + broadcast record
    const notifications: NotificationInsert[] = users.map((u: { id: string }) => ({
      user_id: u.id,
      type,
      title,
      message,
      created_at: now,
      read: false,
      audience: null,
    }))

    // Also insert a broadcast record so the history list shows it
    notifications.push(broadcastRecord)

    const { error } = await supabase.from('notifications').insert(notifications)
    if (error) throw error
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
