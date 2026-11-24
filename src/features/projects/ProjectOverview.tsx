import { Link } from 'react-router-dom'
import { Button } from '@/components/base/buttons/button'
import { Card } from '@/components/base/card/card'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'
import { formatProjectDeadline, isProjectTaskOpen, projectDeadlineTime } from './projectStatus'
import type { ProjectTask } from './projectWorkspaceTypes'

export function ProjectOverview({ deadline, tasks, now, progress, showUnassigned, tasksHref }: {
  deadline: string | null
  tasks: ProjectTask[]
  now: Date
  progress: number
  showUnassigned: boolean
  tasksHref: string
}) {
  const open = tasks.filter(task => isProjectTaskOpen(task.status))
  const completed = tasks.filter(task => task.status === 'completed').length
  const overdue = open.filter(task => {
    const due = projectDeadlineTime(task.due_date)
    return due !== null && due < now.getTime()
  }).length

  const deadlines = [
    { id: null, title: 'Project due date', date: deadline },
    ...open.map(task => ({ id: task.id, title: task.title, date: task.due_date })),
  ].flatMap(item => {
    const time = projectDeadlineTime(item.date)
    return time !== null && time >= now.getTime() && item.date ? [{ ...item, date: item.date, time }] : []
  })
  const next = deadlines.sort((a, b) => a.time - b.time)[0]

  const counts = [
    { label: 'Open', count: open.length },
    { label: 'Completed', count: completed },
    { label: 'Overdue', count: overdue },
    ...(showUnassigned ? [{ label: 'Unassigned', count: open.filter(task => !task.assigned_to).length }] : []),
  ]

  return (
    <Card>
      <h2 className="tw:font-semibold tw:mb-4 tw:text-sm">Project overview</h2>
      <ProgressBar color="success" label="Project progress" showValue value={progress} />
      <dl className="ds-project-overview-counts">
        {counts.map(({ label, count }) => (
          <div className="tw:rounded-lg tw:bg-muted tw:px-3 tw:py-2" key={label}>
            <dt className="tw:text-xs tw:text-muted-foreground">{label}</dt>
            <dd className="tw:m-0 tw:text-lg tw:font-semibold">{count}</dd>
          </div>
        ))}
      </dl>
      <div className="tw:flex tw:flex-wrap tw:items-end tw:justify-between tw:gap-4">
        <div>
          <h3 className="tw:mb-1 tw:text-sm tw:font-semibold">Next deadline</h3>
          {next ? (
            <p className="tw:mb-0 tw:text-sm tw:text-muted-foreground">
              {next.id ? <Link className="tw:underline tw:underline-offset-2" to={`${tasksHref}&task=${encodeURIComponent(next.id)}`}>{next.title}</Link> : next.title}
              <time className="tw:block" dateTime={next.date}>{formatProjectDeadline(next.date)}</time>
            </p>
          ) : <p className="tw:mb-0 tw:text-sm tw:text-muted-foreground">No upcoming deadlines</p>}
        </div>
        <Button href={tasksHref}>View tasks</Button>
      </div>
    </Card>
  )
}
