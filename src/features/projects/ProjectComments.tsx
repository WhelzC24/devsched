import { useState } from 'react'
import { MessageSquare, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '../../components/base/card/card'
import { Button } from '../../components/base/buttons/button'
import { Textarea } from '../../components/base/textarea/textarea'
import { Avatar } from '../../components/base/avatar/avatar'
import { initialsFromName } from '../academic/sharedDisplay'
import { formatAcademicDateTime } from '../academic/sharedDateFormat'
import type { ProjectComment } from './projectWorkspaceTypes'

export function ProjectComments({ comments, currentUserId, canComment, onCreate, onUpdate, onDelete, onMutationError }: {
  comments: ProjectComment[]
  currentUserId: string | undefined
  canComment: boolean
  onCreate: (body: string) => Promise<void>
  onUpdate: (commentId: string, body: string) => Promise<void>
  onDelete: (commentId: string) => Promise<void>
  onMutationError?: () => void | Promise<void>
}) {
  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editBody, setEditBody] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!draft.trim() || busy) return
    setBusy(true)
    try { await onCreate(draft.trim()); setDraft('') }
    catch (cause) {
      toast.error('Comment was not posted', { description: cause instanceof Error ? cause.message : 'Please try again.' })
      await onMutationError?.()
    } finally { setBusy(false) }
  }

  async function saveEdit() {
    if (!editingId || !editBody.trim() || busy) return
    setBusy(true)
    try { await onUpdate(editingId, editBody.trim()); setEditingId(null) }
    catch (cause) {
      toast.error('Comment was not updated', { description: cause instanceof Error ? cause.message : 'Please try again.' })
      await onMutationError?.()
    } finally { setBusy(false) }
  }

  async function remove(commentId: string) {
    if (busy) return
    setBusy(true)
    try { await onDelete(commentId) }
    catch (cause) {
      toast.error('Comment was not deleted', { description: cause instanceof Error ? cause.message : 'Please try again.' })
      await onMutationError?.()
    } finally { setBusy(false) }
  }

  return <Card>
    <div className="mb-4 d-flex align-items-center gap-2">
      <MessageSquare style={{ width: 16, height: 16, color: 'var(--color-accent)' }} />
      <div><h2 className="fw-bold mb-0 small">Project Comments</h2><p className="mt-1 mb-0 small text-body-secondary">Team discussion and quick status notes.</p></div>
    </div>
    {canComment && <div className="mb-4 rounded-3 border p-3">
      <p className="mb-2 small text-body-secondary">Comments save locally while offline and sync when you reconnect.</p>
      <Textarea aria-label="Project comment" placeholder="Post a project comment..." rows={3} value={draft} onChange={event => setDraft(event.target.value)} />
      <Button color="primary" size="sm" iconLeading={Send} className="mt-2" onClick={() => void submit()} isDisabled={busy || !draft.trim()}>Post Comment</Button>
    </div>}
    <div className="d-flex flex-column gap-3">
      {comments.length === 0 ? <div className="rounded-3 border border-dashed px-4 py-3 text-center small">No project comments yet.</div> : comments.map(comment => {
        const name = comment.profiles?.full_name || comment.profiles?.email || 'Team member'
        const own = comment.author_id === currentUserId
        return <article id={`project-comment-${comment.id}`} tabIndex={-1} key={comment.id} className="rounded-3 border px-3 py-3">
          <div className="d-flex align-items-center gap-2"><Avatar size="xs" src={comment.profiles?.avatar_url ?? undefined} alt="" initials={initialsFromName(name, 'PM')} /><div><p className="mb-0 fw-semibold small">{name}</p><p className="mb-0 small text-body-secondary">{formatAcademicDateTime(comment.created_at)}</p></div></div>
          {editingId === comment.id ? <div className="mt-3"><Textarea aria-label="Edit project comment" value={editBody} onChange={event => setEditBody(event.target.value)} /><Button color="primary" size="sm" className="mt-2" onClick={() => void saveEdit()} isDisabled={busy || !editBody.trim()}>Save comment</Button></div>
            : <p className="mt-3 mb-0" style={{ whiteSpace: 'pre-wrap' }}>{comment.body}</p>}
          {comment.offlineMutationState && <p className="mt-2 mb-0 small text-body-secondary">{comment.offlineMutationState === 'needs-attention' ? 'Saved comment needs attention before it can sync.' : 'Saved locally - waiting to sync.'}</p>}
          {own && canComment && editingId !== comment.id && <div className="mt-2 d-flex gap-2"><button type="button" className="btn btn-sm btn-outline-secondary" aria-label="Edit comment" disabled={busy} onClick={() => { setEditingId(comment.id); setEditBody(comment.body) }}>Edit</button><button type="button" className="btn btn-sm btn-outline-danger" aria-label="Delete comment" disabled={busy} onClick={() => void remove(comment.id)}>Delete</button></div>}
        </article>
      })}
    </div>
  </Card>
}
