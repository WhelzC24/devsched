import { expect, it } from 'vitest'
import { compareEntries, formatCalendarTimeRange, normalizeStoredCalendarEvent, selectUpcomingEntries, type CalendarEvent } from './calendarEventModel'

it('keeps course audience and details while formatting stored SQL times', () => {
  const entry = normalizeStoredCalendarEvent({
    id: 'class-1', title: 'Studio session', event_date: '2027-01-04',
    start_time: '08:00:00', end_time: '09:30:00',
    description: 'Bring a draft', location: 'Lab 2', section_id: 'section-a',
    course_sections: { code: 'PM101', name: 'Project Management', section: 'A' },
  }, 'course-class', 'en-US')

  expect(entry).toMatchObject({
    kind: 'course-class', type: 'class', date: '2027-01-04',
    time: '8:00 AM–9:30 AM', description: 'Bring a draft', location: 'Lab 2',
    sectionId: 'section-a', sectionLabel: 'PM101 - Project Management (A)',
  })
})

it('formats one-sided and absent times without raw seconds', () => {
  expect(formatCalendarTimeRange('13:05:00', null, 'en-US')).toBe('1:05 PM')
  expect(formatCalendarTimeRange(null, '14:00:00', 'en-US')).toBe('Until 2:00 PM')
  expect(formatCalendarTimeRange(null, null)).toBeUndefined()
})

it('uses the requested locale for 12-hour and 24-hour time labels', () => {
  expect(formatCalendarTimeRange('08:00:00', '17:30:00', 'en-US')).toBe('8:00 AM–5:30 PM')
  expect(formatCalendarTimeRange('08:00:00', '17:30:00', 'en-GB')).toBe('08:00–17:30')
})

it('includes project deadlines once in upcoming entries and orders by date and time', () => {
  const project: CalendarEvent = { id: 'project-1', kind: 'project', title: 'Capstone', date: '2026-12-31', type: 'thesis', link: '/projects/project-1' }
  const classEntry: CalendarEvent = { id: 'class-1', kind: 'course-class', title: 'Studio', date: '2027-01-04', type: 'class', time: '8:00 AM' }
  expect(selectUpcomingEntries([classEntry, project, project], '2026-12-20', '2027-02-18')).toEqual([project, classEntry])
})

it('sorts timed entries by clock time rather than their formatted labels', () => {
  const morning: CalendarEvent = { id: 'a', kind: 'event', title: 'Morning', date: '2026-12-31', type: 'class', startTime: '08:00:00', time: '8:00 AM' }
  const noon: CalendarEvent = { id: 'b', kind: 'event', title: 'Noon', date: '2026-12-31', type: 'class', startTime: '12:00:00', time: '12:00 PM' }
  expect([noon, morning].sort(compareEntries)).toEqual([morning, noon])
})
