// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ online: true, readiness: vi.fn(), pending: vi.fn(), transition: vi.fn() }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('./projectSubmissionService', () => ({ getProjectSubmissionReadiness: mock.readiness, hasPendingProjectTaskChanges: mock.pending, transitionProjectSubmission: mock.transition }))
import { ProjectSubmissionControls } from './ProjectSubmissionControls'
import type { ProjectSubmissionResult } from './projectWorkspaceTypes'
HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
const saved = { project_id: 'project', submission_state: 'submitted', submission_revision: 1, submitted_by: 'leader', submitted_at: '2026-10-25T08:00:00Z', completed_tasks: 3, cancelled_tasks: 2, open_tasks: 0, replayed: false, outcome: { id: 'event' } } as ProjectSubmissionResult
const props = () => ({ accountId: 'leader', project: { id: 'project', submission_state: 'in_progress' as const, submission_revision: 0, submitted_at: null, submitted_by: null }, canSubmit: true, canUnsubmit: false, onTransition: vi.fn() })
beforeEach(() => { mock.online = true; mock.pending.mockReset().mockResolvedValue(false); mock.readiness.mockReset().mockResolvedValue({ completed: 3, cancelled: 2, open: 0 }); mock.transition.mockReset().mockResolvedValue(saved) })
afterEach(cleanup)
async function openSubmit() {
  const trigger = screen.getByRole('button', { name: 'Submit Project' })
  await waitFor(() => expect((trigger as HTMLButtonElement).disabled).toBe(false))
  fireEvent.click(trigger)
  await screen.findByText('3 completed tasks')
}
it('requires confirmation with separate completed and cancelled counts before submitting', async () => {
  const input = props(); render(<ProjectSubmissionControls {...input} />)
  await openSubmit()
  expect(screen.getByText('2 cancelled tasks')).toBeTruthy()
  expect(mock.transition).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Submit' }))
  await waitFor(() => expect(input.onTransition).toHaveBeenCalledWith(saved))
  expect(mock.transition).toHaveBeenCalledWith('project', 'submit', 0, expect.any(String))
})
it('shows monitoring state without actions when the actor lacks student authority', () => {
  render(<ProjectSubmissionControls {...props()} canSubmit={false} canUnsubmit={false} />)
  expect(screen.queryByRole('button', { name: 'Submit Project' })).toBeNull()
  expect(screen.queryByRole('button', { name: /approve|mark complete/i })).toBeNull()
})
it('requires connectivity and does not enqueue an offline transition', async () => {
  mock.online = false
  render(<ProjectSubmissionControls {...props()} />)
  expect((screen.getByRole('button', { name: 'Submit Project' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/reconnect.*submit/i)).toBeTruthy()
  expect(mock.transition).not.toHaveBeenCalled()
})
it('ignores an older saved-change check after a newer sync has resolved it', async () => {
  let resolve!: (blocked: boolean) => void
  mock.pending.mockReturnValueOnce(new Promise<boolean>(done => { resolve = done })).mockResolvedValue(false)
  render(<ProjectSubmissionControls {...props()} />)
  await waitFor(() => expect(mock.pending).toHaveBeenCalledTimes(1))
  act(() => window.dispatchEvent(new Event('devsched-offline-sync-updated')))
  const trigger = screen.getByRole('button', { name: 'Submit Project' }) as HTMLButtonElement
  await waitFor(() => expect(trigger.disabled).toBe(false))
  await act(async () => { resolve(true) })
  expect(trigger.disabled).toBe(false)
})
it('rechecks saved task changes if a deletion is queued after confirmation opens', async () => {
  render(<ProjectSubmissionControls {...props()} />)
  await openSubmit()
  mock.pending.mockResolvedValue(true)
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Submit' }))
  expect((await screen.findByRole('alert')).textContent).toMatch(/saved task changes|unsynced/i)
  expect(mock.transition).not.toHaveBeenCalled()
})
it('allows an online unsubmit even when project task changes need attention', async () => {
  mock.pending.mockResolvedValue(true)
  const input = props()
  render(<ProjectSubmissionControls {...input} project={{ ...input.project, submission_state: 'submitted', submission_revision: 1 }} canSubmit={false} canUnsubmit />)
  fireEvent.click(screen.getByRole('button', { name: 'Unsubmit Project' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm Unsubmit' }))
  await waitFor(() => expect(mock.transition).toHaveBeenCalledWith('project', 'unsubmit', 1, expect.any(String)))
})
it('retains the same operation identity after a lost response', async () => {
  mock.transition.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue(saved)
  render(<ProjectSubmissionControls {...props()} />)
  await openSubmit()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Submit' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Failed to fetch')
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Submit' }))
  await waitFor(() => expect(mock.transition).toHaveBeenCalledTimes(2))
  expect(mock.transition.mock.calls[1]).toEqual(mock.transition.mock.calls[0])
})
it('distinguishes a saved transition from a failed view refresh and keeps its retry identity', async () => {
  const input = props()
  input.onTransition.mockRejectedValueOnce(new Error('Refresh failed')).mockResolvedValue(undefined)
  render(<ProjectSubmissionControls {...input} />)
  await openSubmit()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Submit' }))
  expect((await screen.findByRole('alert')).textContent).toMatch(/saved.*view.*refresh/i)
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Submit' }))
  await waitFor(() => expect(input.onTransition).toHaveBeenCalledTimes(2))
  expect(mock.transition.mock.calls[1]).toEqual(mock.transition.mock.calls[0])
})
it('drops a late response after the account changes', async () => {
  let resolve!: (value: ProjectSubmissionResult) => void
  mock.transition.mockReturnValue(new Promise<ProjectSubmissionResult>(done => { resolve = done }))
  const input = props(); const view = render(<ProjectSubmissionControls {...input} />)
  await openSubmit()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Submit' }))
  await waitFor(() => expect(mock.transition).toHaveBeenCalledTimes(1))
  view.rerender(<ProjectSubmissionControls {...input} accountId="another-account" canSubmit={false} />)
  await act(async () => { resolve(saved) })
  expect(input.onTransition).not.toHaveBeenCalled()
})
it('does not overwrite a newer revision received while the request is running', async () => {
  let resolve!: (value: ProjectSubmissionResult) => void
  mock.transition.mockReturnValue(new Promise<ProjectSubmissionResult>(done => { resolve = done }))
  const input = props(); const view = render(<ProjectSubmissionControls {...input} />)
  await openSubmit()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Submit' }))
  await waitFor(() => expect(mock.transition).toHaveBeenCalledTimes(1))
  view.rerender(<ProjectSubmissionControls {...input} project={{ ...input.project, submission_revision: 2 }} />)
  await act(async () => { resolve(saved) })
  expect(input.onTransition).not.toHaveBeenCalled()
})
it('refuses cancelled-only work rather than treating it as completed', async () => {
  mock.readiness.mockResolvedValue({ completed: 0, cancelled: 2, open: 0 })
  render(<ProjectSubmissionControls {...props()} />)
  const trigger = screen.getByRole('button', { name: 'Submit Project' })
  await waitFor(() => expect((trigger as HTMLButtonElement).disabled).toBe(false))
  fireEvent.click(trigger)
  await screen.findByText('0 completed tasks')
  expect((screen.getByRole('button', { name: 'Confirm Submit' }) as HTMLButtonElement).disabled).toBe(true)
  expect(mock.transition).not.toHaveBeenCalled()
})
