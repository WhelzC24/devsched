import { useCallback, useEffect, useRef, useState } from 'react'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { useRealtimeRefresh, type RealtimeRefreshSubscription } from '../../hooks/useRealtimeRefresh'
import { loadStudentSignins } from './studentSigninService'

const subscriptions: RealtimeRefreshSubscription[] = [{ table: 'course_sections' }, { table: 'enrollments' }]
const empty = new Map<string, string | null>()
export function useStudentSignins(accountId: string | undefined, studentIds: string[]) {
  const online = useOnlineStatus()
  const scope = `${accountId ?? ''}:${studentIds.join(',')}`
  const [state, setState] = useState<{ scope: string; times: Map<string, string | null>; loading: boolean; error: boolean }>({ scope: '', times: empty, loading: true, error: false })
  const version = useRef(0)
  const refresh = useCallback(async () => {
    const request = ++version.current
    if (!accountId || !online) return
    setState({ scope, times: empty, loading: true, error: false })
    try {
      const times = await loadStudentSignins(studentIds)
      if (version.current === request) setState({ scope, times, loading: false, error: false })
    } catch {
      if (version.current === request) setState({ scope, times: empty, loading: false, error: true })
    }
  }, [accountId, online, scope, studentIds])
  useEffect(() => {
    let active = true
    const requestVersion = version
    queueMicrotask(() => { if (active) void refresh() })
    const onResume = () => { if (document.visibilityState !== 'hidden') void refresh() }
    const timer = window.setInterval(onResume, 60_000)
    window.addEventListener('focus', onResume)
    window.addEventListener('online', onResume)
    return () => { active = false; requestVersion.current++; window.clearInterval(timer); window.removeEventListener('focus', onResume); window.removeEventListener('online', onResume) }
  }, [refresh])
  useRealtimeRefresh({ channelName: accountId ? `student-signins:${accountId}` : null, subscriptions, enabled: Boolean(accountId && online && studentIds.length), onRefresh: refresh })
  const current = state.scope === scope && online
  return { times: current ? state.times : empty, loading: online && (!current || state.loading), unavailable: !online || (current && state.error), refresh }
}
