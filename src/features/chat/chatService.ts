import { supabase } from '../../lib/supabase'
import type { ChatMessageRecord, ChatReport, ChatResolution, ChatRoom, ChatRoomState, ChatScope } from './chatTypes'

async function call<T>(name: string, parameters: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, parameters)
  if (error) throw error
  if (data == null) throw new Error('Chat response was unavailable. Please retry.')
  return data as T
}

export function getChatRoom(scope: ChatScope) {
  return call<ChatRoom>('get_or_create_chat_room', { p_kind: scope.kind, p_scope_id: scope.id })
}
export function loadChatMessages(roomId: string, cursor: { beforeSequence?: number; afterSequence?: number } = {}) {
  return call<ChatMessageRecord[]>('list_chat_messages', {
    p_room_id: roomId, p_before_sequence: cursor.beforeSequence ?? null, p_after_sequence: cursor.afterSequence ?? null,
  })
}

export async function loadChatMessage(roomId: string, messageId: string): Promise<ChatMessageRecord | null> {
  const { data, error } = await supabase.from('chat_messages').select('id,room_id,room_sequence,author_id,body,reply_to_id,revision,created_at,edited_at,deleted_at').eq('room_id', roomId).eq('id', messageId).maybeSingle()
  if (error) throw error
  return data as ChatMessageRecord | null
}
export function getChatRoomState(roomId: string) {
  return call<ChatRoomState>('get_chat_room_state', { p_room_id: roomId })
}
type MessageIdentity = { roomId: string; id: string; operationId: string }
export function sendChatMessage(input: MessageIdentity & { body: string; replyToId?: string | null }) {
  return call<ChatMessageRecord>('mutate_chat_message', {
    p_room_id: input.roomId, p_action: 'send', p_message_id: input.id, p_body: input.body,
    p_reply_to_id: input.replyToId ?? null, p_expected_revision: null, p_operation_id: input.operationId,
  })
}
export function editChatMessage(input: MessageIdentity & { body: string; expectedRevision: number }) {
  return call<ChatMessageRecord>('mutate_chat_message', {
    p_room_id: input.roomId, p_action: 'edit', p_message_id: input.id, p_body: input.body,
    p_reply_to_id: null, p_expected_revision: input.expectedRevision, p_operation_id: input.operationId,
  })
}
export function deleteChatMessage(input: MessageIdentity & { expectedRevision: number }) {
  return call<ChatMessageRecord>('mutate_chat_message', {
    p_room_id: input.roomId, p_action: 'delete', p_message_id: input.id, p_body: null,
    p_reply_to_id: null, p_expected_revision: input.expectedRevision, p_operation_id: input.operationId,
  })
}
export function acknowledgeChatRead(roomId: string, throughSequence: number, operationId: string) {
  return call<ChatRoomState>('update_chat_room_read', {
    p_room_id: roomId, p_through_sequence: throughSequence, p_muted: null, p_operation_id: operationId,
  })
}
export function setChatMuted(roomId: string, muted: boolean, operationId: string) {
  return call<ChatRoomState>('update_chat_room_read', {
    p_room_id: roomId, p_through_sequence: null, p_muted: muted, p_operation_id: operationId,
  })
}
export function reportChatMessage(input: { roomId: string; messageId: string; reason: string; operationId: string }) {
  return call<ChatReport>('report_chat_message', {
    p_room_id: input.roomId, p_message_id: input.messageId, p_reason: input.reason, p_operation_id: input.operationId,
  })
}
export function loadChatReports(roomId: string, cursor: { beforeCreatedAt?: string; beforeId?: string; status?: 'open' | ChatResolution } = {}) {
  return call<ChatReport[]>('list_chat_reports', {
    p_room_id: roomId, p_before_created_at: cursor.beforeCreatedAt ?? null,
    p_before_id: cursor.beforeId ?? null, p_status: cursor.status ?? null,
  })
}
export async function loadOwnChatReports(roomId: string, accountId: string, cursor?: { beforeCreatedAt: string; beforeId: string }): Promise<ChatReport[]> {
  // RLS independently enforces current room access and reporter ownership.
  let query = supabase.from('chat_reports').select('id,room_id,message_id,reporter_id,reason,status,revision,created_at,resolved_at,resolved_by')
    .eq('room_id', roomId).eq('reporter_id', accountId).order('created_at', { ascending: false }).order('id', { ascending: false })
  if (cursor) query = query.or(`created_at.lt.${cursor.beforeCreatedAt},and(created_at.eq.${cursor.beforeCreatedAt},id.lt.${cursor.beforeId})`)
  const { data, error } = await query.limit(50)
  if (error) throw error
  return (data ?? []) as ChatReport[]
}
export function resolveChatReport(input: { roomId: string; reportId: string; expectedRevision: number; resolution: ChatResolution; operationId: string }) {
  return call<ChatReport>('resolve_chat_report', {
    p_room_id: input.roomId, p_report_id: input.reportId, p_expected_revision: input.expectedRevision,
    p_resolution: input.resolution, p_operation_id: input.operationId,
  })
}
