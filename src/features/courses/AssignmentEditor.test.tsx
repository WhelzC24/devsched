// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import AssignmentEditor from './AssignmentEditor'

afterEach(cleanup)
const assignment = { id: 'task', title: 'Original', description: 'Instructions', priority: 'high', due_date: null, updated_at: '2026-10-25T00:00:00Z', status: 'todo', assigned_to: null, created_by: 'teacher' }
it('prefills an assignment and submits its original revision with trimmed changes', async () => {
  const save = vi.fn().mockResolvedValue(undefined)
  render(<AssignmentEditor assignment={assignment} online onSave={save} onCancel={() => {}} />)
  fireEvent.change(screen.getByLabelText('Assignment title'), { target: { value: ' Revised ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save instructions' }))
  await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: 'task', expectedUpdatedAt: assignment.updated_at, title: 'Revised', description: 'Instructions' })))
})
it('keeps unsaved text and provides reload on a stale revision', async () => {
  const reload = vi.fn()
  render(<AssignmentEditor assignment={assignment} online onSave={async () => { throw new Error('Instructions changed. Reload before saving.') }} onCancel={() => {}} onReload={reload} />)
  fireEvent.change(screen.getByLabelText('Assignment instructions'), { target: { value: 'My changes' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save instructions' }))
  expect((await screen.findByRole('alert')).textContent).toMatch(/changed/)
  expect((screen.getByLabelText('Assignment instructions') as HTMLTextAreaElement).value).toBe('My changes')
  fireEvent.click(screen.getByRole('button', { name: 'Reload latest' }))
  expect(reload).toHaveBeenCalledOnce()
})
it('disables offline/blank submission and lets cancel discard the editor', () => {
  const cancel = vi.fn()
  render(<AssignmentEditor assignment={assignment} online={false} onSave={vi.fn()} onCancel={cancel} />)
  expect((screen.getByRole('button', { name: 'Save instructions' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(cancel).toHaveBeenCalledOnce()
})
it('does not silently adopt a newer realtime revision while the editor is open', async () => {
  const save = vi.fn().mockResolvedValue(undefined)
  const props = { online: true, onSave: save, onCancel: () => {} }
  const view = render(<AssignmentEditor {...props} assignment={assignment} />)
  view.rerender(<AssignmentEditor {...props} assignment={{ ...assignment, updated_at: '2026-10-25T01:00:00Z' }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Save instructions' }))
  await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ expectedUpdatedAt: assignment.updated_at })))
})
