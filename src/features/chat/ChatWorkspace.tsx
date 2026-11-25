import { Textarea as UiTextarea } from '@/components/ui/textarea'
import { Button as UiButton } from '@/components/ui/button'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Modal } from '../../components/base/modal/modal'
import { ChatComposer } from './ChatComposer'
import { ChatMessage } from './ChatMessage'
import { ChatModerationPanel } from './ChatModerationPanel'
import { ChatOwnReports } from './ChatOwnReports'
import { useChatRoom } from './useChatRoom'
import type { ChatMessageRecord, ChatScope } from './chatTypes'
import './chat.css'

type Action = { kind: 'edit' | 'delete' | 'report'; message: ChatMessageRecord; text: string; failed: boolean }
type ChatWorkspaceProps = { accountId: string; scope: ChatScope; active: boolean; onUnreadChange?: (count: number) => void }
export function ChatWorkspace(props: ChatWorkspaceProps) {
  return <ChatWorkspaceContent key={`${props.accountId}:${props.scope.kind}:${props.scope.id}`} {...props} />
}
function ChatWorkspaceContent({ accountId, scope, active, onUnreadChange }: ChatWorkspaceProps) {
  const chat = useChatRoom({ accountId, scope, active })
  const scopeKey = `${accountId}:${scope.kind}:${scope.id}`
  const log = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const latest = useRef({ chat, active, scopeKey })
  const end = useRef(true)
  const previousLast = useRef(0)
  const previousSent = useRef<string | null>(null)
  const [newMessages, setNewMessages] = useState(false)
  const [live, setLive] = useState(true)
  const [replyId, setReplyId] = useState<string | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const [moderation, setModeration] = useState(false)
  const [ownReports, setOwnReports] = useState(false)
  const titleId = useId()
  const moderationTitle = useId()
  const reportsTitle = useId()
  useLayoutEffect(() => { latest.current = { chat, active, scopeKey } })
  useEffect(() => {
    if (!chat.accessLost) return
    void Promise.resolve().then(() => {
      end.current = true; previousLast.current = 0; previousSent.current = null
      setAction(null); setReplyId(null); setModeration(false); setOwnReports(false); setNewMessages(false); setLive(true)
    })
  }, [chat.accessLost])
  useEffect(() => { onUnreadChange?.(chat.roomState?.badge_count ?? 0) }, [onUnreadChange, chat.roomState?.badge_count])
  const acknowledgeReached = useCallback(() => {
    const { chat: current, active: shown } = latest.current
    const box = log.current
    if (!shown || !box || current.busy || document.visibilityState !== 'visible') return
    const bounds = box.getBoundingClientRect()
    const top = Math.max(0, bounds.top), bottom = Math.min(window.innerHeight, bounds.bottom)
    let through = 0
    for (const element of box.querySelectorAll<HTMLElement>('[data-chat-sequence]')) {
      const rect = element.getBoundingClientRect()
      if (rect.height > 0 && rect.bottom > top && rect.top < bottom && rect.bottom <= bottom) through = Math.max(through, Number(element.dataset.chatSequence))
    }
    if (through) void current.acknowledge(through)
  }, [])
  useEffect(() => {
    const box = log.current
    const maximum = chat.messages.at(-1)?.room_sequence ?? 0
    const ownSend = Boolean(chat.sentMessageId && chat.sentMessageId !== previousSent.current)
    if (active && box && (end.current || ownSend)) {
      box.scrollTop = box.scrollHeight; end.current = true; setLive(true); setNewMessages(false)
      if (ownSend) box.parentElement?.querySelector<HTMLTextAreaElement>('.chat-composer textarea')?.focus({ preventScroll: true })
    } else if (!end.current && maximum > previousLast.current) setNewMessages(true)
    previousLast.current = maximum; previousSent.current = chat.sentMessageId
    acknowledgeReached()
  }, [active, chat.messages, chat.sentMessageId, chat.busy, acknowledgeReached])
  useEffect(() => {
    const box = log.current
    if (!active || !box) return
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(acknowledgeReached, { threshold: [0, 0.25, 0.5, 0.75, 1] })
    observer?.observe(box)
    window.addEventListener('scroll', acknowledgeReached, { passive: true })
    window.addEventListener('resize', acknowledgeReached)
    document.addEventListener('visibilitychange', acknowledgeReached)
    return () => { observer?.disconnect(); window.removeEventListener('scroll', acknowledgeReached); window.removeEventListener('resize', acknowledgeReached); document.removeEventListener('visibilitychange', acknowledgeReached) }
  }, [active, chat.loading, acknowledgeReached])
  const selected = action ? chat.messages.find(message => message.id === action.message.id) : null
  const actionOpen = Boolean(action && selected && !selected.deleted_at)
  const changed = Boolean(action && selected && selected.revision !== action.message.revision)
  const reply = chat.messages.find(message => message.id === replyId)
  const writable = Boolean(chat.roomState?.writable)
  async function confirmAction() {
    if (!action || !selected || changed || chat.busy) return
    const context = action, key = scopeKey
    const result = action.kind === 'edit' ? await chat.edit(action.message, action.text)
      : action.kind === 'delete' ? await chat.remove(action.message) : await chat.report(action.message.id, action.text)
    if (latest.current.scopeKey !== key) return
    if (context.kind === 'report' && result) setOwnReports(true)
    setAction(current => current !== context ? current : result ? null : { ...current, failed: true })
  }
  async function older() {
    const box = log.current
    if (!box) return
    const height = box.scrollHeight, top = box.scrollTop
    end.current = false; setLive(false)
    await chat.loadOlder()
    requestAnimationFrame(() => { if (log.current === box) box.scrollTop = top + box.scrollHeight - height })
  }
  function jump() { const box = log.current; if (!box) return; box.scrollTop = box.scrollHeight; end.current = true; setLive(true); setNewMessages(false); acknowledgeReached() }
  if (chat.accessLost) return <div role="alert" className="tw:rounded-lg tw:p-4 tw:bg-warning tw:text-warning-foreground">{chat.error}<UiButton variant="ghost" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm" disabled={!chat.online} onClick={() => void chat.refresh()}>Check access again</UiButton></div>
  const actionLabel = action?.kind === 'edit' ? 'Edit message' : action?.kind === 'delete' ? 'Delete message?' : 'Report message'
  const length = Array.from(action?.text ?? '').length
  const validText = action?.kind === 'delete' || Boolean(action?.text.trim() && length <= (action.kind === 'report' ? 1000 : 4000))
  return <div data-ds-ui="" className="chat-workspace">
    <header className="tw:flex tw:justify-between tw:items-start tw:flex-wrap tw:gap-4 tw:mb-4">
      <div><h2 ref={heading} tabIndex={-1} className="tw:text-xl tw:font-semibold tw:mb-1">{scope.kind === 'course' ? 'Course chat' : 'Group chat'}</h2><p className="tw:text-sm tw:text-muted-foreground tw:mb-0">Quick coordination here. Keep lasting feedback in project comments.</p>{Boolean(chat.roomState?.unread_count) && <span className="tw:text-sm">{chat.roomState!.unread_count} unread {chat.roomState!.unread_count === 1 ? 'message' : 'messages'}</span>}</div>
      <div className="tw:flex tw:flex-wrap tw:gap-2"><UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm" aria-pressed={chat.roomState?.muted ?? false} disabled={!chat.online || chat.busy || !chat.room} onClick={() => void chat.setMuted(!chat.roomState?.muted)}>{chat.roomState?.muted ? 'Unmute chat' : 'Mute chat'}</UiButton>{chat.roomState?.can_moderate && <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm" disabled={!chat.online} onClick={() => setModeration(true)}>Moderation</UiButton>}</div>
    </header>
    {chat.error && <div role="alert" className="tw:rounded-lg tw:p-4 tw:bg-warning tw:text-warning-foreground tw:text-sm">{chat.error} <UiButton variant="ghost" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm" disabled={!chat.online} onClick={() => void chat.refresh()}>Refresh chat</UiButton></div>}
    <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm tw:mb-4" disabled={!chat.online || !chat.room} onClick={() => setOwnReports(true)}>My reports</UiButton>
    {chat.hasOlder && <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm tw:mb-2" disabled={!chat.online || chat.loadingOlder} onClick={() => void older()}>{chat.loadingOlder ? 'Loading history...' : 'Older messages'}</UiButton>}
    {/* Keyboard users can focus the history to scroll without moving the composer caret. */}
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
    <div ref={log} tabIndex={0} role="log" aria-label="Chat messages" aria-live={live && active ? 'polite' : 'off'} aria-relevant="additions text" className="chat-history" onScroll={() => { const box = log.current!; const reachedEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40; end.current = reachedEnd; setLive(reachedEnd); if (reachedEnd) setNewMessages(false); acknowledgeReached() }}>
      {chat.loading && <p role="status" className="tw:text-sm tw:text-muted-foreground">Loading chat...</p>}
      {!chat.loading && !chat.messages.length && <p className="chat-empty tw:text-muted-foreground">{chat.historyLoaded ? 'No messages yet. Start the discussion.' : !chat.online ? 'Reconnect to load chat history.' : 'Chat history is unavailable. Please refresh.'}</p>}
      {chat.messages.map(message => <ChatMessage key={message.id} message={message} author={message.author_id ? chat.authors.get(message.author_id)?.full_name || 'Participant' : 'Former participant'} own={message.author_id === accountId} moderator={chat.roomState?.can_moderate ?? false} writable={writable} online={chat.online && !chat.busy} reply={chat.messages.find(item => item.id === message.reply_to_id)} onReply={() => setReplyId(message.id)} onEdit={() => setAction({ kind: 'edit', message, text: message.body, failed: false })} onDelete={() => setAction({ kind: 'delete', message, text: '', failed: false })} onReport={() => setAction({ kind: 'report', message, text: '', failed: false })} />)}
    </div>
    {newMessages && <UiButton variant="outline" className="tw:text-sm tw:my-2" onClick={jump}>New messages - Jump to latest</UiButton>}
    <ChatComposer draft={chat.draft} onChange={chat.setDraft} onSend={() => { const key = scopeKey; void chat.send(replyId).then(id => { if (id && latest.current.scopeKey === key) setReplyId(null) }) }} online={chat.online} writable={writable} busy={chat.busy} blocked={Boolean(replyId && (!reply || reply.deleted_at))} reply={replyId ? reply?.deleted_at ? 'Message removed. Cancel this reply before sending.' : reply?.body ?? 'Earlier message' : null} onCancelReply={() => setReplyId(null)} />
    <Modal isOpen={active && actionOpen} onClose={() => { if (!chat.busy) setAction(null) }} ariaLabelledBy={titleId} focusFallbackRef={heading}>
      <h2 id={titleId} className="tw:text-xl tw:font-semibold">{actionLabel}</h2>
      {action?.kind === 'delete' ? <p className="tw:text-sm">The message text will be removed. Existing replies will show a removed-message reference.</p> : <><label htmlFor={`${titleId}-text`} className="tw:block tw:mb-1 tw:text-sm">{action?.kind === 'edit' ? 'Edit message text' : 'Report reason'}</label><UiTextarea id={`${titleId}-text`} className="tw:mb-2" rows={4} value={action?.text ?? ''} readOnly={chat.busy} onChange={event => setAction(current => current ? { ...current, text: event.target.value } : current)} /><p className="tw:text-sm tw:text-muted-foreground">{length}/{action?.kind === 'report' ? '1,000' : '4,000'}</p></>}
      {(action?.failed || changed) && <div role="alert" className="tw:rounded-lg tw:p-4 tw:bg-warning tw:text-warning-foreground tw:text-sm">{changed ? 'This message changed in another session. Review the latest text before retrying.' : 'The change was not confirmed. Your input is kept; retry when connected.'}{changed && <><p className="chat-message-body tw:mt-2">{selected?.body}</p><UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm" onClick={() => setAction(current => current && selected ? { ...current, message: selected, failed: false } : current)}>Use latest revision</UiButton></>}</div>}
      <div className="tw:flex tw:justify-end tw:gap-2 tw:mt-4"><UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm" disabled={chat.busy} onClick={() => setAction(null)}>Cancel</UiButton><UiButton variant={action?.kind === 'delete' ? 'destructive' : 'default'} disabled={!chat.online || chat.busy || changed || !validText} onClick={() => void confirmAction()}>{action?.kind === 'edit' ? 'Save message' : action?.kind === 'delete' ? 'Confirm delete' : 'Send report'}</UiButton></div>
    </Modal>
    <Modal isOpen={active && moderation && Boolean(chat.roomState?.can_moderate)} onClose={() => setModeration(false)} ariaLabelledBy={moderationTitle} maxWidth={640} focusFallbackRef={heading}>
      <h2 id={moderationTitle} className="tw:text-xl tw:font-semibold tw:mb-4">Moderation</h2>
      {active && moderation && chat.room && <ChatModerationPanel roomId={chat.room.id} liveMessages={chat.messages} online={chat.online} busy={chat.busy} remove={chat.remove} resolve={chat.resolveReport} onAccessCheck={chat.refresh} />}
      <div className="tw:mt-5 tw:flex tw:justify-end">
        <UiButton variant="outline" className="tw:min-h-11" onClick={() => setModeration(false)}>Close moderation</UiButton>
      </div>
    </Modal>
    <Modal isOpen={active && ownReports} onClose={() => setOwnReports(false)} ariaLabelledBy={reportsTitle} focusFallbackRef={heading}>
      <h2 id={reportsTitle} className="tw:text-xl tw:font-semibold tw:mb-4">My reports</h2>
      {active && ownReports && chat.room && <ChatOwnReports roomId={chat.room.id} accountId={accountId} online={chat.online} onAccessCheck={chat.refresh} />}
      <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm tw:mt-4" onClick={() => setOwnReports(false)}>Close reports</UiButton>
    </Modal>
  </div>
}
