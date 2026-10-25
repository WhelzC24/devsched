export type ChatScope = { kind: 'course' | 'project'; id: string }
export type ChatRoom = {
  id: string; course_id: string | null; project_id: string | null
  last_sequence: number; created_at: string
}
export type ChatMessageRecord = {
  id: string; room_id: string; room_sequence: number; author_id: string | null
  body: string; reply_to_id: string | null; revision: number
  created_at: string; edited_at: string | null; deleted_at: string | null
}
export type ChatRoomState = {
  room_id: string; last_sequence: number; last_read_sequence: number; muted: boolean
  unread_count: number; badge_count: number; can_moderate: boolean; writable: boolean
}
export type ChatResolution = 'reviewed' | 'dismissed' | 'content_removed'
export type ChatReport = {
  id: string; room_id: string; message_id: string; reporter_id: string | null
  reason: string; status: 'open' | ChatResolution; revision: number
  created_at: string; resolved_at: string | null; resolved_by: string | null
}
