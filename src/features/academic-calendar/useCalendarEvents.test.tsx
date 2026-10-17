// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const database = vi.hoisted(() => ({
  requested: [] as Array<{ table: string; from: string; to: string }>,
  failCampus: false,
  failClasses: false,
  failProjectAt: null as null | 'memberships' | 'projects',
  realtime: null as null | { subscriptions: Array<{ table: string }>; onRefresh: () => void | Promise<void> },
  campus: [{ id: 'campus-1', title: 'Exam', event_type: 'exam', event_date: '2026-12-31' }],
  classes: [{ id: 'class-1', title: 'Studio', event_date: '2027-01-04', section_id: 'section-a',
    course_sections: { name: 'Project Management', code: 'PM101', section: 'A' } }],
}))

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: (table: string) => table === 'project_members' ? ({
      select: () => ({ eq: async () => ({ data: [], error: database.failProjectAt === 'memberships' ? { message: 'Project source unavailable' } : null }) }),
    }) : table === 'projects' ? ({
      select: () => {
        const query = {
          is: () => query, not: () => query, eq: () => query, or: () => query,
          then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
            Promise.resolve({ data: [], error: database.failProjectAt === 'projects' ? { message: 'Project source unavailable' } : null }).then(resolve, reject),
        }
        return query
      },
    }) : ({
      select: () => {
        let from = ''
        let to = ''
        const query = {
          gte: (_column: string, value: string) => { from = value; return query },
          lte: (_column: string, value: string) => { to = value; return query },
          order: async () => {
            database.requested.push({ table, from, to })
            const rows = table === 'institutional_events' ? database.campus : database.classes
            return { data: rows.filter(row => row.event_date >= from && row.event_date <= to),
              error: (table === 'institutional_events' && database.failCampus) || (table === 'course_calendar_events' && database.failClasses)
                ? { message: 'Network unavailable' } : null }
          },
        }
        return query
      },
    }),
  },
}))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: (options: { subscriptions: Array<{ table: string }>; onRefresh: () => void | Promise<void> }) => { database.realtime = options } }))
import { useCalendarEvents } from './useCalendarEvents'

afterEach(() => { cleanup(); database.requested = []; database.failCampus = false; database.failClasses = false; database.failProjectAt = null; database.realtime = null })

it('loads campus and section classes across the December/January boundary', async () => {
  const { result } = renderHook(() => useCalendarEvents(2026, 11, new Date(2026, 11, 20), undefined))
  await waitFor(() => expect(result.current.liveEvents).toHaveLength(2))
  expect(result.current.liveEvents.map(event => event.title)).toEqual(['Exam', 'Studio'])
  expect(database.requested).toContainEqual({ table: 'course_calendar_events', from: '2026-11-24', to: '2027-02-18' })
})

it('reports a query failure without replacing last successful events with an empty calendar', async () => {
  const { result } = renderHook(() => useCalendarEvents(2026, 11, new Date(2026, 11, 20), undefined))
  await waitFor(() => expect(result.current.liveEvents).toHaveLength(2))
  database.failCampus = true
  await act(async () => { await result.current.refresh() })
  expect(result.current.error).toContain('Network unavailable')
  expect(result.current.liveEvents).toHaveLength(2)
  expect(result.current.loading).toBe(false)
})

it.each([
  ['campus', 'Exam', 'Studio'],
  ['classes', 'Studio', 'Exam'],
] as const)('shows successful events when %s fails on the first load', async (failedSource, hidden, visible) => {
  if (failedSource === 'campus') database.failCampus = true
  else database.failClasses = true
  const { result } = renderHook(() => useCalendarEvents(2026, 11, new Date(2026, 11, 20), 'student'))
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.liveEvents.map(event => event.title)).toContain(visible)
  expect(result.current.liveEvents.map(event => event.title)).not.toContain(hidden)
  expect(result.current.error).toContain('Network unavailable')
})

it('hides the previous account\'s classes immediately after an account switch, even if the new load fails', async () => {
  const classes = [...database.classes]
  try {
    const today = new Date(2026, 11, 20)
    const { result, rerender } = renderHook(({ userId }) => useCalendarEvents(2026, 11, today, userId), {
      initialProps: { userId: 'student-a' },
    })
    await waitFor(() => expect(result.current.liveEvents).toHaveLength(2))
    database.classes = []
    database.failCampus = true
    rerender({ userId: 'student-b' })
    expect(result.current.liveEvents).toEqual([])
    expect(result.current.projectDues).toEqual([])
    await waitFor(() => expect(result.current.error).toContain('Network unavailable'))
    expect(result.current.liveEvents).toEqual([])
  } finally {
    database.classes = classes
  }
})

it('marks a newly selected month as loading before its range request settles', async () => {
  const today = new Date(2026, 10, 20)
  const { result, rerender } = renderHook(({ month }) => useCalendarEvents(2026, month, today, undefined), { initialProps: { month: 10 } })
  await waitFor(() => expect(result.current.loading).toBe(false))
  rerender({ month: 11 })
  expect(result.current.loading).toBe(true)
  await waitFor(() => expect(result.current.loading).toBe(false))
})

it.each(['memberships', 'projects'] as const)('keeps fetched class and campus events when %s loading fails', async source => {
  database.failProjectAt = source
  const { result } = renderHook(() => useCalendarEvents(2026, 11, new Date(2026, 11, 20), 'student'))
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.liveEvents.map(event => event.title)).toEqual(['Exam', 'Studio'])
  expect(result.current.error).toContain('Project source unavailable')
})

it('refreshes newly visible classes when section access changes', async () => {
  const classes = [...database.classes]
  database.classes = []
  try {
    const { result } = renderHook(() => useCalendarEvents(2026, 11, new Date(2026, 11, 20), 'student'))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.liveEvents.map(event => event.title)).toEqual(['Exam'])
    expect(database.realtime?.subscriptions.map(subscription => subscription.table)).toEqual(expect.arrayContaining(['enrollments', 'course_sections']))
    database.classes = classes
    await act(async () => { await database.realtime?.onRefresh() })
    expect(result.current.liveEvents.map(event => event.title)).toEqual(['Exam', 'Studio'])
  } finally {
    database.classes = classes
  }
})
