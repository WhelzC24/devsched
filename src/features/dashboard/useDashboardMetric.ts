import { useEffect } from 'react'
import { useOfflineResource } from '../../hooks/useOfflineResource'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { useRealtimeRefresh, type RealtimeRefreshSubscription } from '../../hooks/useRealtimeRefresh'

export function useDashboardMetric<T>(accountId: string | undefined, resourceKey: string, load: () => Promise<T>, subscriptions: RealtimeRefreshSubscription[]) {
  const online = useOnlineStatus()
  const resource = useOfflineResource({ accountId, resourceKey, enabled: Boolean(accountId), load, canLoadFresh: () => navigator.onLine })
  const { refresh } = resource
  useRealtimeRefresh({ channelName: accountId ? `${resourceKey}:${accountId}` : null, enabled: Boolean(accountId), subscriptions, onRefresh: async () => { await refresh() } })
  useEffect(() => {
    const reconnect = () => { void refresh() }
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [refresh])
  return { ...resource, online }
}
