import { useEffect, useMemo, useState } from 'react'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { useOfflineResource } from '../../hooks/useOfflineResource'
import { useRealtimeRefresh, type RealtimeRefreshSubscription } from '../../hooks/useRealtimeRefresh'
import { deriveAcademicWork } from './academicWorkState'
import { loadAcademicWorkSnapshot } from './academicWorkService'
import type { AcademicActor, AcademicWorkSnapshot } from './academicWorkTypes'

const subscriptions: RealtimeRefreshSubscription[] = [
  'course_sections', 'enrollments', 'tasks', 'assignment_submissions',
  'projects', 'project_members', 'project_review_events',
].map(table => ({ table }))

export function useAcademicWork(actor: AcademicActor | null) {
  const online = useOnlineStatus()
  const [now, setNow] = useState(() => new Date())
  const resource = useOfflineResource<AcademicWorkSnapshot>({
    accountId: actor?.id,
    resourceKey: `academic-work:v1:${actor?.role ?? 'none'}`,
    enabled: Boolean(actor),
    canLoadFresh: () => online,
    load: () => {
      if (!actor) throw new Error('Sign in to load coursework.')
      return loadAcademicWorkSnapshot(actor)
    },
  })
  const { refresh } = resource
  useRealtimeRefresh({ channelName: actor ? `academic-work:${actor.id}:${actor.role}` : null, subscriptions, onRefresh: async () => { await refresh() }, enabled: Boolean(actor && online) })
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    const onResume = () => { setNow(new Date()); void refresh() }
    window.addEventListener('online', onResume)
    window.addEventListener('focus', onResume)
    return () => { window.clearInterval(timer); window.removeEventListener('online', onResume); window.removeEventListener('focus', onResume) }
  }, [refresh])
  const data = resource.data?.actor.id === actor?.id && resource.data?.actor.role === actor?.role ? resource.data : undefined
  const cards = useMemo(() => data ? deriveAcademicWork(data, now) : [], [data, now])
  return {
    cards,
    now,
    courses: data?.courses ?? [],
    loading: resource.loading,
    error: resource.error,
    available: Boolean(data),
    cached: Boolean(data && (!online || resource.loading || resource.error)),
    offline: !online,
    retry: refresh,
  }
}
