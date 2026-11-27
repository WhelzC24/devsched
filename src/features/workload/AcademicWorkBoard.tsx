import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ClipboardList, Search } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty'
import { Card } from '../../components/base/card/card'
import { Button } from '../../components/base/buttons/button'
import { Input } from '../../components/base/input/input'
import { Select, SelectItem } from '../../components/base/select/select'
import { formatAcademicDateTime } from '../academic/sharedDateFormat'
import { formatProjectDeadline } from '../projects/projectStatus'
import type { AcademicWorkCard } from './academicWorkTypes'
import { groupAcademicPriority } from './academicWorkState'

const studentColumns = [{ id: 'todo', title: 'To Do' }, { id: 'submitted', title: 'Submitted' }, { id: 'completed', title: 'Completed' }]
const instructorColumns = [{ id: 'needs_action', title: 'Needs Action' }, { id: 'waiting', title: 'Waiting' }, { id: 'completed', title: 'Completed' }]
const flagLabels = { overdue: 'Overdue', needs_revision: 'Needs revision', needs_follow_up: 'Needs follow-up' }

export function AcademicWorkBoard({ actorRole, cards, courses, loading, available, cached, offline, error, onRetry, priorityView = false, searchFocusKey, now }: {
  actorRole: 'student' | 'instructor'
  cards: AcademicWorkCard[]
  courses: { id: string; name: string }[]
  loading: boolean
  available: boolean
  cached: boolean
  offline: boolean
  error: Error | null
  onRetry: () => void | Promise<unknown>
  searchFocusKey?: string
  priorityView?: boolean
  now: Date
}) {
  const searchInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (searchFocusKey) searchInput.current?.focus()
  }, [searchFocusKey])
  const [search, setSearch] = useState('')
  const [courseId, setCourseId] = useState('all')
  const filtered = cards.filter(card => (courseId === 'all' || courseId === card.courseId)
    && `${card.title} ${card.courseName}`.toLowerCase().includes(search.toLowerCase()))
  const columns = actorRole === 'student' ? studentColumns : instructorColumns
  const groups = priorityView
    ? groupAcademicPriority(filtered, actorRole, now)
    : columns.map(column => ({ ...column, items: filtered.filter(card => card.state === column.id) }))
  const scopeLabel = actorRole === 'student' ? 'Coursework' : 'Teaching Work'
  const workLabel = scopeLabel.toLowerCase()
  return <section data-tour-target="task-board" className="academic-work-region tw:space-y-5" aria-label={scopeLabel}>
    {!priorityView && <p className="tw:text-sm tw:text-muted-foreground">{actorRole === 'student'
      ? 'Assignments and course projects move automatically when you submit work and your instructor reviews it.'
      : 'Submissions and assessments automatically move assignments and course projects through the workflow.'}</p>}
    <div className="tw:grid tw:gap-4 tw:sm:grid-cols-2">
      <Input ref={searchInput} label={`Search ${workLabel}`} value={search} onChange={event => setSearch(event.target.value)} placeholder="Title or course" />
      <Select label="Filter by course" value={courseId} onChange={event => setCourseId(event.target.value)}>
        <SelectItem id="all" label="All courses" />
        {courses.map(course => <SelectItem key={course.id} id={course.id} label={course.name} />)}
      </Select>
    </div>
    {cached && <p role="status" className="tw:rounded-lg tw:bg-muted tw:p-3 tw:text-sm">Saved {workLabel}. {offline ? 'You are offline. Status may have changed on another device.' : 'Waiting for a successful live refresh.'}</p>}
    {error && <div role="alert" className="tw:space-y-2 tw:rounded-lg tw:border tw:p-4">
      <p>{scopeLabel} is unavailable. {available ? 'Showing the last saved snapshot.' : 'Try again to load your work.'}</p>
      <Button color="secondary" isDisabled={offline || loading} onClick={() => void onRetry()}>Retry {workLabel}</Button>
    </div>}
    {loading && <p role="status">Loading {workLabel}...</p>}
    {!available && !loading && !error && <p role="status">{offline ? `Connect to load ${workLabel} on this device.` : `${scopeLabel} has not loaded yet.`}</p>}
    {available && <>
      {filtered.length > 0 && <p className="tw:text-sm tw:text-muted-foreground">{filtered.length} academic {filtered.length === 1 ? 'item' : 'items'} shown</p>}
      {cards.length === 0 && !loading && !error && <EmptyState icon={ClipboardList} title={'No ' + workLabel + ' yet.'}
        description={actorRole === 'student' ? 'Assignments and projects from your courses will appear here.' : 'Work from the courses you teach will appear here.'} />}
      {cards.length > 0 && filtered.length === 0 && <EmptyState icon={Search} live title={'No ' + workLabel + ' matches these filters.'}
        description="Try a different search or course."
        action={<Button color="secondary" className="tw:min-h-11" onClick={() => {
          setSearch('')
          setCourseId('all')
          searchInput.current?.focus()
        }}>Clear filters</Button>} />}
      {filtered.length > 0 && <div className={priorityView ? 'academic-priority-grid' : 'academic-work-grid'}>
        {groups.map(({ id, title, items }) => (
          <section key={id} aria-label={`${title}, ${items.length} ${items.length === 1 ? 'item' : 'items'}`} className="tw:min-w-0 tw:rounded-xl tw:border tw:border-border tw:bg-card tw:p-4 tw:space-y-3">
            <h2 className="tw:flex tw:items-center tw:justify-between tw:gap-2 tw:text-base tw:font-semibold">{title}<span aria-hidden="true" className="tw:rounded-full tw:bg-secondary tw:px-2 tw:text-sm">{items.length}</span></h2>
            {items.map(card => <Link key={card.key} to={card.href} className="academic-work-link tw:block tw:rounded-xl">
              <Card noPadding className="tw:p-4 tw:space-y-2 tw:bg-muted/40">
                <div className="tw:flex tw:items-start tw:gap-2">
                  <h3 className="tw:min-w-0 tw:flex-1 tw:text-base tw:font-semibold tw:[overflow-wrap:anywhere]">{card.title}</h3>
                  <ArrowUpRight aria-hidden="true" size={16} className="tw:shrink-0 tw:mt-1" />
                </div>
                <p className="tw:text-sm tw:[overflow-wrap:anywhere]">{card.courseName}</p>
                <p className="tw:text-xs tw:text-muted-foreground">{card.kind === 'assignment' ? 'Course assignment' : 'Course project'}{card.priority ? ` / ${card.priority} priority` : ''}</p>
                {card.dueAt && <p className="tw:text-sm">Due <time dateTime={card.dueAt}>{/^\d{4}-\d{2}-\d{2}$/.test(card.dueAt) ? formatProjectDeadline(card.dueAt) : formatAcademicDateTime(card.dueAt)}</time></p>}
                {card.memberCount !== undefined && <p className="tw:text-sm">{card.memberCount} student {card.memberCount === 1 ? 'member' : 'members'}</p>}
                {card.counts && <div className="tw:flex tw:flex-wrap tw:gap-x-3 tw:gap-y-1 tw:text-sm">
                  {card.counts.required === 0 ? <span>No enrolled students</span> : <>
                    <span>{card.counts.received}/{card.counts.required} received</span>
                    <span>{card.counts.awaitingReview} awaiting review</span>
                    <span>{card.counts.graded} graded</span>
                    <span>{card.counts.missing} missing</span>
                    {card.counts.returned > 0 && <span>{card.counts.returned} returned</span>}
                  </>}
                </div>}
                {card.flags.length > 0 && <div className="tw:flex tw:flex-wrap tw:gap-2">{card.flags.map(flag => <span key={flag} className="tw:rounded-md tw:bg-card tw:px-2 tw:py-1 tw:text-sm tw:font-medium tw:text-destructive">{flagLabels[flag]}</span>)}</div>}
                <p className="tw:text-xs tw:font-medium tw:text-primary">Open {card.kind === 'assignment' ? 'assignment' : 'project'}</p>
              </Card>
            </Link>)}
            {items.length === 0 && <p className="tw:rounded-lg tw:bg-muted tw:p-4 tw:text-center tw:text-sm tw:text-muted-foreground">No items in this stage.</p>}
          </section>
        ))}
      </div>}
    </>}
  </section>
}
