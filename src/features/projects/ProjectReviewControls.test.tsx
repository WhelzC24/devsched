// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ online: true, review: vi.fn(), history: vi.fn() }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('./projectReviewService', () => ({ reviewCourseProject: mock.review, loadProjectReviewHistory: mock.history }))
import { ProjectReviewControls } from './ProjectReviewControls'
const project = { id: 'project', submission_state: 'submitted' as const, submission_revision: 1 }
const show = (canReview = true) => render(<ProjectReviewControls accountId="teacher" project={project} canReview={canReview} onReviewed={vi.fn()} onRefresh={vi.fn()} />)
beforeEach(() => { vi.clearAllMocks(); mock.online = true; mock.review.mockResolvedValue({ project_id: 'project', submission_revision: 2, review_outcome: 'accepted' }); mock.history.mockResolvedValue([]) })
afterEach(cleanup)
it('retains an ambiguous request identity for the same feedback and allows retry', async () => {
  mock.review.mockRejectedValueOnce(new Error('Response lost'))
  show(); fireEvent.click(screen.getByRole('button', { name: 'Accept project' }))
  fireEvent.change(screen.getByLabelText('Project feedback'), { target: { value: 'Accepted' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save acceptance' }))
  await screen.findByText('Response lost')
  fireEvent.click(screen.getByRole('button', { name: 'Save acceptance' }))
  await waitFor(() => expect(mock.review).toHaveBeenCalledTimes(2))
  expect(mock.review.mock.calls[0][0]).toEqual(mock.review.mock.calls[1][0])
})
it('keeps student review outcomes visible without assessment controls', () => {
  show(false)
  expect(screen.getByText('Awaiting instructor review')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Accept project' })).toBeNull()
})
it('does not offer an offline review mutation', () => {
  mock.online = false; show()
  expect((screen.getByRole('button', { name: 'Accept project' }) as HTMLButtonElement).disabled).toBe(true)
  expect(mock.review).not.toHaveBeenCalled()
})
it('preserves a draft but blocks it after a newer submission revision arrives', () => {
  const view = show()
  fireEvent.click(screen.getByRole('button', { name: 'Return for revision' }))
  fireEvent.change(screen.getByLabelText('Project feedback'), { target: { value: 'Keep this draft' } })
  view.rerender(<ProjectReviewControls accountId="teacher" project={{ ...project, submission_revision: 2, submission_state: 'in_progress' }} canReview onReviewed={vi.fn()} onRefresh={vi.fn()} />)
  expect((screen.getByLabelText('Project feedback') as HTMLTextAreaElement).value).toBe('Keep this draft')
  expect((screen.getByRole('button', { name: 'Return project' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/submission changed/i)).toBeTruthy()
})
