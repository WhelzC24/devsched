// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ list: vi.fn(), sources: vi.fn(), save: vi.fn(), remove: vi.fn(), import: vi.fn(), activation: vi.fn() }))
vi.mock('./courseRosterService', () => ({ listCourseRoster: mock.list, listRosterSourceCourses: mock.sources, saveCourseRosterEntry: mock.save, removeCourseRosterEntry: mock.remove, importCourseRoster: mock.import, requestCourseActivation: mock.activation }))
import { CourseRosterManager } from './CourseRosterManager'
afterEach(cleanup)
const row = { id: 'entry', section_id: 'source', email: 'student@bisu.edu.ph', full_name: 'Student One', student_id: '123456', created_at: '' }
beforeEach(() => {
  vi.clearAllMocks(); mock.list.mockResolvedValue([]); mock.sources.mockResolvedValue([{ id: 'source', name: 'Existing course' }]); mock.save.mockResolvedValue(row); mock.import.mockResolvedValue({ added: 1, skipped: 0 })
})
const show = (online = true) => render(<CourseRosterManager courseId="destination" active online={online} />)
it('briefly replaces only the selected activation button for an existing account', async () => {
  const other = { ...row, id: 'other', email: 'other@bisu.edu.ph' }
  mock.list.mockResolvedValue([row, other]); mock.activation.mockResolvedValue({ status: 'existing-account' })
  show()
  const button = await screen.findByRole('button', { name: 'Send activation link to student@bisu.edu.ph' })
  vi.useFakeTimers()
  try {
    await act(async () => { fireEvent.click(button) })
    expect(button.textContent).toBe('Already has an account')
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByRole('button', { name: 'Send activation link to other@bisu.edu.ph' })).toBeTruthy()
    fireEvent.click(button)
    expect(mock.activation).toHaveBeenCalledExactlyOnceWith('destination', 'entry', expect.any(String))
    await act(async () => { vi.advanceTimersByTime(4000) })
    expect(button.textContent).toBe('Send activation link')
    expect(button.hasAttribute('aria-disabled')).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})
it('shows persistent failure and Retry instead of pretending the roster is empty', async () => {
  mock.list.mockRejectedValueOnce(new Error('Roster unavailable'))
  show()
  expect((await screen.findByRole('alert')).textContent).toContain('Roster unavailable')
  expect(screen.queryByText('No approved students yet.')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Retry roster' }))
  await screen.findByText('No approved students yet.')
})
it('adds an approved identity without claiming to enroll the student', async () => {
  show(); await screen.findByText('No approved students yet.')
  fireEvent.change(screen.getByLabelText('BISU email'), { target: { value: row.email } })
  fireEvent.change(screen.getByLabelText('Student name'), { target: { value: row.full_name } })
  fireEvent.click(screen.getByRole('button', { name: 'Approve student' }))
  await waitFor(() => expect(mock.save).toHaveBeenCalledWith('destination', expect.objectContaining({ email: row.email, fullName: row.full_name })))
  expect(screen.getByText(/Approval allows joining/)).toBeTruthy()
})
it('previews selected source students and retains operation identity after an ambiguous failure', async () => {
  mock.list.mockImplementation((id: string) => Promise.resolve(id === 'source' ? [row] : []))
  mock.import.mockRejectedValueOnce(new Error('Response lost')).mockResolvedValueOnce({ added: 1, skipped: 0 })
  show(); await screen.findByText('No approved students yet.')
  fireEvent.change(screen.getByLabelText('Import from course'), { target: { value: 'source' } })
  fireEvent.click(await screen.findByLabelText('Select Student One'))
  fireEvent.click(screen.getByRole('button', { name: 'Import 1 selected student' }))
  await screen.findByText('Response lost')
  fireEvent.click(screen.getByRole('button', { name: 'Import 1 selected student' }))
  await waitFor(() => expect(mock.import).toHaveBeenCalledTimes(2))
  expect(mock.import.mock.calls[0][0]).toEqual(mock.import.mock.calls[1][0])
})
it('keeps mutations disabled while offline', () => {
  show(false)
  expect((screen.getByRole('button', { name: 'Approve student' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/Connect to manage/)).toBeTruthy()
  expect(mock.list).not.toHaveBeenCalled()
  expect((screen.getByLabelText('BISU email') as HTMLInputElement).disabled).toBe(true)
})

it('ignores a delayed roster from the previously selected source', async () => {
  let resolveFirst!: (rows: typeof row[]) => void
  mock.sources.mockResolvedValue([{ id: 'source', name: 'Existing course' }, { id: 'second', name: 'Second course' }])
  mock.list.mockImplementation((id: string) => id === 'source' ? new Promise(resolve => { resolveFirst = resolve }) : Promise.resolve(id === 'second' ? [{ ...row, id: 'second-entry', full_name: 'Second Student' }] : []))
  show(); await screen.findByText('No approved students yet.')
  fireEvent.change(screen.getByLabelText('Import from course'), { target: { value: 'source' } })
  fireEvent.change(screen.getByLabelText('Import from course'), { target: { value: 'second' } })
  await screen.findByLabelText('Select Second Student')
  resolveFirst([row])
  await waitFor(() => expect(screen.queryByLabelText('Select Student One')).toBeNull())
})
it('loads only after the People section is visited', async () => {
  const view = render(<CourseRosterManager courseId="destination" active={false} online />)
  expect(mock.list).not.toHaveBeenCalled()
  view.rerender(<CourseRosterManager courseId="destination" active online />)
  await screen.findByText('No approved students yet.')
})
