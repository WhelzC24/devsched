// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ chat: {} as Record<string, unknown>, reports: vi.fn(), message: vi.fn() }))
vi.mock('./useChatRoom', () => ({ useChatRoom: () => mock.chat }))
vi.mock('./chatService', () => ({ loadChatReports: mock.reports, loadOwnChatReports: mock.reports, loadChatMessage: mock.message }))
import { ChatWorkspace } from './ChatWorkspace'
HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
Element.prototype.scrollIntoView = vi.fn()
const message = { id: 'message', room_id: 'room', room_sequence: 1, author_id: 'student', body: 'Original discussion', reply_to_id: null, revision: 1, created_at: '2026-10-25T08:00:00Z', edited_at: null, deleted_at: null }
const props = { accountId: 'student', scope: { kind: 'course' as const, id: 'course' }, active: true }
beforeEach(() => {
  mock.chat = { room: { id: 'room' }, roomState: { unread_count: 1, badge_count: 1, can_moderate: false, writable: true, muted: false }, messages: [message], authors: new Map([['student', { full_name: 'QA Student' }]]), draft: '', loading: false, error: null, accessLost: false, online: true, busy: false, hasOlder: false, loadingOlder: false, sentMessageId: null, setDraft: vi.fn(), send: vi.fn().mockResolvedValue('message'), edit: vi.fn().mockResolvedValue(message), remove: vi.fn().mockResolvedValue(message), report: vi.fn().mockResolvedValue({ id: 'report' }), refresh: vi.fn(), acknowledge: vi.fn(), setMuted: vi.fn(), resolveReport: vi.fn() }
  mock.reports.mockReset().mockResolvedValue([])
  mock.message.mockReset().mockResolvedValue(message)
})
afterEach(cleanup)
it('keeps safety removal available to moderators in an archived read-only chat', async () => {
  mock.chat.roomState = { can_moderate: true, writable: false, unread_count: 0, muted: false }
  render(<ChatWorkspace {...props} />)
  const remove = screen.getByRole('button', { name: 'Delete message' }) as HTMLButtonElement
  expect(remove.disabled).toBe(false)
  expect((screen.getByRole('button', { name: 'Edit message' }) as HTMLButtonElement).disabled).toBe(true)
})
it('lets ordinary reporters read their own case status without exposing moderation', async () => {
  mock.reports.mockResolvedValue([{ id: 'case', status: 'reviewed', reason: 'My private report', created_at: '2026-10-25T08:00:00Z' }])
  render(<ChatWorkspace {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'My reports' }))
  expect(await screen.findByText('Reviewed')).toBeTruthy()
  expect(screen.getByText('My private report')).toBeTruthy()
  expect(mock.reports).toHaveBeenCalledWith('room', 'student', undefined)
  expect(screen.queryByRole('button', { name: 'Moderation' })).toBeNull()
})
it('distinguishes unavailable offline history from a successfully loaded empty room', () => {
  mock.chat = { ...mock.chat, messages: [], online: false, historyLoaded: false }
  render(<ChatWorkspace {...props} />)
  expect(screen.getByText('Reconnect to load chat history.')).toBeTruthy()
  expect(screen.queryByText('No messages yet. Start the discussion.')).toBeNull()
})
it('keeps course/group discussion separate from comments and exposes own actions', () => {
  render(<ChatWorkspace {...props} />)
  expect(screen.getByRole('heading', { name: 'Course chat' })).toBeTruthy()
  expect(screen.getByText('Original discussion')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Edit message' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Delete message' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Moderation' })).toBeNull()
  expect(mock.chat.acknowledge).not.toHaveBeenCalled()
})
it('never acknowledges hidden chat even when its geometry is reachable', () => {
  render(<ChatWorkspace {...props} active={false} />)
  fireEvent.scroll(window)
  expect(mock.chat.acknowledge).not.toHaveBeenCalled()
})
it('offers Jump to latest for incoming messages while reading older history', async () => {
  const { rerender } = render(<ChatWorkspace {...props} />)
  const log = screen.getByRole('log', { name: 'Chat messages' })
  Object.defineProperties(log, { scrollHeight: { value: 1000, configurable: true }, clientHeight: { value: 200, configurable: true }, scrollTop: { value: 100, writable: true, configurable: true } })
  fireEvent.scroll(log)
  mock.chat = { ...mock.chat, messages: [message, { ...message, id: 'incoming', author_id: 'other', room_sequence: 2, body: 'Incoming message' }] }
  rerender(<ChatWorkspace {...props} />)
  expect(log.scrollTop).toBe(100)
  fireEvent.click(await screen.findByRole('button', { name: /jump to latest/i }))
  expect(log.scrollTop).toBe(1000)
})
it('retains failed edit context and uses the message revision', async () => {
  mock.chat.edit = vi.fn().mockResolvedValue(null)
  render(<ChatWorkspace {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit message' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Edit message text' }), { target: { value: 'Edited draft' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save message' }))
  await waitFor(() => expect(mock.chat.edit).toHaveBeenCalledWith(message, 'Edited draft'))
  expect((screen.getByRole('textbox', { name: 'Edit message text' }) as HTMLTextAreaElement).value).toBe('Edited draft')
})
it('renders tombstones without the old body or reply/edit/report actions', () => {
  mock.chat.messages = [{ ...message, deleted_at: '2026-10-25T09:00:00Z', body: '' }]
  render(<ChatWorkspace {...props} />)
  expect(screen.getByText('Message removed')).toBeTruthy()
  expect(screen.queryByText('Original discussion')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Edit message' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Report message' })).toBeNull()
})
it('only exposes moderation for server-authorized room moderators', async () => {
  mock.chat.roomState = { can_moderate: true, writable: true, unread_count: 0, muted: false }
  mock.reports.mockResolvedValue([{ id: 'report', room_id: 'room', message_id: 'message', reporter_id: 'member', reason: 'Please review', status: 'open', revision: 1, created_at: '2026-10-25T08:00:00Z' }])
  render(<ChatWorkspace {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Moderation' }))
  expect(await screen.findByText('Please review')).toBeTruthy()
  expect(mock.reports).toHaveBeenCalledWith('room', { status: 'open' })
})
it('acknowledges only message rows actually reached in the visible viewport', () => {
  render(<ChatWorkspace {...props} />)
  const log = screen.getByRole('log', { name: 'Chat messages' })
  const row = screen.getByRole('article', { name: 'Message from QA Student' })
  log.getBoundingClientRect = () => ({ top: 100, bottom: 500, height: 400 } as DOMRect)
  row.getBoundingClientRect = () => ({ top: 800, bottom: 900, height: 100 } as DOMRect)
  fireEvent.scroll(window)
  expect(mock.chat.acknowledge).not.toHaveBeenCalled()
  row.getBoundingClientRect = () => ({ top: 200, bottom: 300, height: 100 } as DOMRect)
  fireEvent.scroll(window)
  expect(mock.chat.acknowledge).toHaveBeenCalledWith(1)
})
it('closes background dialogs when Chat is not the active section without losing the edit draft', async () => {
  const { rerender } = render(<ChatWorkspace {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit message' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Edit message text' }), { target: { value: 'Keep this modal draft' } })
  rerender(<ChatWorkspace {...props} active={false} />)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  rerender(<ChatWorkspace {...props} />)
  expect((screen.getByRole('textbox', { name: 'Edit message text' }) as HTMLTextAreaElement).value).toBe('Keep this modal draft')
})
it('acknowledges a long message when its end is reached even if it exceeds the viewport', () => {
  render(<ChatWorkspace {...props} />)
  const log = screen.getByRole('log', { name: 'Chat messages' })
  const row = screen.getByRole('article', { name: 'Message from QA Student' })
  log.getBoundingClientRect = () => ({ top: 100, bottom: 500, height: 400 } as DOMRect)
  row.getBoundingClientRect = () => ({ top: -500, bottom: 300, height: 800 } as DOMRect)
  fireEvent.scroll(log)
  expect(mock.chat.acknowledge).toHaveBeenCalledWith(1)
})
it('retains the new-message jump after incoming messages arrive in a hidden panel', async () => {
  const { rerender } = render(<ChatWorkspace {...props} />)
  const log = screen.getByRole('log', { name: 'Chat messages' })
  Object.defineProperties(log, { scrollHeight: { value: 1000, configurable: true }, clientHeight: { value: 200, configurable: true }, scrollTop: { value: 100, writable: true, configurable: true } })
  fireEvent.scroll(log)
  rerender(<ChatWorkspace {...props} active={false} />)
  mock.chat = { ...mock.chat, messages: [message, { ...message, id: 'hidden-incoming', room_sequence: 2, body: 'Arrived while hidden' }] }
  rerender(<ChatWorkspace {...props} active={false} />)
  rerender(<ChatWorkspace {...props} />)
  expect(await screen.findByRole('button', { name: /jump to latest/i })).toBeTruthy()
  expect(log.scrollTop).toBe(100)
})
it('keeps the composer focused when revealing the sender own message', () => {
  const { rerender } = render(<ChatWorkspace {...props} />)
  const field = screen.getByRole('textbox', { name: 'Message' })
  field.focus()
  mock.chat = { ...mock.chat, messages: [message, { ...message, id: 'sent', room_sequence: 2 }], sentMessageId: 'sent' }
  rerender(<ChatWorkspace {...props} />)
  expect(document.activeElement).toBe(field)
})
it('replaces a reported message with a live tombstone while moderation remains open', async () => {
  mock.chat.roomState = { can_moderate: true, writable: true, muted: false }
  mock.reports.mockResolvedValue([{ id: 'report', room_id: 'room', message_id: 'message', reason: 'Live deletion report', status: 'open', revision: 1, created_at: '2026-10-25T08:00:00Z' }])
  const { rerender } = render(<ChatWorkspace {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Moderation' }))
  await screen.findByText('Live deletion report')
  await screen.findByRole('button', { name: 'Remove and resolve' })
  mock.chat = { ...mock.chat, messages: [{ ...message, body: '', deleted_at: '2026-10-25T10:00:00Z', revision: 2 }] }
  rerender(<ChatWorkspace {...props} />)
  await waitFor(() => expect(screen.queryByText('Original discussion')).toBeNull())
  expect(screen.getByRole('button', { name: 'Resolve: Content removed' })).toBeTruthy()
})
it('does not override a fresher reported-message tombstone with an older main-chat snapshot', async () => {
  mock.chat.roomState = { can_moderate: true, writable: true, muted: false }
  mock.reports.mockResolvedValue([{ id: 'report', room_id: 'room', message_id: 'message', reason: 'Fresh body lookup', status: 'open', revision: 1, created_at: '2026-10-25T08:00:00Z' }])
  mock.message.mockResolvedValue({ ...message, body: '', deleted_at: '2026-10-25T10:00:00Z', revision: 2 })
  render(<ChatWorkspace {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Moderation' }))
  await waitFor(() => expect(mock.message).toHaveBeenCalled())
  const dialog = screen.getByRole('dialog', { name: 'Moderation' })
  await waitFor(() => expect(within(dialog).queryByText('Original discussion')).toBeNull())
  expect(within(dialog).getByRole('button', { name: 'Resolve: Content removed' })).toBeTruthy()
})
it('clears dialog drafts after access loss instead of reopening them when access returns', async () => {
  const { rerender } = render(<ChatWorkspace {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit message' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Edit message text' }), { target: { value: 'Private editor draft' } })
  mock.chat = { ...mock.chat, accessLost: true, error: 'Access removed', messages: [] }
  rerender(<ChatWorkspace {...props} />)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  mock.chat = { ...mock.chat, accessLost: false, error: null, messages: [message] }
  rerender(<ChatWorkspace {...props} />)
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('lets keyboard users focus and scroll message history',()=>{
  render(<ChatWorkspace {...props}/>)
  expect(screen.getByRole('log',{name:'Chat messages'}).tabIndex).toBe(0)
})
