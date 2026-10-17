export function calendarDateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function taskDateKey(value: string | null | undefined) {
  return value ? value.slice(0, 10) : ''
}

export function compactEventTitle(title: string) {
  return title.replace(/\s+20\d{2}\b/, '').trim()
}
import { addDays, endOfMonth, format, startOfMonth } from 'date-fns'

export type CalendarDateRange = { from: string; to: string }

export function calendarFetchRanges(visibleDate: Date, today: Date): CalendarDateRange[] {
  const visible = {
    from: format(addDays(startOfMonth(visibleDate), -7), 'yyyy-MM-dd'),
    to: format(addDays(endOfMonth(visibleDate), 14), 'yyyy-MM-dd'),
  }
  const upcoming = {
    from: format(today, 'yyyy-MM-dd'),
    to: format(addDays(today, 60), 'yyyy-MM-dd'),
  }
  const ranges = [visible, upcoming].sort((a, b) => a.from.localeCompare(b.from))
  return ranges[0].to >= ranges[1].from
    ? [{ from: ranges[0].from, to: ranges[0].to > ranges[1].to ? ranges[0].to : ranges[1].to }]
    : ranges
}
