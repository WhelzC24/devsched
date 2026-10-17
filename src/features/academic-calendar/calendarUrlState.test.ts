import { describe, expect, it } from 'vitest'
import { format } from 'date-fns'
import { readCalendarUrlState, writeCalendarUrlState } from './calendarUrlState'

describe('calendar URL state', () => {
  const today = new Date(2026, 9, 16)

  it('restores valid dates and views and falls back safely for invalid values', () => {
    expect(readCalendarUrlState(new URLSearchParams('date=2027-01-02&view=week'), today)).toMatchObject({ view: 'week', date: new Date(2027, 0, 2) })
    const invalid = readCalendarUrlState(new URLSearchParams('date=2026-02-30&view=agenda'), today)
    expect(format(invalid.date, 'yyyy-MM-dd')).toBe('2026-10-16')
    expect(invalid.view).toBe('month')
  })

  it('preserves unrelated query parameters when updating date and view', () => {
    expect(writeCalendarUrlState(new URLSearchParams('tab=schedule&foo=bar'), { date: new Date(2027, 0, 2), view: 'day' }).toString())
      .toBe('tab=schedule&foo=bar&date=2027-01-02&view=day')
  })
})
