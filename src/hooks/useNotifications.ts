import { useEffect, useState, useCallback, useId, useRef } from 'react'
import { supabase } from '../lib/supabase'

export type NotificationType = 'task_assigned' | 'task_completed' | 'task_due_soon' | 'assignment_follow_up' | 'project_update' | 'project_announcement' | 'new_enrollment' | 'new_event' | 'system_alert' | 'urgent_admin' | 'info' | 'announcement' | 'emergency' | 'holiday'

export type AppNotification = {
  id: string
  user_id: string | null
  type: NotificationType
  title: string
  message: string
  link: string | null
  read: boolean
  created_at: string
}

// ── Cross-instance sync ───────────────────────────────────────────
// useNotifications() is called from both Layout (badge) and the
// Notifications page (full list). When one instance mutates state,
// the others refetch to stay in sync. The source instance skips the
// refetch so its optimistic update isn't overwritten.
type ChangeListener = () => void
type NotificationReadRow = { notification_id: string }
type NotificationInsertPayload = { new: AppNotification }
const changeListeners = new Set<ChangeListener>()
let mutationSourceId: string | null = null

function subscribeToChanges(fn: ChangeListener) {
  changeListeners.add(fn)
  return () => { changeListeners.delete(fn) }
}

function notifyOthers(sourceId: string) {
  mutationSourceId = sourceId
  changeListeners.forEach(fn => fn())
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel('devsched-notification-reads')
    channel.postMessage('changed')
    channel.close()
  }
}

async function getCurrentUserId() {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    return session?.user?.id || null
  } catch {
    return null
  }
}
// ──────────────────────────────────────────────────────────────────

export default function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const userIdRef = useRef<string | null>(null)
  const instanceId = useId()

  // Get current user ID once
  useEffect(() => {
    void getCurrentUserId().then(userId => {
      userIdRef.current = userId
    })
  }, [])

  // Fetch notifications with per-user read state for broadcasts.
  // Personal notifications use the `read` column on the row itself.
  // Broadcasts (user_id=null) use the `notification_reads` junction table.
  const fetch = useCallback(async () => {
    try {
      const userId = await getCurrentUserId()
      if (!userId) return

      // 1. Fetch personal notifications (user_id = current user)
      const personalPromise = supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50)

      // 2. Fetch broadcasts (user_id IS NULL)
      const broadcastPromise = supabase
        .from('notifications')
        .select('*')
        .is('user_id', null)
        .order('created_at', { ascending: false })
        .limit(50)

      // 3. Fetch which broadcasts the current user has read
      const readsPromise = supabase
        .from('notification_reads')
        .select('notification_id')
        .eq('user_id', userId)

      const [personalResult, broadcastResult, readsResult] = await Promise.all([
        personalPromise, broadcastPromise, readsPromise,
      ])

      const personal = (personalResult.data || []) as AppNotification[]
      const broadcasts = (broadcastResult.data || []) as AppNotification[]
      const readBroadcastIds = new Set(((readsResult.data || []) as NotificationReadRow[]).map(r => r.notification_id))

      // Merge: personal notifications keep their `read` column,
      // broadcasts get read state from the junction table
      const all: AppNotification[] = [
        ...personal,
        ...broadcasts.map(b => ({ ...b, read: readBroadcastIds.has(b.id) })),
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

      setNotifications(all)
      setUnreadCount(all.filter(n => !n.read).length)
    } catch { /* silent */ }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { queueMicrotask(() => void fetch()) }, [fetch])

  useEffect(() => {
    const onFocus = () => { void fetch() }
    window.addEventListener('focus', onFocus)
    const channel = typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel('devsched-notification-reads') : null
    if (channel) channel.onmessage = onFocus
    return () => {
      window.removeEventListener('focus', onFocus)
      channel?.close()
    }
  }, [fetch])

  // Cross-instance sync: refetch when another instance mutates
  useEffect(() => {
    return subscribeToChanges(() => {
      if (mutationSourceId !== instanceId) {
        fetch()
      }
    })
  }, [fetch, instanceId])

  // Real-time subscription for new notifications (personal + broadcasts)
  useEffect(() => {
    let cancelled = false
    let subscriptionStarted = false

    const channelName = `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const channel = supabase.channel(channelName)

    const startSubscription = async () => {
      if (subscriptionStarted || cancelled) return
      const userId = await getCurrentUserId()
      if (!userId || cancelled || subscriptionStarted) return
      subscriptionStarted = true

      // Listen for personal notifications INSERT
      channel.on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload: NotificationInsertPayload) => {
          if (cancelled) return
          const newNotif = payload.new as AppNotification
          if (newNotif?.id) {
            setNotifications(prev => [newNotif, ...prev])
            if (!newNotif.read) setUnreadCount(c => c + 1)
          }
        }
      )

      // Listen for broadcast notifications INSERT (user_id IS NULL)
      channel.on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: 'user_id=is.null',
        },
        (payload: NotificationInsertPayload) => {
          if (cancelled) return
          const newNotif = payload.new as AppNotification
          if (newNotif?.id) {
            setNotifications(prev => [newNotif, ...prev])
            setUnreadCount(c => c + 1)
          }
        }
      )

      // Read changes made in another tab/device must also update this inbox.
      channel.on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'notifications',
        filter: `user_id=eq.${userId}`,
      }, () => { if (!cancelled) void fetch() })
      channel.on('postgres_changes', {
        event: '*', schema: 'public', table: 'notification_reads',
        filter: `user_id=eq.${userId}`,
      }, () => { if (!cancelled) void fetch() })

      channel.subscribe(status => {
        // Reconcile inserts missed while disconnected or before subscription.
        if (status === 'SUBSCRIBED' && !cancelled) void fetch()
      })
    }

    // Auth hydration can finish after this effect runs. Retrying from the
    // auth event prevents a transient null session from disabling realtime
    // for the rest of the page lifetime.
    void startSubscription()
    const authSubscription = typeof supabase.auth.onAuthStateChange === 'function'
      ? supabase.auth.onAuthStateChange(
        (_event, session) => { if (session?.user) void startSubscription() }
      ).data.subscription
      : null

    return () => {
      cancelled = true
      authSubscription?.unsubscribe()
      supabase.removeChannel(channel).catch(() => {})
    }
  }, [fetch])

  // Ref to avoid stale closures
  const notificationsRef = useRef(notifications)
  useEffect(() => { notificationsRef.current = notifications }, [notifications])

  // Mark one notification as read.
  // Personal (user_id = current user): UPDATE notifications SET read = true
  // Broadcast (user_id = null): INSERT INTO notification_reads
  const markRead = useCallback(async (id: string) => {
    const current = notificationsRef.current.find(n => n.id === id)
    if (!current || current.read) return

    const isBroadcast = current.user_id === null

    // Optimistic update
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    setUnreadCount(c => Math.max(0, c - 1))

    try {
      if (isBroadcast) {
        const userId = userIdRef.current
        if (!userId) throw new Error('No user')
        const { error } = await supabase
          .from('notification_reads')
          .insert({ notification_id: id, user_id: userId })
        if (error) throw error
      } else {
        const { error } = await supabase
          .from('notifications')
          .update({ read: true })
          .eq('id', id)
        if (error) throw error
      }
      notifyOthers(instanceId)
    } catch {
      // Rollback on failure
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: false } : n))
      setUnreadCount(c => c + 1)
    }
  }, [instanceId])

  // Mark all notifications as read.
  // Personal: batch UPDATE. Broadcasts: batch INSERT into notification_reads.
  const markAllRead = useCallback(async () => {
    const unread = notificationsRef.current.filter(n => !n.read)
    if (unread.length === 0) return

    const personalUnread = unread.filter(n => n.user_id !== null)
    const broadcastUnread = unread.filter(n => n.user_id === null)
    const snapshot = notificationsRef.current

    // Optimistic update
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    setUnreadCount(0)

    try {
      // Update personal notifications
      if (personalUnread.length > 0) {
        const { error } = await supabase
          .from('notifications')
          .update({ read: true })
          .in('id', personalUnread.map(n => n.id))
        if (error) throw error
      }

      // Insert broadcast read records
      if (broadcastUnread.length > 0) {
        const userId = userIdRef.current
        if (!userId) throw new Error('No user')
        const { error } = await supabase
          .from('notification_reads')
          .insert(broadcastUnread.map(n => ({ notification_id: n.id, user_id: userId })))
        if (error) throw error
      }

      notifyOthers(instanceId)
    } catch {
      // Rollback
      setNotifications(snapshot)
      setUnreadCount(snapshot.filter(n => !n.read).length)
    }
  }, [instanceId])

  // Create notification for current user
  const createNotification = useCallback(async (notif: {
    type: NotificationType
    title: string
    message?: string
    link?: string
  }) => {
    const userId = await getCurrentUserId()
    if (!userId) throw new Error('Not logged in')
    const { data, error } = await supabase.from('notifications').insert([{
      user_id: userId,
      type: notif.type,
      title: notif.title,
      message: notif.message || '',
      link: notif.link || null,
    }]).select().single()
    if (error) throw error
    return data as AppNotification
  }, [])

  return { notifications, unreadCount, loading, markRead, markAllRead, createNotification, refresh: fetch }
}
