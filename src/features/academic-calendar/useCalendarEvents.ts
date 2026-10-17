import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import { supabase } from '../../lib/supabase'
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh'
import { calendarFetchRanges, taskDateKey } from './calendarDateModel'
import { normalizeStoredCalendarEvent, type CalendarEvent, type StoredCalendarEvent } from './calendarEventModel'

export function useCalendarEvents(year: number, month: number, today: Date, userId: string | undefined) {
  const [liveEventData, setLiveEventData] = useState<{ userId: string | undefined; events: CalendarEvent[] }>({ userId, events: [] })
  const [projectDueData, setProjectDueData] = useState<{ userId: string | undefined; events: CalendarEvent[] }>({ userId, events: [] })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [settledRangeKey, setSettledRangeKey] = useState<string | null>(null)
  const requestId = useRef(0)
  const todayKey = format(today, 'yyyy-MM-dd')
  const rangeKey = `${year}:${month}:${todayKey}:${userId ?? ''}`

  const refresh = useCallback(async () => {
    const currentRequest = ++requestId.current
    setLiveEventData(previous => previous.userId === userId ? previous : { userId, events: [] })
    setProjectDueData(previous => previous.userId === userId ? previous : { userId, events: [] })
    setLoading(true)
    setError(null)
    const ranges = calendarFetchRanges(new Date(year, month, 1), new Date(`${todayKey}T00:00:00`))
    const eventFailures: string[] = []

    try {
      const queries = ranges.flatMap(range => [
        {
          kind: 'event' as const,
          query: supabase.from('institutional_events')
            .select('*').gte('event_date', range.from).lte('event_date', range.to)
            .order('event_date', { ascending: true }),
        },
        {
          kind: 'course-class' as const,
          query: supabase.from('course_calendar_events')
            .select('*, course_sections(name, code, section)')
            .gte('event_date', range.from).lte('event_date', range.to)
            .order('event_date', { ascending: true }),
        },
      ])
      const results = await Promise.all(queries.map(item => item.query))
      const nextEvents = new Map<string, CalendarEvent>()
      const failedKinds = new Set<'event' | 'course-class'>()
      for (let index = 0; index < results.length; index++) {
        const result = results[index]
        if (result.error) {
          failedKinds.add(queries[index].kind)
          const source = queries[index].kind === 'event' ? 'Campus events' : 'Course classes'
          eventFailures.push(`${source}: ${result.error.message}`)
          continue
        }
        for (const raw of result.data ?? []) {
          const entry = normalizeStoredCalendarEvent(raw as StoredCalendarEvent, queries[index].kind)
          nextEvents.set(`${entry.kind}:${entry.id}`, entry)
        }
      }
      if (currentRequest !== requestId.current) return
      setLiveEventData(previous => {
        if (previous.userId === userId) {
          for (const entry of previous.events) {
            if ((entry.kind === 'event' || entry.kind === 'course-class') && failedKinds.has(entry.kind)) {
              const key = `${entry.kind}:${entry.id}`
              if (!nextEvents.has(key)) nextEvents.set(key, entry)
            }
          }
        }
        return { userId, events: [...nextEvents.values()] }
      })

      let nextProjects: CalendarEvent[] = []
      if (userId) {
        const { data: memberships, error: membershipError } = await supabase.from('project_members')
          .select('project_id').eq('user_id', userId)
        if (membershipError) throw membershipError
        const memberProjectIds = (memberships ?? []).map(membership => membership.project_id as string)
        let query = supabase.from('projects')
          .select('id, name, due_date').is('archived_at', null).not('due_date', 'is', null)
        query = memberProjectIds.length > 0
          ? query.or(`created_by.eq.${userId},id.in.(${memberProjectIds.join(',')})`)
          : query.eq('created_by', userId)
        const { data: projects, error: projectsError } = await query
        if (projectsError) throw projectsError
        nextProjects = (projects ?? []).map(project => ({
          id: project.id as string,
          kind: 'project' as const,
          title: project.name as string,
          date: taskDateKey(project.due_date as string),
          type: 'thesis',
          link: `/projects/${project.id}`,
        }))
      }

      if (currentRequest !== requestId.current) return
      setProjectDueData({ userId, events: nextProjects })
      setError(eventFailures.length > 0 ? eventFailures.join('; ') : null)
    } catch (failure) {
      if (currentRequest !== requestId.current) return
      const message = failure instanceof Error ? failure.message : String((failure as { message?: string })?.message ?? failure)
      setError([...eventFailures, message].join('; '))
    } finally {
      if (currentRequest === requestId.current) {
        setSettledRangeKey(rangeKey)
        setLoading(false)
      }
    }
  }, [month, rangeKey, todayKey, userId, year])

  useEffect(() => { void Promise.resolve().then(refresh) }, [refresh])
  const subscriptions = useMemo(() => [
    { table: 'institutional_events' },
    { table: 'course_calendar_events' },
    { table: 'projects' },
    { table: 'project_members' },
    { table: 'tasks' },
    { table: 'enrollments' },
    { table: 'course_sections' },
  ], [])
  useRealtimeRefresh({ channelName: `academic-calendar:${userId ?? 'anon'}`, subscriptions, onRefresh: refresh })
  return {
    liveEvents: liveEventData.userId === userId ? liveEventData.events : [],
    projectDues: projectDueData.userId === userId ? projectDueData.events : [],
    error: settledRangeKey === rangeKey ? error : null,
    loading: loading || settledRangeKey !== rangeKey,
    refresh,
  }
}
