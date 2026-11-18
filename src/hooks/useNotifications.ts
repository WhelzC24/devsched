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
const changeListeners = new Set<ChangeListener>()
let mutationSourceId: string | null = null
const deliveredIdsByUser = new Map<string, Set<string>>()

function deliveredIdsFor(userId: string) {
  let ids = deliveredIdsByUser.get(userId)
  if (!ids) {
    ids = new Set<string>()
    deliveredIdsByUser.set(userId, ids)
  }
  return ids
}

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
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) throw error
  return session?.user?.id || null
}
// ──────────────────────────────────────────────────────────────────

export default function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const unreadCount = notifications.filter(notification => !notification.read).length
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const userIdRef = useRef<string | null>(null)
  const fetchVersionRef = useRef(0)
  const instanceId = useId()

  // Fetch notifications with per-user read state for broadcasts.
  // Personal notifications use the `read` column on the row itself.
  // Broadcasts (user_id=null) use the `notification_reads` junction table.
  const fetch = useCallback(async () => {
    const version = ++fetchVersionRef.current
    try {
      const userId = await getCurrentUserId()
      if (version !== fetchVersionRef.current) return false
      userIdRef.current = userId
      if (!userId) {
        if (version === fetchVersionRef.current) setLoadFailed(false)
        return true
      }
      // Badge and inbox instances share unread deliveries across navigation.
      const deliveredIds = deliveredIdsFor(userId)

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

      const [personalResult, broadcastResult] = await Promise.all([
        personalPromise, broadcastPromise,
      ])
      // A superseded read cannot confirm that the inbox was reconciled.
      if (version !== fetchVersionRef.current) return false
      const error = personalResult.error ?? broadcastResult.error
      if (error) throw error

      const personal = (personalResult.data || []) as AppNotification[]
      const broadcasts = (broadcastResult.data || []) as AppNotification[]

      // Delivered rows can fall outside the bounded history during a burst.
      // Re-read those IDs under current RLS instead of trusting cached payloads.
      const historyIds = new Set([...personal, ...broadcasts].map(row => row.id))
      const missingIds = [...deliveredIds].filter(id => !historyIds.has(id))
      const delivered: AppNotification[] = []
      for (let offset = 0; offset < missingIds.length; offset += 200) {
        const { data, error } = await supabase.from('notifications').select('*').in('id', missingIds.slice(offset, offset + 200))
        if (error) throw error
        if (version !== fetchVersionRef.current) return false
        delivered.push(...((data || []) as AppNotification[]).filter(row => row.user_id === userId || row.user_id === null))
      }
      const confirmed = new Map([...personal, ...broadcasts, ...delivered].map(row => [row.id, row]))
      const broadcastIds = [...confirmed.values()].filter(row => row.user_id === null).map(row => row.id)
      const readBroadcastIds = new Set<string>()
      for (let offset = 0; offset < broadcastIds.length; offset += 200) {
        const { data, error } = await supabase.from('notification_reads').select('notification_id')
          .eq('user_id', userId).in('notification_id', broadcastIds.slice(offset, offset + 200))
        if (error) throw error
        if (version !== fetchVersionRef.current) return false
        for (const row of (data || []) as NotificationReadRow[]) readBroadcastIds.add(row.notification_id)
      }
      for (const id of missingIds) {
        if (!confirmed.has(id)) deliveredIds.delete(id)
      }
      const all: AppNotification[] = [...confirmed.values()]
        .map(row => row.user_id === null ? { ...row, read: readBroadcastIds.has(row.id) } : row)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

      for (const row of all) {
        if (row.read) deliveredIds.delete(row.id)
        else deliveredIds.add(row.id)
      }
      setNotifications(all)
      setLoadFailed(false)
      return true
    } catch {
      if (version === fetchVersionRef.current) setLoadFailed(true)
      return false
    }
    finally { if (version === fetchVersionRef.current) setLoading(false) }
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
    let refreshTimer: number | null = null
    let refreshing = false
    let refreshPending = false
    let retryCount = 0
    const queueRefresh = (delay: number) => {
      if (cancelled || refreshing || refreshTimer !== null) return
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null
        refreshPending = false
        refreshing = true
        void fetch().then(success => {
          refreshing = false
          if (cancelled) return
          if (refreshPending) {
            retryCount = 0
            queueRefresh(250)
          } else if (!success && retryCount < 3) {
            queueRefresh(1000 * 2 ** retryCount)
            retryCount++
          } else retryCount = 0
        })
      }, delay)
    }
    const scheduleRefresh = () => {
      if (cancelled) return
      if (retryCount > 0 && refreshTimer !== null) {
        window.clearTimeout(refreshTimer)
        refreshTimer = null
      }
      retryCount = 0
      refreshPending = true
      queueRefresh(250)
    }

    const channelName = `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const channel = supabase.channel(channelName)

    const startSubscription = async () => {
      if (subscriptionStarted || cancelled) return
      const userId = await getCurrentUserId().catch(() => null)
      if (!userId || cancelled || subscriptionStarted) return
      subscriptionStarted = true

      // Realtime does not support an IS NULL filter. RLS scopes this single
      // insert feed; authoritative reads merge personal and broadcast read state.
      channel.on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'notifications',
      }, payload => {
        if (cancelled) return
        if (typeof payload.new.id === 'string') deliveredIdsFor(userId).add(payload.new.id)
        scheduleRefresh()
      })

      // Read changes made in another tab/device must also update this inbox.
      channel.on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'notifications',
        filter: `user_id=eq.${userId}`,
      }, scheduleRefresh)
      channel.on('postgres_changes', {
        event: '*', schema: 'public', table: 'notification_reads',
        filter: `user_id=eq.${userId}`,
      }, scheduleRefresh)

      channel.on('system', {}, payload => {
        if (payload.extension === 'postgres_changes' && payload.status === 'ok') scheduleRefresh()
      })

      channel.subscribe(status => {
        // Reconcile inserts missed while disconnected or before subscription.
        if (status === 'SUBSCRIBED') scheduleRefresh()
      })
    }

    // Auth hydration can finish after this effect runs. Retrying from the
    // auth event prevents a transient null session from disabling realtime
    // for the rest of the page lifetime.
    void startSubscription()
    const authSubscription = typeof supabase.auth.onAuthStateChange === 'function'
      ? supabase.auth.onAuthStateChange(
        (event, session) => {
          if (event === 'SIGNED_OUT') deliveredIdsByUser.clear()
          if (session?.user) void startSubscription()
        }
      ).data.subscription
      : null

    return () => {
      cancelled = true
      if (refreshTimer !== null) window.clearTimeout(refreshTimer)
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
    fetchVersionRef.current++

    // Optimistic update
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))

    try {
      if (isBroadcast) {
        const userId = userIdRef.current
        if (!userId) throw new Error('No user')
        const { error } = await supabase
          .from('notification_reads')
          .upsert({ notification_id: id, user_id: userId }, { onConflict: 'notification_id,user_id', ignoreDuplicates: true })
        if (error) throw error
      } else {
        const { error } = await supabase
          .from('notifications')
          .update({ read: true })
          .eq('id', id)
        if (error) throw error
      }
      fetchVersionRef.current++
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
      if (userIdRef.current) deliveredIdsFor(userIdRef.current).delete(id)
      notifyOthers(instanceId)
      await fetch()
    } catch {
      // Rollback on failure
      fetchVersionRef.current++
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: false } : n))
      notifyOthers(instanceId)
      await fetch()
    }
  }, [fetch, instanceId])

  // Mark all notifications as read.
  // Personal: batch UPDATE. Broadcasts: batch INSERT into notification_reads.
  const markAllRead = useCallback(async () => {
    const unread = notificationsRef.current.filter(n => !n.read)
    if (unread.length === 0) return

    const personalUnread = unread.filter(n => n.user_id !== null)
    const broadcastUnread = unread.filter(n => n.user_id === null)
    const snapshot = new Map(unread.map(row => [row.id, row]))
    const committedIds = new Set<string>()
    fetchVersionRef.current++

    // Optimistic update
    setNotifications(prev => prev.map(n => snapshot.has(n.id) ? { ...n, read: true } : n))

    try {
      // Update personal notifications
      for (let offset = 0; offset < personalUnread.length; offset += 100) {
        const batch = personalUnread.slice(offset, offset + 100)
        const { error } = await supabase
          .from('notifications')
          .update({ read: true })
          .in('id', batch.map(n => n.id))
        if (error) throw error
        batch.forEach(row => committedIds.add(row.id))
      }

      // Insert broadcast read records
      if (broadcastUnread.length > 0) {
        const userId = userIdRef.current
        if (!userId) throw new Error('No user')
        for (let offset = 0; offset < broadcastUnread.length; offset += 100) {
          const batch = broadcastUnread.slice(offset, offset + 100)
          const { error } = await supabase.from('notification_reads').upsert(
            batch.map(n => ({ notification_id: n.id, user_id: userId })),
            { onConflict: 'notification_id,user_id', ignoreDuplicates: true }
          )
          if (error) throw error
          batch.forEach(row => committedIds.add(row.id))
        }
      }

      fetchVersionRef.current++
      setNotifications(prev => prev.map(row => committedIds.has(row.id) ? { ...row, read: true } : row))
      const deliveredIds = userIdRef.current ? deliveredIdsFor(userIdRef.current) : null
      committedIds.forEach(id => deliveredIds?.delete(id))
      notifyOthers(instanceId)
      await fetch()
    } catch {
      // Preserve acknowledged batches and notifications received during the action.
      fetchVersionRef.current++
      setNotifications(prev => prev.map(row => committedIds.has(row.id) ? { ...row, read: true }
        : snapshot.has(row.id) ? { ...row, read: snapshot.get(row.id)!.read } : row))
      notifyOthers(instanceId)
      await fetch()
    }
  }, [fetch, instanceId])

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

  const refresh = useCallback(async () => { await fetch() }, [fetch])
  return { notifications, unreadCount, loading, loadFailed, markRead, markAllRead, createNotification, refresh }
}
