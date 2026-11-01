import { Button as UiButton } from '@/components/ui/button'
import { formatAcademicDateTime } from '../academic/sharedDateFormat'
import type { ChatMessageRecord } from './chatTypes'

export function ChatMessage({ message, author, own, moderator, writable, online, reply, onReply, onEdit, onDelete, onReport }: {
  message: ChatMessageRecord; author: string; own: boolean; moderator: boolean; writable: boolean; online: boolean
  reply?: ChatMessageRecord; onReply: () => void; onEdit: () => void; onDelete: () => void; onReport: () => void
}) {
  return <article id={`chat-message-${message.id}`} data-chat-sequence={message.room_sequence} tabIndex={-1} className={`chat-message${own ? ' chat-message-own' : ''}`} aria-label={`Message from ${author}`}>
    <div className="tw:flex tw:items-baseline tw:flex-wrap tw:gap-2 tw:text-sm"><strong>{author}{own ? ' (you)' : ''}</strong><time className="tw:text-muted-foreground" dateTime={message.created_at}>{formatAcademicDateTime(message.created_at)}</time>{message.edited_at && !message.deleted_at && <span className="tw:text-muted-foreground">Edited</span>}</div>
    {reply && <blockquote className="chat-quoted-message">{reply.deleted_at ? 'Message removed' : reply.body}</blockquote>}
    {message.reply_to_id && !reply && <p className="tw:text-sm tw:text-muted-foreground tw:my-2">Reply to an earlier message</p>}
    {message.deleted_at ? <p className="tw:italic tw:text-muted-foreground tw:mt-2 tw:mb-0">Message removed</p> : <>
      <p className="chat-message-body">{message.body}</p>
      <div className="chat-message-actions" aria-label="Message actions">
        <UiButton variant="ghost" type="button" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm" disabled={!online || !writable} onClick={onReply}>Reply</UiButton>
        {own && <UiButton variant="ghost" type="button" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm" disabled={!online || !writable} onClick={onEdit} aria-label="Edit message">Edit</UiButton>}
        {(own || moderator) && <UiButton variant="ghost" type="button" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm tw:text-destructive" disabled={!online || (!writable && !moderator)} onClick={onDelete} aria-label="Delete message">{own ? 'Delete' : 'Remove'}</UiButton>}
        <UiButton variant="ghost" type="button" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm" disabled={!online} onClick={onReport} aria-label="Report message">Report</UiButton>
      </div>
    </>}
  </article>
}
