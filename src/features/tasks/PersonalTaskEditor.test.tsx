// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PersonalTaskEditor } from './PersonalTaskEditor'
import { canManagePersonalTask } from './personalTaskPermissions'
import type { Task } from '../../hooks/useTasks'

const task: Task = { id: 't', title: 'Read chapter', description: 'Notes', priority: 'high', due_date: '2026-09-15T15:59:00Z', status: 'todo', project_id: null, section_id: null, created_by: 'me', assigned_to: null, course: null, created_at: '', updated_at: '' }
HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
afterEach(cleanup)

it('limits management to the owner of a personal task', () => {
  expect(canManagePersonalTask(task, 'me')).toBe(true)
  expect(canManagePersonalTask(task, 'other')).toBe(false)
  expect(canManagePersonalTask({ ...task, section_id: 'course' }, 'me')).toBe(false)
  expect(canManagePersonalTask({ ...task, project_id: 'project' }, 'me')).toBe(false)
})

it('prefills fields, rejects blank titles, and preserves input after a failed save', async () => {
  const save = vi.fn().mockRejectedValue(new Error('Save unavailable'))
  const close = vi.fn()
  render(<PersonalTaskEditor task={task} onSave={save} onDelete={vi.fn()} onClose={close} />)
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe(task.title)
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  ' } })
  fireEvent.click(screen.getByText('Save changes'))
  expect(save).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Revised' } })
  fireEvent.click(screen.getByText('Save changes'))
  await screen.findByText('Save unavailable')
  expect(close).not.toHaveBeenCalled()
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Revised')
  expect(save).toHaveBeenCalledWith('t', expect.objectContaining({ title: 'Revised', due_date: task.due_date }))
})

it('requires confirmation and only closes after successful deletion', async () => {
  const remove = vi.fn().mockResolvedValue(undefined), close = vi.fn()
  render(<PersonalTaskEditor task={task} onSave={vi.fn()} onDelete={remove} onClose={close} />)
  fireEvent.click(screen.getByText('Delete task'))
  fireEvent.click(screen.getByText('Keep task'))
  expect(remove).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Delete task'))
  fireEvent.click(screen.getByText('Confirm delete'))
  await waitFor(() => expect(close).toHaveBeenCalledOnce())
  expect(remove).toHaveBeenCalledWith('t')
})

it('preserves a focused draft through a realtime rerender and offers status changes without dragging', async () => {
  const save = vi.fn().mockResolvedValue(undefined), close = vi.fn(), remove = vi.fn()
  const view = render(<PersonalTaskEditor task={task} onSave={save} onDelete={remove} onClose={close} />)
  const title = screen.getByLabelText('Title') as HTMLInputElement
  title.focus()
  fireEvent.change(title, { target: { value: 'Unsaved local draft' } })
  view.rerender(<PersonalTaskEditor task={{ ...task, title: 'Realtime server title' }} onSave={save} onDelete={remove} onClose={close} />)
  expect(title.value).toBe('Unsaved local draft')
  expect(document.activeElement).toBe(title)
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'in_progress' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(save).toHaveBeenCalledWith('t', expect.objectContaining({ title: 'Unsaved local draft', status: 'in_progress' })))
})
