import { useState } from 'react'
import type { Task, TaskPriority, TaskStatus, TaskUpdateInput } from '../../hooks/useTasks'
import { Modal } from '../../components/base/modal/modal'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/base/select/select'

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
  const [status, setStatus] = useState(task.status)
  const [initialStatus] = useState(task.status)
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
      const due = dueDate === dateField(task.due_date) ? task.due_date : dueDate ? `${dueDate}T23:59:59+08:00` : null
      await onSave(task.id, { title: title.trim(), description: description.trim() || null, priority, due_date: due,
        ...(status !== initialStatus ? { status } : {}),
      })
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
    <h2 id="edit-personal-task-title" className="tw:mb-6 tw:text-xl tw:font-semibold">Edit personal task</h2>
    <form onSubmit={save} className="tw:flex tw:flex-col tw:gap-4">
      <div className="tw:space-y-2"><Label htmlFor="personal-task-title">Title</Label><Input id="personal-task-title" value={title} onChange={e => setTitle(e.target.value)} disabled={busy} /></div>
      <div className="tw:space-y-2"><Label htmlFor="personal-task-description">Description</Label><Textarea id="personal-task-description" rows={3} value={description} onChange={e => setDescription(e.target.value)} disabled={busy} /></div>
      <div className="tw:grid tw:gap-4 tw:sm:grid-cols-2">
        <Select label="Priority" value={priority} onChange={e => setPriority(e.target.value as TaskPriority)} disabled={busy}>
          <option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
        </Select>
        <Select label="Status" value={status} onChange={e => setStatus(e.target.value as TaskStatus)} disabled={busy}>
          <option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="under_review">Under Review</option><option value="completed">Completed</option>
        </Select>
      </div>
      <div className="tw:space-y-2"><Label htmlFor="personal-task-due">Due date</Label><Input id="personal-task-due" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} disabled={busy} /></div>
      {error && <p role="alert" className="tw:text-sm tw:text-destructive">{error}</p>}
      {confirmDelete ? <div className="tw:space-y-3 tw:rounded-lg tw:border tw:p-4">
        <p className="tw:text-sm">Delete "{task.title}" permanently?</p>
        <div className="tw:flex tw:flex-wrap tw:gap-2">
          <Button variant="destructive" disabled={busy} onClick={() => void remove()}>Confirm delete</Button>
          <Button variant="outline" disabled={busy} onClick={() => setConfirmDelete(false)}>Keep task</Button>
        </div>
      </div> : <Button variant="outline" className="tw:self-start tw:text-destructive" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete task</Button>}
      <div className="tw:flex tw:flex-wrap tw:justify-end tw:gap-2 tw:border-t tw:pt-4">
        <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy || confirmDelete}>{busy ? 'Saving...' : 'Save changes'}</Button>
      </div>
    </form>
  </Modal>
}
