import { Textarea as UiTextarea } from '@/components/ui/textarea'
import { Button as UiButton } from '@/components/ui/button'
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
  return <form data-ds-ui="" className="chat-composer" onSubmit={event => { event.preventDefault(); if (canSend) onSend() }}>
    {reply && <div className="chat-reply-preview"><span>Replying to: {reply}</span><UiButton variant="ghost" type="button" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm" onClick={onCancelReply}>Cancel reply</UiButton></div>}
    <label htmlFor={id} className="tw:block tw:mb-1 tw:text-sm tw:font-semibold">Message</label>
    <div className="chat-compose-input">
    <UiTextarea id={id} className="" rows={2} value={draft} readOnly={!writable}
      onChange={event => onChange(event.target.value)} aria-describedby={`${id}-hint`}
      onCompositionStart={() => { composing.current = true }} onCompositionEnd={() => { composing.current = false }}
      onKeyDown={event => {
        if (event.key === 'Enter' && !event.shiftKey && !composing.current && !event.nativeEvent.isComposing && event.keyCode !== 229) {
          event.preventDefault(); if (canSend) onSend()
        }
      }} />
      <UiButton variant="default" type="submit" className="tw:text-sm tw:inline-flex tw:items-center tw:gap-2 tw:shrink-0" disabled={!canSend} aria-label="Send message"><Send size={16} aria-hidden="true" />{busy ? 'Sending...' : 'Send'}</UiButton>
    </div>
    <div className="tw:mt-2">
      <span id={`${id}-hint`} className="tw:text-sm tw:text-muted-foreground">{!online ? 'Offline. Your draft is unsent and stays in this view.' : !writable ? 'This chat is read-only.' : 'Enter to send. Shift+Enter for a new line.'} <span className={length > 4000 ? 'tw:text-destructive' : ''}>{length}/4,000</span></span>
    </div>
  </form>
}
