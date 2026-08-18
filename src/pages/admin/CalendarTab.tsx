import AcademicCalendar from '../../components/AcademicCalendar'

export default function CalendarTab() {
  return (
    <div className="d-flex flex-column gap-5">
      <AcademicCalendar embedded={false} showDelete />
    </div>
  )
}
