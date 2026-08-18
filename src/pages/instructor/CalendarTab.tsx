import AcademicCalendar from '../../components/AcademicCalendar'

export default function CalendarTab() {
  return (
    <div className="d-flex flex-column gap-4">
      <AcademicCalendar embedded={false} />
    </div>
  )
}
