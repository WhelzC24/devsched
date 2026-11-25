import { useSearchParams } from 'react-router-dom'
import { SegmentedControl } from '@/components/application/tabs/segmented-control'
import AcademicCalendar from '../features/academic-calendar/AcademicCalendar'
import useAuth from '../hooks/useAuth'
import ScheduleTab from './instructor/ScheduleTab'

const calendarSections = [
  { id: 'calendar', label: 'Calendar' },
  { id: 'schedule', label: 'Course Schedule' },
]

export default function AcademicCalendarPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  if (user?.role !== 'instructor' && user?.role !== 'admin') return <AcademicCalendar />

  const showSchedule = searchParams.get('tab') === 'schedule'

  return (
    <div className="tw:flex tw:min-w-0 tw:flex-col tw:items-start tw:gap-5">
      <SegmentedControl aria-label="Calendar section" options={calendarSections} value={showSchedule ? 'schedule' : 'calendar'}
        onChange={view => setSearchParams(current => {
          const next = new URLSearchParams(current)
          if (view === 'schedule') next.set('tab', 'schedule')
          else next.delete('tab')
          return next
        })} />
      <div className="tw:w-full tw:min-w-0">
        {showSchedule ? <ScheduleTab /> : <AcademicCalendar />}
      </div>
    </div>
  )
}
