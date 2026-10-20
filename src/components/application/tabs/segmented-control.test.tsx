// @vitest-environment jsdom
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SegmentedControl } from './segmented-control'

const options = [{ id: 'day', label: 'Day' }, { id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }]
function CalendarViews({ label = 'Calendar view' }: { label?: string }) {
  const [value, setValue] = useState<string | number>('month')
  return <SegmentedControl appearance="animated" aria-label={label} options={options} value={value} onChange={setValue} />
}
afterEach(cleanup)

it('selects calendar views and supports Home/End without losing keyboard focus', () => {
  render(<CalendarViews />)
  const group = screen.getByRole('radiogroup', { name: 'Calendar view' })
  const week = within(group).getByRole('radio', { name: 'Week' }) as HTMLInputElement
  fireEvent.click(week)
  expect(week.checked).toBe(true)
  week.focus()
  fireEvent.keyDown(week, { key: 'Home' })
  const day = within(group).getByRole('radio', { name: 'Day' }) as HTMLInputElement
  expect(day.checked).toBe(true)
  expect(document.activeElement).toBe(day)
  fireEvent.keyDown(day, { key: 'End' })
  const month = within(group).getByRole('radio', { name: 'Month' }) as HTMLInputElement
  expect(month.checked).toBe(true)
  expect(document.activeElement).toBe(month)
})

it('keeps multiple selectors independent and retains selection on controlled updates', () => {
  render(<><CalendarViews label="First calendar" /><CalendarViews label="Second calendar" /></>)
  const first = within(screen.getByRole('radiogroup', { name: 'First calendar' }))
  const second = within(screen.getByRole('radiogroup', { name: 'Second calendar' }))
  fireEvent.click(first.getByRole('radio', { name: 'Day' }))
  expect((first.getByRole('radio', { name: 'Day' }) as HTMLInputElement).checked).toBe(true)
  expect((second.getByRole('radio', { name: 'Month' }) as HTMLInputElement).checked).toBe(true)
})

it('respects disabled controls and leaves the default appearance compatible', () => {
  const change = vi.fn()
  render(<><SegmentedControl appearance="animated" aria-label="Unavailable calendar" options={options} value="month" onChange={change} isDisabled /><SegmentedControl aria-label="Existing filter" options={options} value="day" onChange={change} /></>)
  const unavailable = within(screen.getByRole('radiogroup', { name: 'Unavailable calendar' }))
  const day = unavailable.getByRole('radio', { name: 'Day' }) as HTMLInputElement
  expect(day.disabled).toBe(true)
  day.click()
  expect(change).not.toHaveBeenCalled()
  expect(within(screen.getByRole('group', { name: 'Existing filter' })).getAllByRole('radio')).toHaveLength(3)
})
