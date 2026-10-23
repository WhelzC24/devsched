import { useCallback, useEffect, useRef, useState } from 'react'
import useAuth from './useAuth'
import useOnlineStatus from './useOnlineStatus'
import { supabase } from '../lib/supabase'
import type { NotificationType } from './useNotifications'

export type EmailNotificationSettings = {
  enabled: boolean
  prefs: Record<NotificationType, boolean>
  email: string | null
  verified: boolean
  suppressed: boolean
}

type Change = { p_enabled: boolean; p_type: NotificationType | null }
type State = {
  owner: string | undefined
  settings: EmailNotificationSettings | null
  loading: boolean
  saving: boolean
  saved: boolean
  error: string
}
type Session = { owner: string; active: boolean; busy: boolean; failed: Change | null }

export default function useEmailNotifications() {
  const { user } = useAuth()
  const owner = user?.id
  const online = useOnlineStatus()
  const [state, setState] = useState<State>({ owner, settings: null, loading: !!owner && online, saving: false, saved: false, error: '' })
  const sessionRef = useRef<Session | null>(null)

  const perform = useCallback(async (session: Session, change: Change | null) => {
    try {
      const { data, error } = change
        ? await supabase.rpc('set_email_notification_preference', change)
        : await supabase.rpc('get_email_notification_settings')
      if (error || !data) throw error || new Error('Missing settings')
      if (!session.active) return
      session.failed = null
      setState({ owner: session.owner, settings: data as EmailNotificationSettings, loading: false, saving: false, saved: !!change, error: '' })
    } catch {
      if (!session.active) return
      session.failed = change
      setState(prev => ({ ...prev, owner: session.owner, settings: prev.owner === session.owner ? prev.settings : null, loading: false, saving: false, saved: false, error: change ? 'Email preferences could not be saved. Try again.' : 'Email preferences could not be loaded. Try again.' }))
    } finally {
      session.busy = false
    }
  }, [])

  const request = useCallback(async (session: Session, change: Change | null) => {
    if (!session.active || session.busy) return
    session.busy = true
    setState(prev => ({ ...prev, owner: session.owner, settings: prev.owner === session.owner ? prev.settings : null, loading: !change, saving: !!change, saved: false, error: '' }))
    await perform(session, change)
  }, [perform])

  useEffect(() => {
    if (!owner) return
    const session: Session = { owner, active: true, busy: false, failed: null }
    sessionRef.current = session
    if (online) void Promise.resolve().then(() => {
      if (session.active) return request(session, null)
    })
    return () => { session.active = false }
  }, [owner, online, request])

  const visible = state.owner === owner && !!owner
  const settings = visible ? state.settings : null
  const save = async (change: Change) => {
    const session = sessionRef.current
    if (!online || !owner || !settings || !session?.active || session.owner !== owner) return
    if (change.p_type === null && change.p_enabled && !settings.verified) return
    await request(session, change)
  }
  const retry = async () => {
    const session = sessionRef.current
    if (online && owner && session?.active && session.owner === owner) await request(session, session.failed)
  }

  return {
    settings, online,
    loading: online && (visible ? state.loading : !!owner),
    saving: visible && online && state.saving,
    saved: visible && online && state.saved,
    error: visible ? state.error : '',
    setEnabled: (enabled: boolean) => save({ p_enabled: enabled, p_type: null }),
    setType: (type: NotificationType, enabled: boolean) => save({ p_enabled: enabled, p_type: type }),
    retry,
  }
}
