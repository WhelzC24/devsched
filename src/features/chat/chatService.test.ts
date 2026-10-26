import { beforeEach, expect, it, vi } from 'vitest'
const rpc = vi.hoisted(() => vi.fn())
const single = vi.hoisted(() => vi.fn())
const eq = vi.hoisted(() => vi.fn())
vi.mock('../../lib/supabase', () => ({ supabase: { rpc, from: () => { const builder = { select: () => builder, eq: (...args: unknown[]) => { eq(...args); return builder }, maybeSingle: single }; return builder } } }))
import { acknowledgeChatRead, deleteChatMessage, editChatMessage, getChatRoom, getChatRoomState, loadChatMessage, loadChatMessages, loadChatReports, reportChatMessage, resolveChatReport, sendChatMessage, setChatMuted } from './chatService'

beforeEach(() => { rpc.mockReset(); rpc.mockResolvedValue({ data: { id: 'accepted' }, error: null }) })
it('loads authorized course/group rooms without trusting a browser role or author', async () => {
  await getChatRoom({ kind: 'course', id: 'course' })
  expect(rpc).toHaveBeenCalledWith('get_or_create_chat_room', { p_kind: 'course', p_scope_id: 'course' })
  await getChatRoom({ kind: 'project', id: 'group' })
  expect(rpc).toHaveBeenLastCalledWith('get_or_create_chat_room', { p_kind: 'project', p_scope_id: 'group' })
})
it('supports latest, older and reconnect keyset reads without offsets', async () => {
  await loadChatMessages('room')
  expect(rpc).toHaveBeenLastCalledWith('list_chat_messages', { p_room_id: 'room', p_before_sequence: null, p_after_sequence: null })
  await loadChatMessages('room', { beforeSequence: 51 })
  expect(rpc).toHaveBeenLastCalledWith('list_chat_messages', { p_room_id: 'room', p_before_sequence: 51, p_after_sequence: null })
  await loadChatMessages('room', { afterSequence: 80 })
  expect(rpc).toHaveBeenLastCalledWith('list_chat_messages', { p_room_id: 'room', p_before_sequence: null, p_after_sequence: 80 })
})
it('preserves send identity and delegates author, validation and quota to the server', async () => {
  const input = { roomId: 'room', id: 'message', body: 'Hello 😀', replyToId: 'parent', operationId: 'operation' }
  await sendChatMessage(input); await sendChatMessage(input)
  expect(rpc).toHaveBeenLastCalledWith('mutate_chat_message', { p_room_id: 'room', p_action: 'send', p_message_id: 'message', p_body: 'Hello 😀', p_reply_to_id: 'parent', p_expected_revision: null, p_operation_id: 'operation' })
  expect(rpc.mock.calls[0]).toEqual(rpc.mock.calls[1])
})
it('passes expected revision and retained operation IDs for edits and tombstones', async () => {
  await editChatMessage({ roomId: 'room', id: 'message', body: 'Edited', expectedRevision: 3, operationId: 'edit' })
  expect(rpc).toHaveBeenLastCalledWith('mutate_chat_message', { p_room_id: 'room', p_action: 'edit', p_message_id: 'message', p_body: 'Edited', p_reply_to_id: null, p_expected_revision: 3, p_operation_id: 'edit' })
  await deleteChatMessage({ roomId: 'room', id: 'message', expectedRevision: 4, operationId: 'delete' })
  expect(rpc).toHaveBeenLastCalledWith('mutate_chat_message', { p_room_id: 'room', p_action: 'delete', p_message_id: 'message', p_body: null, p_reply_to_id: null, p_expected_revision: 4, p_operation_id: 'delete' })
})
it('keeps monotonic read acknowledgments separate from mute changes', async () => {
  await acknowledgeChatRead('room', 25, 'read')
  expect(rpc).toHaveBeenLastCalledWith('update_chat_room_read', { p_room_id: 'room', p_through_sequence: 25, p_muted: null, p_operation_id: 'read' })
  await setChatMuted('room', true, 'mute')
  expect(rpc).toHaveBeenLastCalledWith('update_chat_room_read', { p_room_id: 'room', p_through_sequence: null, p_muted: true, p_operation_id: 'mute' })
  await getChatRoomState('room')
  expect(rpc).toHaveBeenLastCalledWith('get_chat_room_state', { p_room_id: 'room' })
})
it('sends private reports and explicit moderation resolutions without message snapshots', async () => {
  await reportChatMessage({ roomId: 'room', messageId: 'message', reason: 'Please review', operationId: 'report' })
  expect(rpc).toHaveBeenLastCalledWith('report_chat_message', { p_room_id: 'room', p_message_id: 'message', p_reason: 'Please review', p_operation_id: 'report' })
  await loadChatReports('room')
  expect(rpc).toHaveBeenLastCalledWith('list_chat_reports', { p_room_id: 'room', p_before_created_at: null, p_before_id: null, p_status: null })
  await resolveChatReport({ roomId: 'room', reportId: 'report', expectedRevision: 1, resolution: 'content_removed', operationId: 'resolve' })
  expect(rpc).toHaveBeenLastCalledWith('resolve_chat_report', { p_room_id: 'room', p_report_id: 'report', p_expected_revision: 1, p_resolution: 'content_removed', p_operation_id: 'resolve' })
})
it('pages older moderation cases and supports an unresolved queue', async () => {
  await loadChatReports('room', { beforeCreatedAt: '2026-10-25T08:00:00Z', beforeId: 'last-report', status: 'open' })
  expect(rpc).toHaveBeenLastCalledWith('list_chat_reports', { p_room_id: 'room', p_before_created_at: '2026-10-25T08:00:00Z', p_before_id: 'last-report', p_status: 'open' })
})
it('loads a reported message through its authorized room and row identity', async () => {
  eq.mockClear(); single.mockResolvedValue({ data: null, error: null })
  expect(await loadChatMessage('room', 'message')).toBeNull()
  expect(eq.mock.calls).toEqual([['room_id', 'room'], ['id', 'message']])
  const error = { code: '42501', message: 'Access denied' }
  single.mockResolvedValue({ data: null, error })
  await expect(loadChatMessage('room', 'message')).rejects.toBe(error)
})
it('propagates access, revision and rate-limit errors unchanged without automatic retries', async () => {
  const error = { code: 'PT409', message: 'Message revision changed' }
  rpc.mockResolvedValue({ data: null, error })
  await expect(editChatMessage({ roomId: 'room', id: 'message', body: 'Draft', expectedRevision: 1, operationId: 'operation' })).rejects.toBe(error)
  expect(rpc).toHaveBeenCalledTimes(1)
})
