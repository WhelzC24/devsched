// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ rpc: vi.fn(), success: vi.fn(), error: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: mock.rpc } }))
vi.mock('sonner', () => ({ toast: { success: mock.success, error: mock.error } }))
vi.mock('../../components/base/modal/modal', () => ({ Modal: ({ isOpen, children }: { isOpen: boolean; children: React.ReactNode }) => isOpen ? <div role="dialog">{children}</div> : null }))
import { ClassCodeCopy, CourseManagement } from './CourseManagement'
const course = { id: 'course', name: 'Algorithms', year_level: '3rd Year', section: 'Block A', archived_at: null, management_revision: 2 }
afterEach(() => { cleanup(); vi.resetAllMocks() })

it('preserves an edit draft and its original revision after a stale save', async () => {
  mock.rpc.mockResolvedValue({ error: { message: 'Course changed. Refresh before trying again.' } })
  const changed = vi.fn()
  const view = render(<CourseManagement course={course} online onChanged={changed} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit Course' }))
  fireEvent.change(screen.getByLabelText('Course name'), { target: { value: 'New name' } })
  view.rerender(<CourseManagement course={{ ...course, management_revision: 3 }} online onChanged={changed} />)
  fireEvent.click(screen.getByRole('button', { name: 'Save Course' }))
  await screen.findByText('Course changed. Refresh before trying again.')
  expect((screen.getByLabelText('Course name') as HTMLInputElement).value).toBe('New name')
  expect(mock.rpc).toHaveBeenCalledWith('manage_course', expect.objectContaining({ p_revision: 2, p_details: expect.objectContaining({ name: 'New name' }) }))
  expect(changed).not.toHaveBeenCalled()
})

it('requires the exact server-preview name before permanently deleting an archive', async () => {
  mock.rpc.mockImplementation(async (name: string) => name === 'course_deletion_preview'
    ? { data: { name: course.name, revision: 2, counts: { assignments: 1200, projects: 3 } }, error: null }
    : { data: { id: course.id, deleted: true, file_cleanup_queued: true }, error: null })
  const changed = vi.fn()
  render(<CourseManagement course={{ ...course, archived_at: '2026-10-26' }} online onChanged={changed} />)
  fireEvent.click(screen.getByRole('button', { name: 'Permanently Delete' }))
  await screen.findByText('1200')
  const confirm = screen.getByRole('button', { name: 'Delete Course Permanently' }) as HTMLButtonElement
  expect(confirm.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Type the course name'), { target: { value: 'algorithms' } })
  expect(confirm.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Type the course name'), { target: { value: course.name } })
  fireEvent.click(confirm)
  await waitFor(() => expect(changed).toHaveBeenCalledWith(expect.objectContaining({ deleted: true })))
})

it('disables online-only management while offline', () => {
  render(<CourseManagement course={course} online={false} onChanged={vi.fn()} />)
  expect((screen.getByRole('button', { name: 'Edit Course' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: 'Archive Course' }) as HTMLButtonElement).disabled).toBe(true)
})

it('reports clipboard failures without showing a false success', async () => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) } })
  render(<ClassCodeCopy code="ABC123" />)
  fireEvent.click(screen.getByRole('button', { name: /copy class code/i }))
  await waitFor(() => expect(mock.error).toHaveBeenCalled())
  expect(mock.success).not.toHaveBeenCalled()
})

it('copies the class code with the requested confirmation toast', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  render(<ClassCodeCopy code="ABC123" />)
  fireEvent.click(screen.getByRole('button', { name: /copy class code/i }))
  await waitFor(() => expect(mock.success).toHaveBeenCalledWith('Class code copied to clipboard.'))
  expect(writeText).toHaveBeenCalledWith('ABC123')
})
