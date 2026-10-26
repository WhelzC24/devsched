import { insertCreatedRecord } from '../../lib/createRecord'
import { useId, useState } from 'react'
import { Megaphone } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { useCreationNavigation } from '../../hooks/useCreationNavigation'
import { useLocation } from 'react-router-dom'
import { workspaceSectionHref } from '../courses/courseNavigation'
import { supabase } from '../../lib/supabase'
import { Card } from '../../components/base/card/card'
import type { ProjectAnnouncement } from './projectWorkspaceTypes'

export function ProjectAnnouncements({ projectId, announcements, canPublish, onRefresh }: {
  projectId: string
  announcements: ProjectAnnouncement[]
  canPublish: boolean
  onRefresh: () => Promise<void> | void
}) {
  const { user } = useAuth()
  const location = useLocation()
  const creationNavigation = useCreationNavigation({ accountId: user?.id, scopeKey: `project-announcements:${projectId}` })
  const isOnline = useOnlineStatus()
  const titleId = useId()
  const bodyId = useId()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editBody, setEditBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [refreshFailed, setRefreshFailed] = useState(false)

  async function publish() {
    if (!isOnline || !user?.id || !title.trim() || busy) return
    const context = creationNavigation.begin(JSON.stringify([title.trim(), body.trim()]))
    const id = context.ids[0]
    setBusy(true); setError(null); setRefreshFailed(false)
    try {
      await insertCreatedRecord('project_announcements', { id, project_id: projectId, author_id: user.id, title: title.trim(), body: body.trim() })
      setTitle(''); setBody('')
      try { await onRefresh() }
      catch { setRefreshFailed(true); setError('Announcement was published, but the view could not refresh.') }
      creationNavigation.reveal(context, { id, href: `${workspaceSectionHref(location.pathname, location.search, 'announcements')}#project-announcement-${id}`, elementId: `project-announcement-${id}`, label: 'Announcement' })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Announcement was not published.') }
    finally { setBusy(false) }
  }

  async function save(announcementId: string) {
    if (!isOnline || !editTitle.trim() || busy) return
    setBusy(true); setError(null)
    try {
      const { error: updateError } = await supabase.from('project_announcements').update({ title: editTitle.trim(), body: editBody.trim() }).eq('id', announcementId)
      if (updateError) throw updateError
      setEditingId(null); await onRefresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Announcement was not saved.') }
    finally { setBusy(false) }
  }

  async function remove(announcementId: string) {
    if (!isOnline) return
    setBusy(true); setError(null)
    try {
      const { error: deleteError } = await supabase.from('project_announcements').delete().eq('id', announcementId)
      if (deleteError) throw deleteError
      await onRefresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Announcement was not deleted.') }
    finally { setBusy(false) }
  }

  return <Card>
    <div className="mb-4 d-flex align-items-center gap-2"><Megaphone size={16} className="text-primary" /><div><h2 className="fw-bold mb-0 small">Project Announcements</h2><p className="mt-1 mb-0 small text-body-secondary">Official project updates from the instructor.</p></div></div>
    {canPublish && <div className="mb-4 d-flex flex-column gap-2 rounded-3 border p-3">
      {!isOnline && <p className="mb-0 small text-body-secondary">Reconnect to publish, edit, or delete project announcements.</p>}
      <label htmlFor={titleId}>Announcement title<input id={titleId} name="project-announcement-title" className="form-control" value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label htmlFor={bodyId}>Announcement body<textarea id={bodyId} name="project-announcement-body" className="form-control" value={body} onChange={event => setBody(event.target.value)} /></label>
      <button type="button" className="btn btn-sm btn-primary align-self-start" disabled={!isOnline || busy || !title.trim()} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => void publish()}>Publish</button>
    </div>}
    {error && <p role="alert" className="text-danger small">{error}</p>}
    {refreshFailed && <button type="button" className="btn btn-sm btn-outline-secondary align-self-start" disabled={busy} onClick={() => {
      setBusy(true)
      void Promise.resolve().then(onRefresh).then(() => { setRefreshFailed(false); setError(null) }).catch(() => setError('Announcement was published, but the view could not refresh.')).finally(() => setBusy(false))
    }}>Retry refresh</button>}
    <div className="d-flex flex-column gap-3">{announcements.length === 0 ? <p className="small text-body-secondary">No project announcements yet.</p> : announcements.map(announcement => {
      const own = canPublish && announcement.author_id === user?.id
      return <article id={`project-announcement-${announcement.id}`} tabIndex={-1} key={announcement.id} className="rounded-3 border p-3">
        {editingId === announcement.id ? <div className="d-flex flex-column gap-2"><label htmlFor={`project-announcement-edit-title-${announcement.id}`}>Edit announcement title<input id={`project-announcement-edit-title-${announcement.id}`} name="project-announcement-edit-title" className="form-control" value={editTitle} onChange={event => setEditTitle(event.target.value)} /></label><label htmlFor={`project-announcement-edit-body-${announcement.id}`}>Edit announcement body<textarea id={`project-announcement-edit-body-${announcement.id}`} name="project-announcement-edit-body" className="form-control" value={editBody} onChange={event => setEditBody(event.target.value)} /></label><button type="button" className="btn btn-sm btn-primary align-self-start" disabled={!isOnline || busy || !editTitle.trim()} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => void save(announcement.id)}>Save announcement</button></div>
          : <><h3 className="h6 mb-1">{announcement.title}</h3><p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>{announcement.body}</p></>}
        {own && editingId !== announcement.id && <div className="mt-2 d-flex gap-2"><button type="button" className="btn btn-sm btn-outline-secondary" aria-label="Edit announcement" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => { setEditingId(announcement.id); setEditTitle(announcement.title); setEditBody(announcement.body) }}>Edit</button><button type="button" className="btn btn-sm btn-outline-danger" aria-label="Delete announcement" disabled={!isOnline || busy} title={!isOnline ? 'Requires an internet connection.' : undefined} onClick={() => void remove(announcement.id)}>Delete</button></div>}
      </article>
    })}</div>
  </Card>
}
