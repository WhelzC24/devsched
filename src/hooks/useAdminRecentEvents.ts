import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useOfflineResource } from './useOfflineResource'
import useOnlineStatus from './useOnlineStatus'

export type RecentInstitutionalEvent = {
  id: string
  title: string
  event_date: string
  created_at: string | null
}

export type RecentEventsStatus = 'loading' | 'fresh' | 'saved' | 'unavailable'

export function useAdminRecentEvents(accountId?: string) {
  const isOnline = useOnlineStatus()
  const resource = useOfflineResource<RecentInstitutionalEvent[]>({
    accountId,
    resourceKey: 'admin-recent-institutional-events-v1',
    canLoadFresh: () => isOnline,
    load: async () => {
      const { data, error } = await supabase.from('institutional_events')
        .select('id, title, event_date, created_at')
        .order('created_at', { ascending: false }).limit(20)
      if (error) throw error
      return (data ?? []) as RecentInstitutionalEvent[]
    },
  })
  const previousOnline = useRef(isOnline)
  const { refresh } = resource
  useEffect(() => {
    if (previousOnline.current === isOnline) return
    previousOnline.current = isOnline
    void refresh()
  }, [isOnline, refresh])

  const status: RecentEventsStatus = resource.data === undefined
    ? resource.loading ? 'loading' : 'unavailable'
    : !isOnline || resource.error || resource.loading ? 'saved' : 'fresh'

  return { events: resource.data, status, error: resource.error, refresh }
}
