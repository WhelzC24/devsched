import { Button as UiButton } from '@/components/ui/button'
import { Select as UiSelect } from '@/components/base/select/select'
import './course-presentation.css'
import { useState } from 'react'
import type { CourseProject, Enrollment, ProjectMemberSummary } from './courseWorkspaceTypes'

export function CourseProjectAdministration({ project, roster, members, unavailableStudentIds = [], isOnline, onSaveRoster, onArchive, onDelete, onActionError }: {
  project: CourseProject
  roster: Enrollment[]
  members: ProjectMemberSummary[]
  unavailableStudentIds?: string[]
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

  return <div data-ds-ui="" className="tw:mt-4 tw:border-t tw:pt-4">
    {!isOnline && <p className="tw:mb-2 tw:text-sm tw:text-muted-foreground">Reconnect to manage project members or lifecycle.</p>}
    <div className="tw:flex tw:flex-wrap tw:gap-2">
      {project.project_type === 'group' && <UiButton variant="outline" type="button" className="tw:text-sm" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={toggleEditor}>Manage Group</UiButton>}
      <UiButton variant="outline" type="button" className="tw:text-sm tw:border tw:rounded-md tw:px-3 tw:py-2" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => void runLifecycleAction(() => onArchive(project.id, !project.archived_at))}>{project.archived_at ? 'Restore Project' : 'Archive Project'}</UiButton>
      <UiButton variant="outline" type="button" className="tw:text-sm tw:text-destructive" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => void runLifecycleAction(() => onDelete(project.id))}>Delete Project</UiButton>
    </div>
    {!open && error && <p role="alert" className="tw:text-destructive tw:text-sm tw:mt-2 tw:mb-0">{error}</p>}
    {open && <div className="tw:mt-4 tw:rounded-lg tw:border tw:p-4">
      <p className="tw:text-sm tw:font-semibold">Enrolled students</p>
      {roster.map(enrollment => <label key={enrollment.student_id} className="tw:flex tw:min-h-11 tw:items-center tw:gap-2"><input className="ds-native-check tw:shrink-0" type="checkbox" disabled={!isOnline || busy || (unavailableStudentIds.includes(enrollment.student_id) && !initialMemberIds.includes(enrollment.student_id))} checked={memberIds.includes(enrollment.student_id)} onChange={() => toggle(enrollment.student_id)} />{enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'}{unavailableStudentIds.includes(enrollment.student_id) && ' (in another active group)'}</label>)}
      <label className="tw:mt-4 tw:block">Group Leader<UiSelect className="" aria-label="Group Leader" disabled={!isOnline} value={leaderId} onChange={event => { setLeaderId(event.target.value); setError(null) }}>
        <option value="">Select Group Leader</option>
        {roster.filter(enrollment => memberIds.includes(enrollment.student_id)).map(enrollment => <option key={enrollment.student_id} value={enrollment.student_id}>{enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'}</option>)}
      </UiSelect></label>
      {error && <p role="alert" className="tw:text-destructive tw:text-sm tw:mt-2 tw:mb-0">{error}</p>}
      <UiButton variant="outline" type="button" className="tw:text-sm tw:mt-4" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => void save()}>Save Group</UiButton>
    </div>}
  </div>
}
