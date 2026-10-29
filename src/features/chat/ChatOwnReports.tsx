import { Button as UiButton } from '@/components/ui/button'
import { useCallback, useEffect, useRef, useState } from 'react'
import { loadOwnChatReports } from './chatService'
import type { ChatReport } from './chatTypes'

const statusLabel = { open: 'Open', reviewed: 'Reviewed', dismissed: 'Dismissed', content_removed: 'Content removed' }
export function ChatOwnReports({ roomId, accountId, online, onAccessCheck }: { roomId: string; accountId: string; online: boolean; onAccessCheck: () => unknown }) {
  const [reports, setReports] = useState<ChatReport[]>([])
  const [loading, setLoading] = useState(false)
  const [hasOlder, setHasOlder] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const generation = useRef({ version: 0 })
  const pages = useRef(1)
  const check = useRef(onAccessCheck)
  useEffect(() => { check.current = onAccessCheck }, [onAccessCheck])
  const load = useCallback(async (cursor?: { beforeCreatedAt: string; beforeId: string }) => {
    if (!online) return
    const owner = generation.current
    const version = ++owner.version
    setLoading(true); setError(null)
    try {
      let page = await loadOwnChatReports(roomId, accountId, cursor)
      let rows = page
      if (!cursor) {
        for (let loaded = 1; loaded < pages.current && page.length === 50; loaded++) {
          if (version !== owner.version) return
          const last = page.at(-1)!
          page = await loadOwnChatReports(roomId, accountId, { beforeCreatedAt: last.created_at, beforeId: last.id })
          rows = [...rows, ...page]
        }
      }
      if (version !== owner.version) return
      if (cursor && rows.length) pages.current++
      setReports(previous => cursor ? [...previous, ...rows.filter(row => !previous.some(item => item.id === row.id))] : rows)
      setHasOlder(page.length === 50)
    } catch {
      if (version === owner.version) { setError('Report status is unavailable. Please retry.'); void check.current() }
    } finally { if (version === owner.version) setLoading(false) }
  }, [roomId, accountId, online])
  useEffect(() => {
    let mounted = true
    const owner = generation.current
    void Promise.resolve().then(() => { if (mounted) void load() })
    // Reports are private and deliberately excluded from Realtime publication.
    const refresh = () => { if (document.visibilityState === 'visible') void load() }
    const timer = window.setInterval(refresh, 15000)
    window.addEventListener('focus', refresh)
    return () => { mounted = false; owner.version++; window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [load])
  const last = reports.at(-1)
  return <div>
    <p className="tw:text-sm tw:text-muted-foreground">Only your reports in this chat are shown. Moderators review them privately.</p>
    <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm tw:mb-4" disabled={!online || loading} onClick={() => void load()}>Refresh reports</UiButton>
    {!online && <p role="status">Reconnect to check report status.</p>}
    {loading && <p role="status">Loading reports...</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && !error && online && !reports.length && <p>No reports submitted.</p>}
    <ul className="tw:list-none tw:p-0">
      {reports.map(report => <li key={report.id} className="tw:border tw:rounded-md tw:p-4 tw:mb-2">
        <strong>{statusLabel[report.status]}</strong>
        <p className="chat-message-body tw:my-2">{report.reason}</p>
        <small className="tw:text-muted-foreground">Submitted <time dateTime={report.created_at}>{new Date(report.created_at).toLocaleString()}</time>{report.resolved_at && <> · Resolved <time dateTime={report.resolved_at}>{new Date(report.resolved_at).toLocaleString()}</time></>}</small>
      </li>)}
    </ul>
    {hasOlder && last && <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm" disabled={!online || loading} onClick={() => void load({ beforeCreatedAt: last.created_at, beforeId: last.id })}>Older reports</UiButton>}
  </div>
}
