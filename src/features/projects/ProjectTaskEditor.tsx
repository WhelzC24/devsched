import { useState } from 'react'
import { Modal } from '../../components/base/modal/modal'
import type { ProjectMember, ProjectTask } from './projectWorkspaceTypes'

export type ProjectTaskUpdate = Pick<ProjectTask, 'title' | 'description' | 'priority' | 'due_date' | 'assigned_to'>

export function ProjectTaskEditor({ task, members, onSave, onDelete, onClose }: {
  task: ProjectTask
  members: ProjectMember[]
  onSave: (taskId: string, updates: ProjectTaskUpdate) => Promise<void>
  onDelete: (taskId: string) => Promise<void>
  onClose: () => void
}) {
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
    if (!title.trim() || busy) return
    setBusy(true); setError(null)
    try {
      await onSave(task.id, {
        title: title.trim(), description: description.trim() || null, priority,
        due_date: dueDate || null, assigned_to: assignedTo || null,
      })
      onClose()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Task was not saved') }
    finally { setBusy(false) }
  }

  async function remove() {
    setBusy(true); setError(null)
    try { await onDelete(task.id); onClose() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Task was not deleted') }
    finally { setBusy(false) }
  }

  return <Modal isOpen onClose={onClose} ariaLabelledBy="edit-project-task-title" maxWidth={560}>
    <h2 id="edit-project-task-title" className="fs-4 mb-4">Edit project task</h2>
    <form className="d-flex flex-column gap-3" onSubmit={save}>
      <p className="mb-0 small text-body-secondary">Changes save locally while offline and sync when you reconnect.</p>
      <label>Title<input className="form-control" value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Description<textarea className="form-control" value={description} onChange={event => setDescription(event.target.value)} /></label>
      <label>Priority<select className="form-select" value={priority} onChange={event => setPriority(event.target.value as ProjectTask['priority'])}>
        <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
      </select></label>
      <label>Due date<input className="form-control" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></label>
      <label>Assignee<select className="form-select" value={assignedTo} onChange={event => setAssignedTo(event.target.value)}>
        <option value="">Unassigned</option>
        {members.map(member => <option key={member.user_id} value={member.user_id}>{member.profiles?.full_name || member.profiles?.email || 'Student'}</option>)}
      </select></label>
      {error && <p role="alert" className="text-danger mb-0">{error}</p>}
      {confirmDelete ? <div><p>Delete "{task.title}" permanently?</p><button type="button" className="btn btn-danger" disabled={busy} onClick={() => void remove()}>Confirm delete</button></div>
        : <button type="button" className="btn btn-outline-danger align-self-start" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete task</button>}
      <div className="d-flex justify-content-end gap-2"><button type="button" className="btn btn-outline-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={busy || confirmDelete}>Save task</button></div>
    </form>
  </Modal>
}
