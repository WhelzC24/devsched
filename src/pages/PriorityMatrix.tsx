import { Select } from '@/components/base/select/select'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Card } from '../components/base/card/card'
import { canManagePersonalTask } from '../features/tasks/personalTaskPermissions'
import { needsStudentAction } from '../features/tasks/studentTaskState'
import { TaskLoadError } from '../features/tasks/TaskLoadError'
import { TaskPriorityQuadrants } from '../features/tasks/TaskPriorityQuadrants'
import '../features/tasks/task-overviews.css'
import useAuth from '../hooks/useAuth'
import useTasks from '../hooks/useTasks'

function AdminPriorityMatrix({ userId }: { userId: string }) {
  const { tasks, loading, error, refresh } = useTasks()
  const [activeFilter, setActiveFilter] = useState('All Tasks')
  const filteredTasks = tasks.filter(task => canManagePersonalTask(task, userId)
    && needsStudentAction(task))

  return (
    <div data-ds-ui="" className="priority-matrix">
      <Card className="priority-matrix-toolbar">
        <div>
          <p className="tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)' }}>
            {loading ? 'Loading tasks...' : `${filteredTasks.length} open task${filteredTasks.length === 1 ? '' : 's'}`}
          </p>
          <p className="tw:mb-0 tw:text-sm tw:text-muted-foreground">Choose a task to open it in its workspace.</p>
        </div>
        <div className="priority-matrix-filter">
          <label htmlFor="matrix-context" className="tw:block tw:text-sm tw:font-semibold tw:mb-1">Task context</label>
          <Select id="matrix-context" value={activeFilter} onChange={event => setActiveFilter(event.target.value)}>
            <option value="All Tasks">All Tasks</option>
            <option value="Personal Task">Personal Task</option>
          </Select>
        </div>
      </Card>
      <TaskLoadError error={error} onRetry={refresh} />
      <TaskPriorityQuadrants tasks={filteredTasks} loading={loading} />
    </div>
  )
}

export default function PriorityMatrix() {
  const { user } = useAuth()
  const { search, hash } = useLocation()
  if (!user) return null
  if (user.role === 'admin') return <AdminPriorityMatrix userId={user.id} />
  const params = new URLSearchParams(search)
  if (user.role === 'instructor' && !params.has('view')) params.set('view', 'personal')
  params.set('mode', 'priority')
  return <Navigate to={{ pathname: '/tasks', search: `?${params}`, hash }} replace />
}
