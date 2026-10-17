import { format, isValid, parseISO } from 'date-fns'

export type CalendarView = 'day' | 'week' | 'month'
export type CalendarUrlState = { date: Date; view: CalendarView }

export function readCalendarUrlState(params: URLSearchParams, today: Date): CalendarUrlState {
  const rawDate = params.get('date')
  const parsed = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? parseISO(rawDate) : null
  const date = parsed && isValid(parsed) && format(parsed, 'yyyy-MM-dd') === rawDate ? parsed : today
  const rawView = params.get('view')
  const view = rawView === 'day' || rawView === 'week' ? rawView : 'month'
  return { date, view }
}

export function writeCalendarUrlState(params: URLSearchParams, state: CalendarUrlState): URLSearchParams {
  const next = new URLSearchParams(params)
  next.set('date', format(state.date, 'yyyy-MM-dd'))
  next.set('view', state.view)
  return next
}
