// @vitest-environment jsdom
import { cleanup, fireEvent, render as renderUi, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ProjectAnnouncement } from './projectWorkspaceTypes'

const mock = vi.hoisted(() => ({ user: { id: 'teacher' }, insert: vi.fn(), update: vi.fn(), remove: vi.fn() }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: () => ({
  insert: (value: unknown) => { mock.insert(value); return Promise.resolve({ error: null }) },
  update: (value: unknown) => { mock.update(value); return { eq: (key: string, value: string) => { mock.update(key, value); return Promise.resolve({ error: null }) } } },
  delete: () => ({ eq: (key: string, value: string) => { mock.remove(key, value); return Promise.resolve({ error: null }) } }),
}) } }))
import { ProjectAnnouncements } from './ProjectAnnouncements'
const render = (ui: ReactNode) => renderUi(ui, { wrapper: MemoryRouter })

afterEach(() => { cleanup(); vi.clearAllMocks(); mock.user = { id: 'teacher' } })
const announcements = [{ id: 'a1', project_id: 'p1', title: 'Checkpoint', body: 'Bring the build', created_at: '2026-09-20', updated_at: '2026-09-20', author_id: 'teacher', profiles: { id: 'teacher', full_name: 'Teacher', email: null } }] satisfies ProjectAnnouncement[]

it('publishes a scoped announcement and refreshes', async () => {
  const onRefresh = vi.fn(async () => undefined)
  render(<ProjectAnnouncements projectId="p1" announcements={[]} canPublish onRefresh={onRefresh} />)
  fireEvent.change(screen.getByLabelText('Announcement title'), { target: { value: 'Milestone' } })
  fireEvent.change(screen.getByLabelText('Announcement body'), { target: { value: 'Submit Friday' } })
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
  await waitFor(() => expect(mock.insert).toHaveBeenCalledWith({ id: expect.any(String), project_id: 'p1', author_id: 'teacher', title: 'Milestone', body: 'Submit Friday' }))
  expect(onRefresh).toHaveBeenCalled()
})

it('retains saved confirmation and retries viewing instead of publishing twice when refresh fails', async () => {
  const onRefresh = vi.fn().mockRejectedValueOnce(new Error('Refresh unavailable')).mockResolvedValue(undefined)
  render(<ProjectAnnouncements projectId="p1" announcements={[]} canPublish onRefresh={onRefresh} />)
  fireEvent.change(screen.getByLabelText('Announcement title'), { target: { value: 'Saved notice' } })
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
  expect((await screen.findByRole('alert')).textContent).toMatch(/published.*refresh/i)
  expect((screen.getByRole('button', { name: 'Publish' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Retry refresh' }))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(mock.insert).toHaveBeenCalledTimes(1)
})

it('shows students the list without publishing or comment controls', () => {
  mock.user = { id: 'student' }
  render(<ProjectAnnouncements projectId="p1" announcements={announcements} canPublish={false} onRefresh={vi.fn()} />)
  expect(screen.getByText('Checkpoint')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull()
  expect(screen.queryByRole('textbox', { name: /comment/i })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Edit announcement' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Delete announcement' })).toBeNull()
})

it('updates title and body and deletes only an authored announcement', async () => {
  const onRefresh = vi.fn(async () => undefined)
  render(<ProjectAnnouncements projectId="p1" announcements={announcements} canPublish onRefresh={onRefresh} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit announcement' }))
  fireEvent.change(screen.getByLabelText('Edit announcement title'), { target: { value: 'Revised' } })
  fireEvent.change(screen.getByLabelText('Edit announcement body'), { target: { value: 'New details' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save announcement' }))
  await waitFor(() => expect(mock.update).toHaveBeenCalledWith({ title: 'Revised', body: 'New details' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Delete announcement' }))
  await waitFor(() => expect(mock.remove).toHaveBeenCalledWith('id', 'a1'))
  expect(onRefresh).toHaveBeenCalledTimes(2)
})

it('keeps project announcement mutations unavailable while offline', () => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  render(<ProjectAnnouncements projectId="p1" announcements={announcements} canPublish onRefresh={vi.fn()} />)

  expect(screen.getByText('Reconnect to publish, edit, or delete project announcements.')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Announcement title'), { target: { value: 'Saved later' } })
  expect((screen.getByRole('button', { name: 'Publish' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: 'Edit announcement' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: 'Delete announcement' }) as HTMLButtonElement).disabled).toBe(true)
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
})
