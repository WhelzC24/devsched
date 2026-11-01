// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ upload: vi.fn(), save: vi.fn() }))
vi.mock('./assignmentFileService', () => ({ uploadInstructionFile: mock.upload, saveInstructionFiles: mock.save }))
import AssignmentInstructionFiles from './AssignmentInstructionFiles'
const assignment = { id: 'assignment', updated_at: '2026-10-26T01:00:00Z' }
const file = { id: 'file', task_id: 'assignment', student_id: 'teacher', submission_id: null, storage_path: 'opaque', original_name: 'guide.pdf', content_type: 'application/pdf', size_bytes: 8 }
afterEach(() => { cleanup(); vi.resetAllMocks() })

it('retries an uncertain save with the same operation and avoids reuploading', async () => {
  mock.upload.mockResolvedValue(file)
  mock.save.mockRejectedValueOnce(new Error('Connection lost')).mockResolvedValueOnce({ updated_at: '2026-10-26T02:00:00Z' })
  const saved = vi.fn()
  render(<AssignmentInstructionFiles assignment={assignment} files={[]} online onSaved={saved} />)
  fireEvent.click(screen.getByRole('button', { name: 'Manage Activity Sheets' }))
  fireEvent.change(screen.getByLabelText('Activity sheets / templates'), { target: { files: [new File(['%PDF-1.4'], 'guide.pdf', { type: 'application/pdf' })] } })
  fireEvent.click(screen.getByRole('button', { name: 'Save Files' }))
  await screen.findByText('Connection lost')
  fireEvent.click(screen.getByRole('button', { name: 'Retry Save Files' }))
  await waitFor(() => expect(saved).toHaveBeenCalled())
  expect(mock.upload).toHaveBeenCalledTimes(1)
  expect(mock.save.mock.calls[1][0]).toEqual(mock.save.mock.calls[0][0])
})

it('removes a published file only after explicitly saving the selection', async () => {
  mock.save.mockResolvedValue({ updated_at: '2026-10-26T02:00:00Z' })
  render(<AssignmentInstructionFiles assignment={assignment} files={[file]} online onSaved={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Manage Activity Sheets' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove guide.pdf' }))
  expect(mock.save).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Save Files' }))
  await waitFor(() => expect(mock.save).toHaveBeenCalledWith(expect.objectContaining({ attachmentIds: [] })))
})

it('keeps selected files when a newer assignment revision arrives', () => {
  const saved = vi.fn()
  const view = render(<AssignmentInstructionFiles assignment={assignment} files={[]} online onSaved={saved} />)
  fireEvent.click(screen.getByRole('button', { name: 'Manage Activity Sheets' }))
  fireEvent.change(screen.getByLabelText('Activity sheets / templates'), { target: { files: [new File(['%PDF-1.4'], 'draft.pdf', { type: 'application/pdf' })] } })
  view.rerender(<AssignmentInstructionFiles assignment={{ ...assignment, updated_at: '2026-10-26T03:00:00Z' }} files={[]} online onSaved={saved} />)
  expect(screen.getByText(/newer assignment/i)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Remove draft.pdf' })).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Save Files' }) as HTMLButtonElement).disabled).toBe(true)
})

it('disables instructor uploads while offline', () => {
  render(<AssignmentInstructionFiles assignment={assignment} files={[]} online={false} onSaved={vi.fn()} />)
  expect((screen.getByRole('button', { name: 'Manage Activity Sheets' }) as HTMLButtonElement).disabled).toBe(true)
})

it('keeps an unsaved file selection when the course becomes read-only', () => {
  const saved = vi.fn()
  const view = render(<AssignmentInstructionFiles assignment={assignment} files={[]} online onSaved={saved} />)
  fireEvent.click(screen.getByRole('button', { name: 'Manage Activity Sheets' }))
  fireEvent.change(screen.getByLabelText('Activity sheets / templates'), { target: { files: [new File(['%PDF-1.4'], 'draft.pdf', { type: 'application/pdf' })] } })
  view.rerender(<AssignmentInstructionFiles assignment={assignment} files={[]} online readOnly onSaved={saved} />)
  expect(screen.getByText('draft.pdf')).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Save Files' }) as HTMLButtonElement).disabled).toBe(true)
})

it('keeps a long-name selection when the file picker is cancelled and the editor is hidden',()=>{
  render(<AssignmentInstructionFiles assignment={assignment} files={[]} online onSaved={vi.fn()} />)
  fireEvent.click(screen.getByRole('button',{name:'Manage Activity Sheets'}))
  const name='A_very_long_activity_sheet_name_'.repeat(5)+'.pdf'
  fireEvent.change(screen.getByLabelText('Activity sheets / templates'),{target:{files:[new File(['%PDF-1.4'],name,{type:'application/pdf'})]}})
  fireEvent.change(screen.getByLabelText('Activity sheets / templates'),{target:{files:[]}})
  fireEvent.click(screen.getByRole('button',{name:'Hide File Editor'}))
  fireEvent.click(screen.getByRole('button',{name:'Manage Activity Sheets'}))
  expect(screen.getByRole('button',{name:'Remove '+name})).toBeTruthy()
  expect(mock.upload).not.toHaveBeenCalled()
  expect(mock.save).not.toHaveBeenCalled()
})
