import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh'
import { getProfiles } from '../../lib/profilePii'
import * as service from './chatService'
import type { ChatMessageRecord, ChatResolution, ChatRoom, ChatRoomState, ChatScope } from './chatTypes'

type Snapshot = {
  key: string; room: ChatRoom | null; roomState: ChatRoomState | null
  messages: ChatMessageRecord[]; authors: Map<string, { full_name: string | null }>
  draft: string; error: string | null; accessLost: boolean; loading: boolean; historyLoaded: boolean
  busy: boolean; hasOlder: boolean; loadingOlder: boolean; sentMessageId: string | null
}
const empty = (key: string): Snapshot => ({ key, room: null, roomState: null, messages: [], authors: new Map(), draft: '', error: null, accessLost: false, loading: true, historyLoaded: false, busy: false, hasOlder: false, loadingOlder: false, sentMessageId: null })
function mergeMessages(current: ChatMessageRecord[], incoming: ChatMessageRecord[]) {
  const rows = new Map(current.map(message => [message.id, message]))
  for (const message of incoming) {
    const previous = rows.get(message.id)
    if (!previous || previous.revision <= message.revision) rows.set(message.id, message)
  }
  return [...rows.values()].sort((a, b) => a.room_sequence - b.room_sequence)
}
const failureText = (error: unknown) => error && typeof error === 'object' && 'message' in error ? String(error.message) : 'Chat is unavailable. Please retry.'
function context(key: string) {
  return { key, mounted: true, version: 0, accessVersion: 0, room: null as ChatRoom | null, loadedMin: null as number | null, busy: false, operations: new Map<string, string>() }
}

/** Private bodies/drafts live only in this mounted account/scope, never IndexedDB or SW caches. */
export function useChatRoom({ accountId, scope, active }: { accountId: string; scope: ChatScope; active: boolean }) {
  const key = `${accountId}:${scope.kind}:${scope.id}`
  const online = useOnlineStatus()
  const [snapshot, setSnapshot] = useState(() => empty(key))
  const view = snapshot.key === key ? snapshot : empty(key)
  const owner = useRef(context(key))
  const visibility = useRef({ active, online })
  useLayoutEffect(() => { visibility.current = { active, online } })
  useLayoutEffect(() => {
    const current = context(key)
    owner.current = current
    return () => { current.mounted = false; current.operations.clear() }
  }, [key])
  const current = useCallback((c: ReturnType<typeof context>) => c.mounted && owner.current === c && c.key === key, [key])
  const fail = useCallback((c: ReturnType<typeof context>, error: unknown) => {
    if (!current(c)) return
    if (error && typeof error === 'object' && 'code' in error && error.code === '42501') {
      c.version++; c.accessVersion++; c.room = null; c.loadedMin = null; c.busy = false; c.operations.clear()
      setSnapshot({ ...empty(key), loading: false, accessLost: true, error: 'Room access was removed. Private chat data has been cleared.' })
    } else setSnapshot(s => s.key === key ? { ...s, loading: false, error: failureText(error) } : { ...empty(key), loading: false, error: failureText(error) })
  }, [current, key])
  const refresh = useCallback(async () => {
    const c = owner.current
    if (!current(c)) return
    if (!visibility.current.online) {
      setSnapshot(s => s.key === key ? { ...s, loading: false } : { ...empty(key), loading: false })
      return
    }
    const version = ++c.version
    const valid = () => current(c) && c.version === version
    try {
      const room = c.room ?? await service.getChatRoom({ kind: scope.kind, id: scope.id })
      if (!valid()) return
      const roomState = await service.getChatRoomState(room.id)
      if (!valid()) return
      let messages: ChatMessageRecord[] | null = null
      let authors: Snapshot['authors'] | null = null
      let hasOlder: boolean | undefined
      if (visibility.current.active || c.loadedMin !== null) {
        let page = await service.loadChatMessages(room.id)
        messages = page
        let oldest = page.at(-1)?.room_sequence
        // Revalidate the already loaded window after reconnect, including old
        // edits/tombstones which an after-sequence query alone would miss.
        while (valid() && page.length === 50 && oldest !== undefined && c.loadedMin !== null && oldest > c.loadedMin) {
          page = await service.loadChatMessages(room.id, { beforeSequence: oldest })
          const next = page.at(-1)?.room_sequence
          if (next !== undefined && next >= oldest) throw new Error('Chat history did not advance. Please retry.')
          messages = [...messages, ...page]; oldest = next
        }
        hasOlder = page.length === 50
        authors = await getProfiles([...new Set(messages.flatMap(message => message.author_id ? [message.author_id] : []))])
      }
      if (!valid()) return
      c.room = room
      if (messages?.length) c.loadedMin = Math.min(c.loadedMin ?? Infinity, ...messages.map(message => message.room_sequence))
      setSnapshot(previous => {
        const s = previous.key === key ? previous : empty(key)
        return { ...s, room, roomState, loading: false, accessLost: false, error: null,
          messages: messages ? mergeMessages(s.messages, messages) : s.messages,
          authors: authors ?? s.authors, hasOlder: hasOlder ?? s.hasOlder, historyLoaded: messages !== null || s.historyLoaded }
      })
    } catch (error) { if (valid()) fail(c, error) }
  }, [current, fail, key, scope.kind, scope.id])
  useEffect(() => { void refresh() }, [refresh, active, online])
  useEffect(() => {
    const retry = () => { if (document.visibilityState === 'visible') void refresh() }
    window.addEventListener('focus', retry)
    document.addEventListener('visibilitychange', retry)
    // Parent access changes may make their own RLS-filtered update invisible.
    // Recheck current authority while the app is visible, even without an event.
    const timer = window.setInterval(retry, 15000)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', retry); document.removeEventListener('visibilitychange', retry) }
  }, [refresh])
  const subscriptions = useMemo(() => view.room ? [
    { table: 'chat_messages', filter: `room_id=eq.${view.room.id}` },
    { table: 'chat_room_reads', filter: `room_id=eq.${view.room.id}` },
    { table: 'enrollments' }, { table: 'project_members' }, { table: 'course_sections' },
    { table: 'profiles', filter: `id=eq.${accountId}` },
    { table: 'account_admission_signals', filter: `user_id=eq.${accountId}` },
    ...(scope.kind === 'project' ? [{ table: 'projects', filter: `id=eq.${scope.id}` }] : []),
  ] : [], [view.room, accountId, scope.kind, scope.id])
  useRealtimeRefresh({ channelName: view.room ? `chat:${key}:${view.room.id}` : null, subscriptions, onRefresh: refresh, enabled: online })

  async function run<T>(fingerprint: string, job: (roomId: string, operationId: string) => Promise<T>, accept: (value: T) => void, reload = false): Promise<T | null> {
    const c = owner.current
    if (!current(c) || c.busy || !c.room) return null
    if (!visibility.current.online) { fail(c, new Error('Reconnect before sending or changing chat. Your draft is unsent.')); return null }
    const access = c.accessVersion
    const valid = () => current(c) && c.accessVersion === access
    const operationId = c.operations.get(fingerprint) ?? crypto.randomUUID()
    c.operations.set(fingerprint, operationId); c.busy = true
    setSnapshot(s => s.key === key ? { ...s, busy: true, error: null } : s)
    try {
      const value = await job(c.room.id, operationId)
      if (!valid()) return null
      c.version++; c.operations.delete(fingerprint); accept(value)
      if (reload) await refresh()
      return valid() ? value : null
    } catch (error) {
      if (valid() && error && typeof error === 'object' && 'code' in error && error.code === '42501') {
        // Archived/read-only rooms reject writes without revoking read access.
        // Only a failed read-authority check may clear private state and drafts.
        const version = ++c.version
        try {
          const roomState = await service.getChatRoomState(c.room!.id)
          if (valid() && c.version === version) setSnapshot(s => s.key === key ? { ...s, roomState, error: failureText(error) } : s)
        } catch (readError) { if (valid() && c.version === version) fail(c, readError) }
      } else if (valid()) fail(c, error)
      return null
    }
    finally { if (valid()) { c.busy = false; setSnapshot(s => s.key === key ? { ...s, busy: false } : s) } }
  }
  const acceptMessage = (message: ChatMessageRecord) => setSnapshot(s => s.key === key ? { ...s, messages: mergeMessages(s.messages, [message]) } : s)
  function setDraft(draft: string) { setSnapshot(s => ({ ...(s.key === key ? s : empty(key)), draft })) }
  async function send(replyToId: string | null = null) {
    const body = view.draft
    if (!body.trim()) return null
    const result = await run(JSON.stringify(['send', body, replyToId]), (roomId, id) => service.sendChatMessage({ roomId, id, operationId: id, body, replyToId }), message => {
      acceptMessage(message)
      setSnapshot(s => s.key === key ? { ...s, draft: s.draft === body ? '' : s.draft, sentMessageId: message.id } : s)
    }, true)
    return result?.id ?? null
  }
  async function loadOlder() {
    const c = owner.current
    const oldest = view.messages[0]?.room_sequence
    if (!current(c) || !c.room || oldest === undefined || !online || view.loadingOlder) return
    const access = c.accessVersion
    const valid = () => current(c) && c.accessVersion === access
    setSnapshot(s => s.key === key ? { ...s, loadingOlder: true } : s)
    try {
      const page = await service.loadChatMessages(c.room.id, { beforeSequence: oldest })
      const authors = await getProfiles([...new Set(page.flatMap(message => message.author_id ? [message.author_id] : []))])
      if (!valid()) return
      if (page.length) c.loadedMin = Math.min(c.loadedMin ?? Infinity, ...page.map(message => message.room_sequence))
      setSnapshot(s => s.key === key ? { ...s, messages: mergeMessages(s.messages, page), authors: new Map([...s.authors, ...authors]), hasOlder: page.length === 50 } : s)
    } catch (error) { if (valid()) fail(c, error) }
    finally { if (valid()) setSnapshot(s => s.key === key ? { ...s, loadingOlder: false } : s) }
  }
  async function acknowledge(sequence: number) {
    if (!visibility.current.active || document.visibilityState !== 'visible' || !online || sequence <= (view.roomState?.last_read_sequence ?? 0)) return
    await run(JSON.stringify(['read', sequence]), (roomId, id) => service.acknowledgeChatRead(roomId, sequence, id), roomState => setSnapshot(s => s.key === key ? { ...s, roomState } : s))
  }
  async function setMuted(muted: boolean) {
    await run(JSON.stringify(['mute', muted]), (roomId, id) => service.setChatMuted(roomId, muted, id), roomState => setSnapshot(s => s.key === key ? { ...s, roomState } : s))
  }
  const edit = (message: ChatMessageRecord, body: string) => run(JSON.stringify(['edit', message.id, message.revision, body]), (roomId, operationId) => service.editChatMessage({ roomId, id: message.id, expectedRevision: message.revision, body, operationId }), acceptMessage, true)
  const remove = (message: ChatMessageRecord) => run(JSON.stringify(['delete', message.id, message.revision]), (roomId, operationId) => service.deleteChatMessage({ roomId, id: message.id, expectedRevision: message.revision, operationId }), acceptMessage, true)
  const report = (messageId: string, reason: string) => run(JSON.stringify(['report', messageId, reason]), (roomId, operationId) => service.reportChatMessage({ roomId, messageId, reason, operationId }), () => {})
  const resolveReport = (reportId: string, expectedRevision: number, resolution: ChatResolution) => run(JSON.stringify(['resolve', reportId, expectedRevision, resolution]), (roomId, operationId) => service.resolveChatReport({ roomId, reportId, expectedRevision, resolution, operationId }), () => {})
  return { ...view, online, setDraft, send, edit, remove, report, resolveReport, loadOlder, refresh, acknowledge, setMuted }
}
