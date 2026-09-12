export function calendarDateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function taskDateKey(value: string | null | undefined) {
  return value ? value.slice(0, 10) : ''
}

export function compactEventTitle(title: string) {
  return title.replace(/\s+20\d{2}\b/, '').trim()
}
