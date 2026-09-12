import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh'
import { taskDateKey } from './calendarDateModel'
import type { CalendarEvent } from './calendarEventModel'

export function useCalendarEvents(year: number, userId: string | undefined) {
  const [liveEvents, setLiveEvents] = useState<CalendarEvent[]>([])
  const [projectDues, setProjectDues] = useState<CalendarEvent[]>([])

  const refresh = useCallback(async () => {
    try {
      const { data } = await supabase.from('institutional_events').select('*').gte('event_date', `${year}-01-01`).lte('event_date', `${year}-12-31`).order('event_date', { ascending: true })
      setLiveEvents((data ?? []).map((event: Record<string, unknown>) => ({ id: event.id as string | number, kind: 'event' as const, title: event.title as string, date: event.event_date as string, time: [event.start_time, event.end_time].filter(Boolean).join('–') || undefined, type: event.event_type === 'holiday' ? 'institutional' : (event.event_type as string || 'institutional') })))
    } catch {
      setLiveEvents([])
    }

    if (!userId) {
      setProjectDues([])
      return
    }

    try {
      const { data: memberships } = await supabase.from('project_members').select('project_id').eq('user_id', userId)
      const memberProjectIds = (memberships ?? []).map((membership: Record<string, unknown>) => membership.project_id as string)
      let query = supabase.from('projects').select('id, name, due_date').is('archived_at', null).not('due_date', 'is', null)
      query = memberProjectIds.length > 0 ? query.or(`created_by.eq.${userId},id.in.(${memberProjectIds.join(',')})`) : query.eq('created_by', userId)
      const { data: projects } = await query
      setProjectDues((projects ?? []).map((project: Record<string, unknown>) => ({ id: project.id as string, kind: 'project' as const, title: project.name as string, date: taskDateKey(project.due_date as string), type: 'thesis', link: `/projects/${project.id}` })))
    } catch {
      setProjectDues([])
    }
  }, [userId, year])

  useEffect(() => { void Promise.resolve().then(refresh) }, [refresh])
  const subscriptions = useMemo(() => [{ table: 'institutional_events' }, { table: 'tasks' }], [])
  useRealtimeRefresh({ channelName: `academic-calendar:${userId ?? 'anon'}`, subscriptions, onRefresh: refresh })
  return { liveEvents, projectDues, refresh }
}
