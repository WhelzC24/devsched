import './project-presentation.css'
import { Button as UiButton } from '@/components/ui/button'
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
    <div className="tw:mb-6 tw:flex tw:items-center tw:gap-2">
      <MessageSquare style={{ width: 16, height: 16, color: 'var(--primary)' }} />
      <div><h2 className="tw:font-semibold tw:mb-0 tw:text-sm">Project Comments</h2><p className="tw:mt-1 tw:mb-0 tw:text-sm tw:text-muted-foreground">Team discussion and quick status notes.</p></div>
    </div>
    {canComment && <div className="tw:mb-6 tw:rounded-lg tw:border tw:p-4">
      <p className="tw:mb-2 tw:text-sm tw:text-muted-foreground">Comments save locally while offline and sync when you reconnect.</p>
      <Textarea aria-label="Project comment" placeholder="Post a project comment..." rows={3} value={draft} onChange={event => setDraft(event.target.value)} />
      <Button color="primary" size="sm" iconLeading={Send} className="tw:mt-2" onClick={() => void submit()} isDisabled={busy || !draft.trim()}>Post Comment</Button>
    </div>}
    <div className="tw:flex tw:flex-col tw:gap-4">
      {comments.length === 0 ? <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-4 tw:text-center tw:text-sm">No project comments yet.</div> : comments.map(comment => {
        const name = comment.profiles?.full_name || comment.profiles?.email || 'Team member'
        const own = comment.author_id === currentUserId
        return <article id={`project-comment-${comment.id}`} tabIndex={-1} key={comment.id} className="tw:rounded-lg tw:border tw:px-4 tw:py-4">
          <div className="tw:flex tw:items-center tw:gap-2"><Avatar size="xs" src={comment.profiles?.avatar_url ?? undefined} alt="" initials={initialsFromName(name, 'PM')} /><div><p className="tw:mb-0 tw:font-semibold tw:text-sm">{name}</p><p className="tw:mb-0 tw:text-sm tw:text-muted-foreground">{formatAcademicDateTime(comment.created_at)}</p></div></div>
          {editingId === comment.id ? <div className="tw:mt-4"><Textarea aria-label="Edit project comment" value={editBody} onChange={event => setEditBody(event.target.value)} /><Button color="primary" size="sm" className="tw:mt-2" onClick={() => void saveEdit()} isDisabled={busy || !editBody.trim()}>Save comment</Button></div>
            : <p className="tw:mt-4 tw:mb-0" style={{ whiteSpace: 'pre-wrap' }}>{comment.body}</p>}
          {comment.offlineMutationState && <p className="tw:mt-2 tw:mb-0 tw:text-sm tw:text-muted-foreground">{comment.offlineMutationState === 'needs-attention' ? 'Saved comment needs attention before it can sync.' : 'Saved locally - waiting to sync.'}</p>}
          {own && canComment && editingId !== comment.id && <div className="tw:mt-2 tw:flex tw:gap-2"><UiButton variant="outline" type="button" className="tw:text-sm tw:border tw:rounded-md tw:px-3 tw:py-2" aria-label="Edit comment" disabled={busy} onClick={() => { setEditingId(comment.id); setEditBody(comment.body) }}>Edit</UiButton><UiButton variant="outline" type="button" className="tw:text-sm tw:text-destructive" aria-label="Delete comment" disabled={busy} onClick={() => void remove(comment.id)}>Delete</UiButton></div>}
        </article>
      })}
    </div>
  </Card>
}
