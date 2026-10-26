import { formatAcademicDateTime } from '../academic/sharedDateFormat'
import type { ChatMessageRecord } from './chatTypes'

export function ChatMessage({ message, author, own, moderator, writable, online, reply, onReply, onEdit, onDelete, onReport }: {
  message: ChatMessageRecord; author: string; own: boolean; moderator: boolean; writable: boolean; online: boolean
  reply?: ChatMessageRecord; onReply: () => void; onEdit: () => void; onDelete: () => void; onReport: () => void
}) {
  return <article id={`chat-message-${message.id}`} data-chat-sequence={message.room_sequence} tabIndex={-1} className={`chat-message${own ? ' chat-message-own' : ''}`} aria-label={`Message from ${author}`}>
    <div className="d-flex align-items-baseline flex-wrap gap-2 small"><strong>{author}{own ? ' (you)' : ''}</strong><time className="text-body-secondary" dateTime={message.created_at}>{formatAcademicDateTime(message.created_at)}</time>{message.edited_at && !message.deleted_at && <span className="text-body-secondary">Edited</span>}</div>
    {reply && <blockquote className="chat-quoted-message">{reply.deleted_at ? 'Message removed' : reply.body}</blockquote>}
    {message.reply_to_id && !reply && <p className="small text-body-secondary my-2">Reply to an earlier message</p>}
    {message.deleted_at ? <p className="fst-italic text-body-secondary mt-2 mb-0">Message removed</p> : <>
      <p className="chat-message-body">{message.body}</p>
      <div className="chat-message-actions" aria-label="Message actions">
        <button type="button" className="btn btn-link btn-sm" disabled={!online || !writable} onClick={onReply}>Reply</button>
        {own && <button type="button" className="btn btn-link btn-sm" disabled={!online || !writable} onClick={onEdit} aria-label="Edit message">Edit</button>}
        {(own || moderator) && <button type="button" className="btn btn-link btn-sm text-danger" disabled={!online || (!writable && !moderator)} onClick={onDelete} aria-label="Delete message">{own ? 'Delete' : 'Remove'}</button>}
        <button type="button" className="btn btn-link btn-sm" disabled={!online} onClick={onReport} aria-label="Report message">Report</button>
      </div>
    </>}
  </article>
}
