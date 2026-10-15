// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ProjectComments } from './ProjectComments'
import type { ProjectComment } from './projectWorkspaceTypes'

afterEach(cleanup)
const comments = [{ id: 'c1', body: 'Existing note', created_at: '2026-09-20', updated_at: '2026-09-20', author_id: 'other', profiles: { id: 'other', full_name: 'Other Student', email: null } }] satisfies ProjectComment[]

it.each(['instructor', 'member'])('lets an authorized %s post without managing another author comment', async () => {
  const onCreate = vi.fn(async () => undefined)
  render(<ProjectComments comments={comments} currentUserId="viewer" canComment onCreate={onCreate} onUpdate={vi.fn()} onDelete={vi.fn()} />)
  expect(screen.queryByRole('button', { name: 'Edit comment' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Delete comment' })).toBeNull()
  fireEvent.change(screen.getByRole('textbox', { name: 'Project comment' }), { target: { value: 'New note' } })
  fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }))
  await waitFor(() => expect(onCreate).toHaveBeenCalledWith('New note'))
})

it('lets an author edit and delete only their own comment', async () => {
  const own = [{ ...comments[0], author_id: 'viewer' }]
  const onUpdate = vi.fn(async () => undefined)
  const onDelete = vi.fn(async () => undefined)
  render(<ProjectComments comments={own} currentUserId="viewer" canComment onCreate={vi.fn()} onUpdate={onUpdate} onDelete={onDelete} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit comment' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Edit project comment' }), { target: { value: 'Revised note' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save comment' }))
  await waitFor(() => expect(onUpdate).toHaveBeenCalledWith('c1', 'Revised note'))
  fireEvent.click(screen.getByRole('button', { name: 'Delete comment' }))
  await waitFor(() => expect(onDelete).toHaveBeenCalledWith('c1'))
})

it('refreshes authority after a rejected comment mutation', async () => {
  const onMutationError = vi.fn(async () => undefined)
  render(<ProjectComments comments={comments} currentUserId="viewer" canComment onCreate={vi.fn(async () => { throw new Error('Authority changed') })} onUpdate={vi.fn()} onDelete={vi.fn()} onMutationError={onMutationError} />)
  fireEvent.change(screen.getByRole('textbox', { name: 'Project comment' }), { target: { value: 'Rejected note' } })
  fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }))
  await waitFor(() => expect(onMutationError).toHaveBeenCalledOnce())
  expect((screen.getByRole('textbox', { name: 'Project comment' }) as HTMLTextAreaElement).value).toBe('Rejected note')
})

it('hides author mutation controls when comments are read-only', () => {
  render(<ProjectComments comments={[{ ...comments[0], author_id: 'viewer' }]} currentUserId="viewer" canComment={false} onCreate={vi.fn()} onUpdate={vi.fn()} onDelete={vi.fn()} />)
  expect(screen.queryByRole('button', { name: 'Edit comment' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Delete comment' })).toBeNull()
})

it('keeps project comment mutations available while offline', () => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  render(<ProjectComments comments={[{ ...comments[0], author_id: 'viewer' }]} currentUserId="viewer" canComment onCreate={vi.fn()} onUpdate={vi.fn()} onDelete={vi.fn()} />)

  expect(screen.getByText('Comments save locally while offline and sync when you reconnect.')).toBeTruthy()
  fireEvent.change(screen.getByRole('textbox', { name: 'Project comment' }), { target: { value: 'Saved later' } })
  expect((screen.getByRole('button', { name: 'Post Comment' }) as HTMLButtonElement).disabled).toBe(false)
  expect((screen.getByRole('button', { name: 'Edit comment' }) as HTMLButtonElement).disabled).toBe(false)
  expect((screen.getByRole('button', { name: 'Delete comment' }) as HTMLButtonElement).disabled).toBe(false)
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
})
