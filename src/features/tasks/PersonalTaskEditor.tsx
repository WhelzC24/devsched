import { useState } from 'react'
import type { Task, TaskPriority, TaskUpdateInput } from '../../hooks/useTasks'
import { Modal } from '../../components/base/modal/modal'

function dateField(value: string | null) {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
}

export function PersonalTaskEditor({ task, onSave, onDelete, onClose }: {
  task: Task
  onSave: (id: string, updates: TaskUpdateInput) => Promise<unknown>
  onDelete: (id: string) => Promise<void>
  onClose: () => void
}) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [priority, setPriority] = useState(task.priority)
  const [dueDate, setDueDate] = useState(dateField(task.due_date))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!title.trim()) { setError('Task title is required'); return }
    setBusy(true); setError(null)
    try {
      // Preserve the original instant unless the calendar date was deliberately changed.
      const due = dueDate === dateField(task.due_date) ? task.due_date : dueDate ? `${dueDate}T23:59:59+08:00` : null
      await onSave(task.id, { title: title.trim(), description: description.trim() || null, priority, due_date: due })
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save task') }
    finally { setBusy(false) }
  }

  async function remove() {
    if (busy) return
    setBusy(true); setError(null)
    try { await onDelete(task.id); onClose() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not delete task') }
    finally { setBusy(false) }
  }

  return <Modal isOpen onClose={() => { if (!busy) onClose() }} ariaLabelledBy="edit-personal-task-title" maxWidth={512}>
    <h2 id="edit-personal-task-title" className="fs-4 mb-4">Edit personal task</h2>
    <form onSubmit={save} className="d-flex flex-column gap-3">
      <label>Title<input className="form-control" value={title} onChange={e => setTitle(e.target.value)} disabled={busy} /></label>
      <label>Description<textarea className="form-control" rows={3} value={description} onChange={e => setDescription(e.target.value)} disabled={busy} /></label>
      <label>Priority<select className="form-select" value={priority} onChange={e => setPriority(e.target.value as TaskPriority)} disabled={busy}>
        <option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
      </select></label>
      <label>Due date<input type="date" className="form-control" value={dueDate} onChange={e => setDueDate(e.target.value)} disabled={busy} /></label>
      {error && <p role="alert" className="text-danger mb-0">{error}</p>}
      {confirmDelete ? <div className="border rounded p-3">
        <p>Delete "{task.title}" permanently?</p>
        <button type="button" className="btn btn-danger me-2" disabled={busy} onClick={() => void remove()}>Confirm delete</button>
        <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Keep task</button>
      </div> : <button type="button" className="btn btn-outline-danger align-self-start" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete task</button>}
      <div className="d-flex gap-2 justify-content-end">
        <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy || confirmDelete}>{busy ? 'Saving...' : 'Save changes'}</button>
      </div>
    </form>
  </Modal>
}
