import { useCallback, useEffect, useRef, useState } from 'react'
import { loadChatMessage, loadChatReports } from './chatService'
import type { ChatMessageRecord, ChatReport, ChatResolution } from './chatTypes'

export function ChatModerationPanel({ roomId, liveMessages, online, busy, writable, remove, resolve, onAccessCheck }: {
  roomId: string; liveMessages: ChatMessageRecord[]; online: boolean; busy: boolean; writable: boolean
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
  return <div className="chat-moderation">
    <label className="form-label small" htmlFor={`chat-report-status-${roomId}`}>Cases</label>
    <select id={`chat-report-status-${roomId}`} className="form-select form-select-sm mb-3" value={status} onChange={event => setStatus(event.target.value as 'open' | 'all')}><option value="open">Unresolved</option><option value="all">All cases</option></select>
    {error && <p role="alert" className="text-danger small">{error}</p>}
    {!reports.length && !loading && !error && <p className="small text-body-secondary">No reports in this view.</p>}
    {reports.map(report => {
      const message = currentMessage(report.message_id)
      return <article key={report.id} className="border rounded-3 p-3 mb-3">
        <p className="small text-body-secondary mb-1">{report.status.replace('_', ' ')}</p>
        <p className="chat-message-body fw-semibold">{report.reason}</p>
        <blockquote className="chat-quoted-message">{message === undefined ? 'Loading reported message...' : !message ? 'Message unavailable' : message.deleted_at ? 'Message removed' : message.body}</blockquote>
        <div className="d-flex flex-wrap gap-2">
          <button className="btn btn-outline-secondary btn-sm" disabled={!online || busy || loading} onClick={() => void decide(report, 'reviewed')}>Mark reviewed</button>
          <button className="btn btn-outline-secondary btn-sm" disabled={!online || busy || loading} onClick={() => void decide(report, 'dismissed')}>Dismiss report</button>
          <button className="btn btn-outline-danger btn-sm" disabled={!online || busy || loading || !message || (!message.deleted_at && !writable)} onClick={() => void decide(report, 'content_removed', true)}>{message?.deleted_at ? 'Resolve: Content removed' : 'Remove and resolve'}</button>
        </div>
      </article>
    })}
    <div className="d-flex gap-2"><button className="btn btn-outline-secondary btn-sm" disabled={!online || loading} onClick={() => void load()}>Refresh reports</button>{hasOlder && <button className="btn btn-outline-secondary btn-sm" disabled={!online || loading} onClick={() => void load(true)}>Older reports</button>}</div>
    {loading && <p role="status" className="small mt-2">Loading moderation...</p>}
  </div>
}
