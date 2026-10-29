import AcademicCalendar from '../../features/academic-calendar/AcademicCalendar'

export default function CalendarTab() {
  return (
    <div className="tw:flex tw:flex-col tw:gap-8">
      <AcademicCalendar embedded={false} showDelete />
    </div>
  )
}
