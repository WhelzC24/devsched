import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import useAuth from '@/hooks/useAuth'
import type { NotificationType } from '@/hooks/useNotifications'

export type PushNotificationSettings = {
  pushEnabled: boolean
  prefs: Record<NotificationType, boolean>
}

type PushNotificationsState = {
  permission: NotificationPermission
  isSubscribed: boolean
  settings: PushNotificationSettings | null
  loading: boolean
}

type NotificationSettingsRow = {
  push_enabled: boolean
  prefs: Record<NotificationType, boolean>
}

function isPushSupported() {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window
}

function getPermission(): NotificationPermission {
  return isPushSupported() ? Notification.permission : 'denied'
}

/** Decodes a URL-safe base64 VAPID public key into the `Uint8Array` `applicationServerKey` expects. */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i)
  return outputArray
}

/**
 * Web Push subscribe/unsubscribe + per-type preference management for the current user.
 * Ambient-state hook in the spirit of `useOnlineStatus`: reads browser + server truth on
 * mount/focus and exposes imperative actions that keep both back in sync. Safe no-op on
 * browsers without Notification/PushManager/service worker support (e.g. non-installed Safari).
 */
export default function usePushNotifications() {
  const { user } = useAuth()
  const [state, setState] = useState<PushNotificationsState>({
    permission: getPermission(),
    isSubscribed: false,
    settings: null,
    loading: true,
  })

  const refresh = useCallback(async () => {
    if (!user) {
      setState({ permission: getPermission(), isSubscribed: false, settings: null, loading: false })
      return
    }

    const { data: settingsRow } = await supabase
      .from('notification_settings')
      .select('push_enabled, prefs')
      .eq('user_id', user.id)
      .maybeSingle()

    const row = settingsRow as NotificationSettingsRow | null

    let hasBrowserSubscription = false
    if (isPushSupported()) {
      try {
        const registration = await navigator.serviceWorker.getRegistration()
        const subscription = await registration?.pushManager.getSubscription()
        hasBrowserSubscription = !!subscription
      } catch {
        hasBrowserSubscription = false
      }
    }

    setState({
      permission: getPermission(),
      isSubscribed: hasBrowserSubscription && !!row?.push_enabled,
      settings: row ? { pushEnabled: row.push_enabled, prefs: row.prefs } : null,
      loading: false,
    })
  }, [user])

  useEffect(() => {
    void Promise.resolve().then(refresh)
  }, [refresh])

  // `Notification.permission` has no reliable change event across browsers — re-check on focus.
  useEffect(() => {
    if (!isPushSupported()) return
    const recheck = () => setState(s => ({ ...s, permission: getPermission() }))
    window.addEventListener('focus', recheck)
    document.addEventListener('visibilitychange', recheck)
    return () => {
      window.removeEventListener('focus', recheck)
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [])

  const subscribe = useCallback(async () => {
    if (!isPushSupported() || !user) return

    const permission = await Notification.requestPermission()
    setState(s => ({ ...s, permission }))
    if (permission !== 'granted') return

    const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string
    const registration = await navigator.serviceWorker.ready
    let subscription = await registration.pushManager.getSubscription()
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey) as BufferSource,
      })
    }

    const { endpoint, keys } = subscription.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }

    // push_subscriptions has no UPDATE RLS policy (select/insert/delete only), so this is a
    // check-then-insert rather than a true upsert — re-subscribing with the same endpoint is a no-op.
    const { data: existing } = await supabase
      .from('push_subscriptions')
      .select('id')
      .eq('endpoint', endpoint)
      .maybeSingle()

    if (!existing) {
      await supabase.from('push_subscriptions').insert({
        user_id: user.id,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        user_agent: navigator.userAgent,
      })
    }

    // Only touches push_enabled — leaves `prefs` at its existing value (or table default on first insert).
    await supabase.from('notification_settings').upsert({ user_id: user.id, push_enabled: true }, { onConflict: 'user_id' })

    await refresh()
  }, [user, refresh])

  const unsubscribe = useCallback(async () => {
    if (!isPushSupported() || !user) return

    const registration = await navigator.serviceWorker.getRegistration()
    const subscription = await registration?.pushManager.getSubscription()

    if (subscription) {
      const endpoint = subscription.endpoint
      await subscription.unsubscribe()
      await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
    }

    await supabase.from('notification_settings').update({ push_enabled: false }).eq('user_id', user.id)

    await refresh()
  }, [user, refresh])

  const updatePrefs = useCallback(async (prefs: Partial<Record<NotificationType, boolean>>) => {
    if (!user) return

    const { data: current } = await supabase
      .from('notification_settings')
      .select('prefs')
      .eq('user_id', user.id)
      .maybeSingle()

    const merged = { ...(current as { prefs: Record<NotificationType, boolean> } | null)?.prefs, ...prefs }

    await supabase.from('notification_settings').upsert({ user_id: user.id, prefs: merged }, { onConflict: 'user_id' })

    await refresh()
  }, [user, refresh])

  return { ...state, isSupported: isPushSupported(), subscribe, unsubscribe, updatePrefs }
}
