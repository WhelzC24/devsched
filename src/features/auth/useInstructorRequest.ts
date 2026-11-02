import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getAccountAdmission, type AccountAdmissionSnapshot } from './accountAdmission'

const cacheKey = (id: string) => `devsched.admission.v1.${id}`
export function useInstructorRequest(accountId?: string) {
  const current = useRef(accountId)
  const version = useRef(0)
  useLayoutEffect(() => { current.current = accountId; version.current++ }, [accountId])
  const [state, setState] = useState<{
    accountId?: string; admission: AccountAdmissionSnapshot | null; admissionLoading: boolean; admissionError: string; admissionOffline: boolean
  }>({ accountId, admission: null, admissionLoading: true, admissionError: '', admissionOffline: false })

  const refreshAdmission = useCallback(async () => {
    if (!accountId) return
    const requestVersion = ++version.current
    const isCurrent = () => current.current === accountId && requestVersion === version.current
    setState(previous => ({ ...previous, admissionLoading: true }))
    try {
      let admission: AccountAdmissionSnapshot
      if (!navigator.onLine) {
        let cached = false
        try { cached = localStorage.getItem(cacheKey(accountId)) === 'active' } catch { /* Fail closed. */ }
        if (!cached) throw new Error('Connect to check your account status.')
        admission = { state: 'active', request: null }
      } else {
        admission = await getAccountAdmission()
      }
      if (!isCurrent()) return
      try {
        if (admission.state === 'active' && !admission.requiresPassword) localStorage.setItem(cacheKey(accountId), 'active')
        else localStorage.removeItem(cacheKey(accountId))
      } catch { /* Offline support is optional when browser storage is unavailable. */ }
      setState({ accountId, admission, admissionLoading: false, admissionError: '', admissionOffline: !navigator.onLine })
      if (navigator.onLine) window.dispatchEvent(new Event('devsched-admission-updated'))
    } catch {
      if (isCurrent()) setState({ accountId, admission: null, admissionLoading: false, admissionError: 'Account status is unavailable. Connect and check again, or sign out.', admissionOffline: !navigator.onLine })
    }
  }, [accountId])

  const invalidate = useCallback(() => { version.current++ }, [])
  useEffect(() => {
    if (!accountId) return
    let active = true
    void Promise.resolve().then(() => { if (active) void refreshAdmission() })
    const refresh = () => { if (document.visibilityState !== 'hidden') void refreshAdmission() }
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('devsched-profile-updated', refresh)
    document.addEventListener('visibilitychange', refresh)
    const channel = supabase.channel(`account-admission:${accountId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'account_admission_signals', filter: `user_id=eq.${accountId}` }, refresh)
      .subscribe()
    return () => {
      active = false
      invalidate()
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('devsched-profile-updated', refresh)
      document.removeEventListener('visibilitychange', refresh)
      void supabase.removeChannel(channel)
    }
  }, [accountId, refreshAdmission, invalidate])
  const visible = state.accountId === accountId ? state : { admission: null, admissionLoading: Boolean(accountId), admissionError: '', admissionOffline: false }
  return { ...visible, refreshAdmission }
}
