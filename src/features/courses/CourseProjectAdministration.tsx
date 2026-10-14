import { useState } from 'react'
import type { CourseProject, Enrollment, ProjectMemberSummary } from './courseWorkspaceTypes'

export function CourseProjectAdministration({ project, roster, members, isOnline, onSaveRoster, onArchive, onDelete, onActionError }: {
  project: CourseProject
  roster: Enrollment[]
  members: ProjectMemberSummary[]
  isOnline: boolean
  onSaveRoster: (projectId: string, memberIds: string[], leaderId: string) => Promise<void>
  onArchive: (projectId: string, archived: boolean) => Promise<void>
  onDelete: (projectId: string) => Promise<void>
  onActionError?: () => void | Promise<void>
}) {
  const projectMembers = members.filter(member => member.project_id === project.id && member.user_id)
  const initialMemberIds = projectMembers.map(member => member.user_id as string)
  const initialLeaderId = projectMembers.find(member => ['manager', 'owner'].includes(member.role || ''))?.user_id ?? ''
  const [open, setOpen] = useState(false)
  const [memberIds, setMemberIds] = useState(initialMemberIds)
  const [leaderId, setLeaderId] = useState(initialLeaderId)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function toggle(studentId: string) {
    setMemberIds(current => current.includes(studentId) ? current.filter(id => id !== studentId) : [...current, studentId])
    if (studentId === leaderId) setLeaderId('')
    setError(null)
  }

  function toggleEditor() {
    if (!isOnline) return
    if (!open) {
      setMemberIds(initialMemberIds)
      setLeaderId(initialLeaderId)
      setError(null)
    }
    setOpen(value => !value)
  }

  async function save() {
    if (!isOnline) return
    if (!leaderId || !memberIds.includes(leaderId)) {
      setError('Select a replacement Group Leader before removing the current leader.')
      return
    }
    setBusy(true); setError(null)
    try { await onSaveRoster(project.id, memberIds, leaderId); setOpen(false) }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Group was not saved.')
      await onActionError?.()
    }
    finally { setBusy(false) }
  }

  async function runLifecycleAction(action: () => Promise<void>) {
    if (!isOnline || busy) return
    setBusy(true); setError(null)
    try { await action() }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Project was not updated.')
      await onActionError?.()
    } finally { setBusy(false) }
  }

  return <div className="mt-3 border-top pt-3">
    {!isOnline && <p className="mb-2 small text-body-secondary">Reconnect to manage project members or lifecycle.</p>}
    <div className="d-flex flex-wrap gap-2">
      {project.project_type === 'group' && <button type="button" className="btn btn-sm btn-outline-primary" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={toggleEditor}>Manage Group</button>}
      <button type="button" className="btn btn-sm btn-outline-secondary" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => void runLifecycleAction(() => onArchive(project.id, !project.archived_at))}>{project.archived_at ? 'Restore Project' : 'Archive Project'}</button>
      <button type="button" className="btn btn-sm btn-outline-danger" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => void runLifecycleAction(() => onDelete(project.id))}>Delete Project</button>
    </div>
    {!open && error && <p role="alert" className="text-danger small mt-2 mb-0">{error}</p>}
    {open && <div className="mt-3 rounded-3 border p-3">
      <p className="small fw-semibold">Enrolled students</p>
      {roster.map(enrollment => <label key={enrollment.student_id} className="d-flex gap-2"><input type="checkbox" disabled={!isOnline} checked={memberIds.includes(enrollment.student_id)} onChange={() => toggle(enrollment.student_id)} />{enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'}</label>)}
      <label className="mt-3 d-block">Group Leader<select className="form-select" aria-label="Group Leader" disabled={!isOnline} value={leaderId} onChange={event => { setLeaderId(event.target.value); setError(null) }}>
        <option value="">Select Group Leader</option>
        {roster.filter(enrollment => memberIds.includes(enrollment.student_id)).map(enrollment => <option key={enrollment.student_id} value={enrollment.student_id}>{enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'}</option>)}
      </select></label>
      {error && <p role="alert" className="text-danger small mt-2 mb-0">{error}</p>}
      <button type="button" className="btn btn-sm btn-primary mt-3" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => void save()}>Save Group</button>
    </div>}
  </div>
}
