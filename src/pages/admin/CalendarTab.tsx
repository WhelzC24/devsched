import AcademicCalendar from '../../components/AcademicCalendar'

export default function CalendarTab() {
  return (
    <div className="space-y-5">
      <AcademicCalendar embedded={false} showDelete />
    </div>
  )
}
