import { Select as UiSelect } from '@/components/base/select/select'
import { Textarea as UiTextarea } from '@/components/ui/textarea'
import { Input as UiInput } from '@/components/ui/input'
import './course-presentation.css'
import { useState } from 'react'
import type { CourseTask } from './courseWorkspaceTypes'
import type { AssignmentUpdate } from './courseworkService'
import { Button } from '@/components/base/buttons/button'

type Props = {
  assignment: CourseTask
  online: boolean
  onSave: (input: AssignmentUpdate) => Promise<unknown>
  onCancel: () => void
  onReload?: () => void
}

export default function AssignmentEditor({ assignment, online, onSave, onCancel, onReload }: Props) {
  const [base] = useState(assignment)
  const [title, setTitle] = useState(assignment.title)
  const [description, setDescription] = useState(assignment.description ?? '')
  const [priority, setPriority] = useState(assignment.priority ?? 'medium')
  // datetime-local displays the user's local time without silently changing an unchanged deadline.
  const originalDue = base.due_date ? new Date(base.due_date) : null
  const localDue = originalDue ? new Date(originalDue.getTime() - originalDue.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''
  const [due, setDue] = useState(localDue)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const prefix = `assignment-edit-${assignment.id}`
  return <form data-ds-ui="" className="tw:mt-4 tw:flex tw:flex-col tw:gap-2" aria-label="Edit assignment" onSubmit={async event => {
    event.preventDefault()
    if (!online || saving || !title.trim() || !base.updated_at) return
    setSaving(true)
    setError('')
    try {
      await onSave({ id: base.id, expectedUpdatedAt: base.updated_at, title: title.trim(), description: description.trim(), priority, dueDate: due === localDue ? base.due_date : due ? new Date(due).toISOString() : null })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Instructions were not saved. Please retry.') }
    finally { setSaving(false) }
  }}>
    <label htmlFor={`${prefix}-title`}>Assignment title</label>
    <UiInput id={`${prefix}-title`} className="" value={title} onChange={e => setTitle(e.target.value)} disabled={saving} />
    <label htmlFor={`${prefix}-instructions`}>Assignment instructions</label>
    <UiTextarea id={`${prefix}-instructions`} className="" rows={4} value={description} onChange={e => setDescription(e.target.value)} disabled={saving} />
    <label htmlFor={`${prefix}-due`}>Assignment deadline</label>
    <UiInput id={`${prefix}-due`} className="" type="datetime-local" value={due} onChange={e => setDue(e.target.value)} disabled={saving} />
    <label htmlFor={`${prefix}-priority`}>Assignment priority</label>
    <UiSelect id={`${prefix}-priority`} className="" value={priority} onChange={e => setPriority(e.target.value)} disabled={saving}>
      {['low', 'medium', 'high', 'critical'].map(value => <option key={value} value={value}>{value}</option>)}
    </UiSelect>
    {!online && <p role="status">Connect to the internet to save instructions.</p>}
    {error && <div role="alert">{error}{onReload && <Button color="secondary" size="sm" onClick={onReload}>Reload latest</Button>}</div>}
    <div className="tw:flex tw:flex-wrap tw:gap-2">
      <Button type="submit" size="sm" isLoading={saving} isDisabled={!online || saving || !title.trim() || !assignment.updated_at}>Save instructions</Button>
      <Button color="secondary" size="sm" onClick={onCancel} isDisabled={saving}>Cancel</Button>
    </div>
  </form>
}
