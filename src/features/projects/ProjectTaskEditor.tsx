import './project-presentation.css'
import { Select as UiSelect } from '@/components/base/select/select'
import { Textarea as UiTextarea } from '@/components/ui/textarea'
import { Input as UiInput } from '@/components/ui/input'
import { Button as UiButton } from '@/components/ui/button'
import { useState, type RefObject } from 'react'
import { Modal } from '../../components/base/modal/modal'
import { projectTaskDeadlineFromDate } from './projectStatus'
import type { ProjectMember, ProjectTask } from './projectWorkspaceTypes'

export type ProjectTaskUpdate = Pick<ProjectTask, 'title' | 'description' | 'priority' | 'due_date' | 'assigned_to'>

export function ProjectTaskEditor({ task, members, onSave, onDelete, onClose, disabledReason, focusFallbackRef }: {
  task: ProjectTask
  members: ProjectMember[]
  onSave: (taskId: string, updates: ProjectTaskUpdate) => Promise<void>
  onDelete: (taskId: string) => Promise<void>
  onClose: () => void
  disabledReason?: string
  focusFallbackRef?: RefObject<HTMLElement | null>
}) {
  const prefix = `project-task-editor-${task.id}`
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [priority, setPriority] = useState(task.priority)
  const [dueDate, setDueDate] = useState(task.due_date?.slice(0, 10) ?? '')
  const [assignedTo, setAssignedTo] = useState(task.assigned_to ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim() || busy || disabledReason) return
    setBusy(true); setError(null)
    try {
      await onSave(task.id, {
        title: title.trim(), description: description.trim() || null, priority,
        due_date: dueDate === (task.due_date?.slice(0, 10) ?? '') ? task.due_date : projectTaskDeadlineFromDate(dueDate), assigned_to: assignedTo || null,
      })
      onClose()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Task was not saved') }
    finally { setBusy(false) }
  }

  async function remove() {
    if (disabledReason) return
    setBusy(true); setError(null)
    try { await onDelete(task.id); onClose() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Task was not deleted') }
    finally { setBusy(false) }
  }

  return <Modal isOpen onClose={onClose} ariaLabelledBy="edit-project-task-title" maxWidth={560} focusFallbackRef={focusFallbackRef}>
    <h2 id="edit-project-task-title" className="tw:text-2xl tw:mb-6">Edit project task</h2>
    <form className="tw:flex tw:flex-col tw:gap-4" onSubmit={save}>
      <p className="tw:mb-0 tw:text-sm tw:text-muted-foreground">Changes save locally while offline and sync when you reconnect.</p>
      {disabledReason && <p className="tw:mb-0 tw:text-sm tw:text-muted-foreground" role="alert">{disabledReason} Your edit draft is kept.</p>}
      <label htmlFor={`${prefix}-title`}>Title<UiInput id={`${prefix}-title`} className="" readOnly={Boolean(disabledReason)} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label htmlFor={`${prefix}-description`}>Description<UiTextarea id={`${prefix}-description`} className="" readOnly={Boolean(disabledReason)} value={description} onChange={event => setDescription(event.target.value)} /></label>
      <label htmlFor={`${prefix}-priority`}>Priority<UiSelect id={`${prefix}-priority`} className="" disabled={Boolean(disabledReason)} value={priority} onChange={event => setPriority(event.target.value as ProjectTask['priority'])}>
        <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
      </UiSelect></label>
      <label htmlFor={`${prefix}-due`}>Due date<UiInput id={`${prefix}-due`} className="" readOnly={Boolean(disabledReason)} type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></label>
      <label htmlFor={`${prefix}-assignee`}>Assignee<UiSelect id={`${prefix}-assignee`} className="" disabled={Boolean(disabledReason)} value={assignedTo} onChange={event => setAssignedTo(event.target.value)}>
        <option value="">Unassigned</option>
        {members.map(member => <option key={member.user_id} value={member.user_id}>{member.profiles?.full_name || member.profiles?.email || 'Student'}</option>)}
      </UiSelect></label>
      {error && <p role="alert" className="tw:text-destructive tw:mb-0">{error}</p>}
      {confirmDelete ? <div><p>Delete "{task.title}" permanently?</p><UiButton variant="destructive" type="button" className="" disabled={busy || Boolean(disabledReason)} onClick={() => void remove()}>Confirm delete</UiButton></div>
        : <UiButton variant="outline" type="button" className="tw:text-destructive tw:self-start" disabled={busy || Boolean(disabledReason)} onClick={() => setConfirmDelete(true)}>Delete task</UiButton>}
      <div className="tw:flex tw:justify-end tw:gap-2"><UiButton variant="outline" type="button" className="tw:border tw:rounded-md tw:px-3 tw:py-2" onClick={onClose}>Cancel</UiButton><UiButton variant="default" type="submit" className="" disabled={busy || confirmDelete || Boolean(disabledReason)}>Save task</UiButton></div>
    </form>
  </Modal>
}
