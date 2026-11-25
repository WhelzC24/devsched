import '../features/tasks/task-overviews.css'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { Button } from '../components/base/buttons/button'
import { SegmentedControl } from '../components/application/tabs/segmented-control'
import { AcademicWorkBoard } from '../features/workload/AcademicWorkBoard'
import { useAcademicWork } from '../features/workload/useAcademicWork'
import type { AcademicActor } from '../features/workload/academicWorkTypes'
import { FolderKanban } from 'lucide-react'
import useTasks from '../hooks/useTasks'
import { taskWorkspaceHref } from '../features/tasks/taskNavigation'

function AcademicTasks({ actor, priorityView }: { actor: AcademicActor; priorityView: boolean }) {
  const location = useLocation()
  const work = useAcademicWork(actor)
  return <AcademicWorkBoard searchFocusKey={new URLSearchParams(location.search).get('focus') === 'search' ? location.key : undefined} actorRole={actor.role} priorityView={priorityView} {...work} onRetry={work.retry} />
}

function LegacyTaskLink({ id, fallback }: { id: string; fallback: string }) {
  const { tasks, loading, error, refresh } = useTasks(undefined, { academicOnly: true })
  const task = tasks.find(item => item.id === id && (item.project_id || item.section_id))
  if (loading) return <p role="status">Finding task...</p>
  if (error) return <Button onClick={refresh}>Retry task lookup</Button>
  return <Navigate to={task ? taskWorkspaceHref(task) : fallback} replace />
}

export default function Tasks() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const academicRole = user?.role === 'student' || user?.role === 'instructor' ? user.role : null
  if (!user) return null
  if (!academicRole) return <Navigate to="/admin-dashboard" replace />
  if (params.get('view') === 'personal' || params.has('task') || params.has('new')) {
    const linkedTask = params.get('task')
    for (const key of ['view', 'task', 'new', 'focus']) params.delete(key)
    if (linkedTask) return <LegacyTaskLink id={linkedTask} fallback={location.pathname + (params.size ? '?' + params : '')} />
    return <Navigate to={{ pathname: location.pathname, search: params.toString() }} replace />
  }
  const priorityView = params.get('mode') === 'priority'
  function changeLayout(id: string | number) {
    const next = new URLSearchParams(location.search)
    if (id === 'priority') next.set('mode', 'priority')
    else next.delete('mode')
    navigate({ pathname: location.pathname, search: next.size ? `?${next}` : '' })
  }
  return <div className="tw:min-w-0 tw:space-y-5">
    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
      <Button color="secondary" size="sm" iconLeading={FolderKanban} className="tw:min-h-11" href={user?.role === 'instructor' ? '/instructor-dashboard?tab=projects' : '/projects'}>Open project workspaces</Button>
    </div>
    {academicRole && <SegmentedControl aria-label="My Tasks layout" options={[{ id: 'workflow', label: 'Workflow' }, { id: 'priority', label: 'Priority' }]} value={priorityView ? 'priority' : 'workflow'} onChange={changeLayout} />}
    <AcademicTasks key={`${user.id}:${academicRole}`} actor={{ id: user.id, role: academicRole }} priorityView={priorityView} />
  </div>
}
