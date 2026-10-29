import { expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({ rows: [] as Array<Record<string, unknown>> }))
vi.mock('../../lib/profilePii', () => ({ getProfiles: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: () => {
  let rows = [...mock.rows]
  const orders: Array<{ key: string; ascending: boolean }> = []
  let limit = Infinity
  const query = {
    select: () => query,
    gte: (key: string, value: string) => { rows = rows.filter(row => String(row[key]) >= value); return query },
    order: (key: string, options: { ascending: boolean }) => { orders.push({ key, ...options }); return query },
    limit: (value: number) => { limit = value; return query },
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows.sort((a, b) => {
      for (const { key, ascending } of orders) {
        const comparison = String(a[key]).localeCompare(String(b[key]))
        if (comparison) return ascending ? comparison : -comparison
      }
      return 0
    }).slice(0, limit), error: null }).then(resolve),
  }
  return query
} } }))

import { loadDashboardEvents } from './dashboardResources'

it('keeps the earliest events in today schedule before applying the shared event limit', async () => {
  const today = '2026-10-29'
  mock.rows = [
    { id: 99, title: 'Tomorrow', event_date: '2026-10-30', start_time: '05:00:00' },
    ...Array.from({ length: 12 }, (_, index) => ({
      id: index, title: `Event ${index}`, event_date: today,
      start_time: `${String(17 - index).padStart(2, '0')}:00:00`,
    })),
  ]
  const events = await loadDashboardEvents(today)
  expect(events).toHaveLength(10)
  expect(events.slice(0, 5).map(event => event.start_time)).toEqual([
    '06:00:00', '07:00:00', '08:00:00', '09:00:00', '10:00:00',
  ])
  expect(events.every(event => event.event_date === today)).toBe(true)
})
