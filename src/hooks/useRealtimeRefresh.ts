import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

type RealtimeEvent = '*' | 'INSERT' | 'UPDATE' | 'DELETE'

export type RealtimeRefreshSubscription = {
  table: string
  filter?: string
  event?: RealtimeEvent
  schema?: string
}

type UseRealtimeRefreshOptions = {
  channelName?: string | null
  subscriptions: RealtimeRefreshSubscription[]
  onRefresh: () => void | Promise<void>
  enabled?: boolean
  debounceMs?: number
}

export function useRealtimeRefresh({
  channelName,
  subscriptions,
  onRefresh,
  enabled = true,
  debounceMs = 250,
}: UseRealtimeRefreshOptions) {
  const onRefreshRef = useRef(onRefresh)

  useEffect(() => {
    onRefreshRef.current = onRefresh
  }, [onRefresh])

  useEffect(() => {
    if (!enabled || !channelName || subscriptions.length === 0) return

    let active = true
    let refreshTimer: number | null = null
    const scheduleRefresh = () => {
      if (!active) return
      if (refreshTimer) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        void onRefreshRef.current()
      }, debounceMs)
    }

    // Suffix the topic per effect run so StrictMode's synchronous mount→cleanup→remount
    // (or a fast unmount/remount from route changes) never reuses a channel object that
    // is still mid-teardown — `supabase.channel()` dedups by exact topic string, and
    // `removeChannel()` unsubscribes asynchronously, so a same-named channel can still be
    // "joining" when the next effect run tries to attach `.on()` listeners to it, which throws.
    const topic = `${channelName}:${Math.random().toString(36).slice(2)}`
    const channel = subscriptions.reduce((currentChannel, subscription) => {
      return currentChannel.on(
        'postgres_changes',
        {
          event: subscription.event ?? '*',
          schema: subscription.schema ?? 'public',
          table: subscription.table,
          ...(subscription.filter ? { filter: subscription.filter } : {}),
        },
        scheduleRefresh
      )
    }, supabase.channel(topic))

    // A websocket join can precede PostgreSQL replication readiness. Re-read
    // persisted changes from that gap, including after a reconnect.
    channel.on('system', {}, (payload) => {
      if (payload.extension === 'postgres_changes' && payload.status === 'ok') scheduleRefresh()
    })

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') scheduleRefresh()
    })

    return () => {
      active = false
      if (refreshTimer) window.clearTimeout(refreshTimer)
      supabase.removeChannel(channel).catch(() => {})
    }
  }, [channelName, debounceMs, enabled, subscriptions])
}
