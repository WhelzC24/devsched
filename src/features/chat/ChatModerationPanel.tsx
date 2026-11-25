import { RefreshCw, ShieldCheck } from 'lucide-react'
import { Select as UiSelect } from '@/components/base/select/select'
import { Button as UiButton } from '@/components/ui/button'
import { useCallback, useEffect, useRef, useState } from 'react'
import { loadChatMessage, loadChatReports } from './chatService'
import type { ChatMessageRecord, ChatReport, ChatResolution } from './chatTypes'

export function ChatModerationPanel({ roomId, liveMessages, online, busy, remove, resolve, onAccessCheck }: {
  roomId: string; liveMessages: ChatMessageRecord[]; online: boolean; busy: boolean
  remove: (message: ChatMessageRecord) => Promise<unknown>
  resolve: (id: string, revision: number, resolution: ChatResolution) => Promise<unknown>
  onAccessCheck: () => Promise<unknown>
}) {
  const [status, setStatus] = useState<'open' | 'all'>('open')
  const [reports, setReports] = useState<ChatReport[]>([])
  const [messages, setMessages] = useState(new Map<string, ChatMessageRecord | null>())
  const [loading, setLoading] = useState(false)
  const [hasOlder, setHasOlder] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const generation = useRef(0)
  const tail = useRef<ChatReport | undefined>(undefined)
  const load = useCallback(async (older = false) => {
    if (!online) return
    const version = ++generation.current
    setLoading(true); setError(null)
    try {
      const last = older ? tail.current : undefined
      const page = await loadChatReports(roomId, { ...(status === 'open' ? { status: 'open' as const } : {}), ...(last ? { beforeCreatedAt: last.created_at, beforeId: last.id } : {}) })
      if (version !== generation.current) return
      tail.current = page.at(-1); setHasOlder(page.length === 50)
      setReports(previous => older ? [...new Map([...previous, ...page].map(report => [report.id, report])).values()] : page)
    } catch {
      if (version !== generation.current) return
      setReports([]); setMessages(new Map()); setError('Moderation could not load. Retry when connected.')
      void onAccessCheck()
    } finally { if (version === generation.current) setLoading(false) }
  }, [online, roomId, status, onAccessCheck])
  useEffect(() => { const counter = generation; void Promise.resolve().then(() => load()); return () => { counter.current++ } }, [load])
  useEffect(() => {
    if (!online || !reports.length) return
    let active = true
    const live = new Map(liveMessages.map(message => [message.id, message]))
    void Promise.resolve().then(async () => {
      if (!active) return
      setMessages(previous => {
        const next = new Map(previous)
        for (const [id, message] of live) {
          const known = next.get(id)
          if (!next.has(id) || (known && known.revision <= message.revision)) next.set(id, message)
        }
        return next
      })
      try {
        const bodies = await Promise.all(reports.map(async report => [report.message_id, await loadChatMessage(roomId, report.message_id)] as const))
        if (!active) return
        setMessages(previous => {
          const next = new Map(previous)
          for (const [id, fetched] of bodies) {
            const fromLive = live.get(id), fromCache = next.get(id)
            const known = fromLive && fromCache ? fromLive.revision >= fromCache.revision ? fromLive : fromCache : fromLive ?? fromCache
            next.set(id, fetched && known && known.revision > fetched.revision ? known : fetched)
          }
          return next
        })
      } catch {
        if (!active) return
        setMessages(new Map()); setError('Reported messages could not refresh. Retry when connected.'); void onAccessCheck()
      }
    })
    return () => { active = false }
  }, [reports, liveMessages, online, roomId, onAccessCheck])
  const currentMessage = (id: string) => {
    const fromLive = liveMessages.find(message => message.id === id), fromCache = messages.get(id)
    if (messages.has(id) && fromCache === null) return null
    if (fromLive && fromCache) return fromLive.revision >= fromCache.revision ? fromLive : fromCache
    return fromLive ?? fromCache
  }
  async function decide(report: ChatReport, resolution: ChatResolution, removeFirst = false) {
    const version = generation.current
    const message = currentMessage(report.message_id)
    if (removeFirst && message && !message.deleted_at && !await remove(message)) return
    if (version !== generation.current) return
    const accepted = await resolve(report.id, report.revision, resolution)
    if (version !== generation.current) return
    if (accepted) await load()
    else { setError('The decision was not confirmed. Refresh and retry; removed content stays removed.'); await load() }
  }
  return <div className="chat-moderation tw:grid tw:min-w-0 tw:gap-4 tw:p-1">
    <div className="tw:flex tw:flex-wrap tw:items-end tw:justify-between tw:gap-3">
      <UiSelect id={`chat-report-status-${roomId}`} label="Cases" className="tw:w-full tw:sm:w-56"
        value={status} onChange={event => setStatus(event.target.value as 'open' | 'all')}>
        <option value="open">Unresolved</option>
        <option value="all">All cases</option>
      </UiSelect>
      <UiButton variant="outline" className="tw:min-h-11" disabled={!online || loading} onClick={() => void load()}>
        <RefreshCw size={16} aria-hidden="true" />Refresh reports
      </UiButton>
    </div>
    {error && <p role="alert" className="tw:rounded-lg tw:bg-destructive/10 tw:p-3 tw:text-sm tw:text-destructive">{error}</p>}
    {loading && <p role="status" className="tw:text-sm">Loading moderation...</p>}
    {!reports.length && !loading && !error && (
      <div className="tw:grid tw:justify-items-center tw:gap-2 tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center">
        <ShieldCheck size={24} className="tw:text-primary" aria-hidden="true" />
        <p className="tw:text-sm tw:font-medium">No reports in this view.</p>
      </div>
    )}
    {reports.map(report => {
      const message = currentMessage(report.message_id)
      return <article key={report.id} className="tw:min-w-0 tw:space-y-2 tw:rounded-lg tw:border tw:p-4">
        <p className="tw:text-sm tw:text-muted-foreground tw:mb-1">{report.status.replace('_', ' ')}</p>
        <p className="chat-message-body tw:font-semibold">{report.reason}</p>
        <blockquote className="chat-quoted-message">{message === undefined ? 'Loading reported message...' : !message ? 'Message unavailable' : message.deleted_at ? 'Message removed' : message.body}</blockquote>
        <div className="tw:flex tw:flex-wrap tw:gap-2">
          <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm" disabled={!online || busy || loading} onClick={() => void decide(report, 'reviewed')}>Mark reviewed</UiButton>
          <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm" disabled={!online || busy || loading} onClick={() => void decide(report, 'dismissed')}>Dismiss report</UiButton>
          <UiButton variant="outline" className="tw:text-destructive tw:text-sm" disabled={!online || busy || loading || !message} onClick={() => void decide(report, 'content_removed', true)}>{message?.deleted_at ? 'Resolve: Content removed' : 'Remove and resolve'}</UiButton>
        </div>
      </article>
    })}
    {hasOlder && <UiButton variant="outline" className="tw:min-h-11 tw:justify-self-start" disabled={!online || loading} onClick={() => void load(true)}>Older reports</UiButton>}
  </div>
}
