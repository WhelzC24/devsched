import { expect, it } from 'vitest'
import { calendarFetchRanges } from './calendarDateModel'

it('loads a visible December grid and early January upcoming entries across the year', () => {
  const ranges = calendarFetchRanges(new Date(2026, 11, 31), new Date(2026, 11, 20))
  expect(ranges).toEqual([{ from: '2026-11-24', to: '2027-02-18' }])
})

it('avoids querying every year between a distant viewed month and today', () => {
  const ranges = calendarFetchRanges(new Date(2031, 5, 1), new Date(2026, 9, 16))
  expect(ranges).toHaveLength(2)
  expect(ranges[0]).toEqual({ from: '2026-10-16', to: '2026-12-15' })
  expect(ranges[1]).toEqual({ from: '2031-05-25', to: '2031-07-14' })
})
