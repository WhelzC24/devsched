import { useId, useRef } from 'react'
import { Send } from 'lucide-react'

export function ChatComposer({ draft, onChange, onSend, online, writable, busy, reply, onCancelReply, blocked = false }: {
  draft: string; onChange: (value: string) => void; onSend: () => void
  online: boolean; writable: boolean; busy: boolean
  reply?: string | null; onCancelReply?: () => void; blocked?: boolean
}) {
  const id = useId()
  const composing = useRef(false)
  const length = Array.from(draft).length
  const canSend = online && writable && !busy && !blocked && draft.trim().length > 0 && length <= 4000
  return <form className="chat-composer" onSubmit={event => { event.preventDefault(); if (canSend) onSend() }}>
    {reply && <div className="chat-reply-preview"><span>Replying to: {reply}</span><button type="button" className="btn btn-link btn-sm" onClick={onCancelReply}>Cancel reply</button></div>}
    <label htmlFor={id} className="form-label small fw-semibold">Message</label>
    <div className="chat-compose-input">
    <textarea id={id} className="form-control" rows={2} value={draft} readOnly={!writable}
      onChange={event => onChange(event.target.value)} aria-describedby={`${id}-hint`}
      onCompositionStart={() => { composing.current = true }} onCompositionEnd={() => { composing.current = false }}
      onKeyDown={event => {
        if (event.key === 'Enter' && !event.shiftKey && !composing.current && !event.nativeEvent.isComposing && event.keyCode !== 229) {
          event.preventDefault(); if (canSend) onSend()
        }
      }} />
      <button type="submit" className="btn btn-primary btn-sm d-inline-flex align-items-center gap-2 flex-shrink-0" disabled={!canSend} aria-label="Send message"><Send size={16} aria-hidden="true" />{busy ? 'Sending...' : 'Send'}</button>
    </div>
    <div className="mt-2">
      <span id={`${id}-hint`} className="small text-body-secondary">{!online ? 'Offline. Your draft is unsent and stays in this view.' : !writable ? 'This chat is read-only.' : 'Enter to send. Shift+Enter for a new line.'} <span className={length > 4000 ? 'text-danger' : ''}>{length}/4,000</span></span>
    </div>
  </form>
}
