// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
vi.mock('./assignmentFileService', () => ({ uploadAssignmentFile: vi.fn(), getAssignmentDownload: vi.fn() }))
import AssignmentSubmissionEditor from './AssignmentSubmissionEditor'
import { uploadAssignmentFile } from './assignmentFileService'
afterEach(() => { cleanup(); vi.clearAllMocks() })
it('submits written work and keeps a stable retry operation after response loss', async () => {
  const submit = vi.fn().mockRejectedValueOnce(new Error('Connection lost')).mockResolvedValue(undefined)
  render(<AssignmentSubmissionEditor taskId="task" online onSubmit={submit} />)
  fireEvent.change(screen.getByLabelText('Assignment submission'), { target: { value: 'Answer' } })
  fireEvent.click(screen.getByRole('button', { name: 'Submit work' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Connection lost')
  fireEvent.click(screen.getByRole('button', { name: 'Submit work' }))
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(2))
  expect(submit.mock.calls[0][0].operationId).toBe(submit.mock.calls[1][0].operationId)
})
it('supports file-only submissions after a successful private upload', async () => {
  vi.mocked(uploadAssignmentFile).mockResolvedValue({ id: 'file', task_id: 'task', student_id: 'student', submission_id: null, storage_path: 'opaque', original_name: 'work.pdf', size_bytes: 4, content_type: 'application/pdf' })
  const submit = vi.fn().mockResolvedValue(undefined)
  render(<AssignmentSubmissionEditor taskId="task" online onSubmit={submit} />)
  fireEvent.change(screen.getByLabelText('Attach files'), { target: { files: [new File(['test'], 'work.pdf', { type: 'application/pdf' })] } })
  fireEvent.click(screen.getByRole('button', { name: 'Submit work' }))
  await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({ content: '', attachmentIds: ['file'] })))
})
it('prevents offline submission', () => {
  render(<AssignmentSubmissionEditor taskId="task" online={false} onSubmit={vi.fn()} />)
  expect((screen.getByRole('button', { name: 'Submit work' }) as HTMLButtonElement).disabled).toBe(true)
})
it('preserves a draft and its original revision when a newer submission arrives', async () => {
  const initial = { id: 'submission', task_id: 'task', student_id: 'student', content: 'Original', attachment_url: null, status: 'submitted' as const, grade: null, feedback: null, submitted_at: '', updated_at: '2026-10-25T00:00:00Z', profiles: null }
  const submit = vi.fn().mockResolvedValue(undefined)
  const view = render(<AssignmentSubmissionEditor taskId="task" online initial={initial} onSubmit={submit} />)
  fireEvent.change(screen.getByLabelText('Assignment submission'), { target: { value: 'My unsent revision' } })
  view.rerender(<AssignmentSubmissionEditor taskId="task" online initial={{ ...initial, content: 'Other session', updated_at: '2026-10-25T01:00:00Z' }} onSubmit={submit} />)
  expect((screen.getByLabelText('Assignment submission') as HTMLTextAreaElement).value).toBe('My unsent revision')
  expect(screen.getByRole('button', { name: 'Reload latest and discard draft' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Submit work' }))
  await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({ expectedUpdatedAt: initial.updated_at })))
})
