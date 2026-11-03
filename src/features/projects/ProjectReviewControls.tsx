import { useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { Card } from '../../components/base/card/card'
import { Button } from '../../components/base/buttons/button'
import { Textarea } from '../../components/base/textarea/textarea'
import { formatAcademicDateTime } from '../academic/sharedDateFormat'
import { loadProjectReviewHistory, reviewCourseProject } from './projectReviewService'
import type { ProjectReviewEvent, ProjectReviewResult, ProjectSubmissionSnapshot } from './projectWorkspaceTypes'

const message = (error: unknown) => error && typeof error === 'object' && 'message' in error ? String(error.message) : 'Review could not be saved. Please try again.'
export function ProjectReviewControls({ accountId, project, canReview, onReviewed, onRefresh }: {
  accountId: string; project: ProjectSubmissionSnapshot & { id: string }; canReview: boolean
  onReviewed: (result: ProjectReviewResult) => void | Promise<void>; onRefresh: () => void | Promise<void>
}) {
  const online = useOnlineStatus(), label = useId()
  const revision = project.submission_revision ?? 0, scope = `${accountId}:${project.id}`
  const owner = useRef({ scope, revision, mounted: true })
  useLayoutEffect(() => { Object.assign(owner.current, { scope, revision, mounted: true }); const current = owner.current; return () => { current.mounted = false } }, [scope, revision])
  const [draft, setDraft] = useState<{ action: 'accept' | 'return'; revision: number; feedback: string } | null>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [history, setHistory] = useState<ProjectReviewEvent[] | null>(null), [historyBusy, setHistoryBusy] = useState(false), [historyError, setHistoryError] = useState(''), [hasMore, setHasMore] = useState(false)
  const operation = useRef<{ fingerprint: string; id: string } | null>(null), inFlight = useRef(false), historyRequest = useRef(0)
  const currentReview = project.review_revision === revision ? project.review_outcome : null
  const accepted = currentReview === 'accepted' && project.submission_state === 'submitted'
  const returned = currentReview === 'returned' && project.submission_state === 'in_progress'
  const stale = Boolean(draft && draft.revision !== revision)
  const canAct = canReview && project.submission_state === 'submitted'
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!draft || stale || !canAct || !online || inFlight.current) return
    inFlight.current = true; setBusy(true); setError('')
    const fingerprint = JSON.stringify([scope, draft])
    if (operation.current?.fingerprint !== fingerprint) operation.current = { fingerprint, id: crypto.randomUUID() }
    try {
      const result = await reviewCourseProject({ projectId: project.id, action: draft.action, expectedRevision: draft.revision, feedback: draft.feedback, operationId: operation.current.id })
      if (!owner.current.mounted || owner.current.scope !== scope) return
      if (result.submission_revision >= owner.current.revision) await onReviewed(result)
      if (owner.current.mounted && owner.current.scope === scope) { setDraft(null); setHistory(null); setHasMore(false) }
    } catch (failure) { if (owner.current.mounted && owner.current.scope === scope) setError(message(failure)) }
    finally { inFlight.current = false; if (owner.current.mounted && owner.current.scope === scope) setBusy(false) }
  }
  async function readHistory(more = false) {
    if (!online || historyBusy) return
    const request = ++historyRequest.current
    setHistoryBusy(true); setHistoryError('')
    try {
      const rows = await loadProjectReviewHistory(project.id, more && history?.length ? history.at(-1)!.applied_revision : undefined)
      if (!owner.current.mounted || owner.current.scope !== scope || request !== historyRequest.current) return
      setHistory(previous => more ? [...new Map([...(previous ?? []), ...rows].map(row => [row.id, row])).values()] : rows); setHasMore(rows.length === 20)
    } catch (failure) { if (owner.current.mounted && owner.current.scope === scope) setHistoryError(message(failure)) }
    finally { if (owner.current.mounted && owner.current.scope === scope && request === historyRequest.current) setHistoryBusy(false) }
  }
  return <Card><section aria-labelledby={`${label}-title`} className="tw:space-y-4 tw:min-w-0">
    <h2 id={`${label}-title`} className="tw:text-lg tw:font-semibold">Project assessment</h2>
    <p className="tw:font-medium">{accepted ? 'Accepted by course staff' : returned ? 'Returned for revision' : project.submission_state === 'submitted' ? 'Awaiting instructor review' : 'Not submitted for review'}</p>
    {project.review_feedback && <div className="tw:rounded-lg tw:bg-muted tw:p-4"><h3 className="tw:text-sm tw:font-semibold">{currentReview ? 'Review feedback' : 'Previous review feedback'}</h3><p className="tw:whitespace-pre-wrap tw:break-words">{project.review_feedback}</p>{project.reviewed_at && <p className="tw:text-sm tw:text-muted-foreground">{formatAcademicDateTime(project.reviewed_at)}</p>}</div>}
    {canAct && !draft && <div className="tw:flex tw:flex-wrap tw:gap-2">
      <Button color="primary" isDisabled={!online || busy || accepted} onClick={() => { setError(''); setDraft({ action: 'accept', revision, feedback: '' }) }}>Accept project</Button>
      <Button color="secondary" isDisabled={!online || busy} onClick={() => { setError(''); setDraft({ action: 'return', revision, feedback: '' }) }}>Return for revision</Button>
    </div>}
    {draft && <form onSubmit={event => void save(event)} className="tw:space-y-3">
      <Textarea label="Project feedback" value={draft.feedback} maxLength={5000} disabled={busy || !online} onChange={event => setDraft(value => value && { ...value, feedback: event.target.value })} />
      {stale && <p role="alert">The submission changed. Keep a copy of your feedback, then discard this draft and review the current submission.</p>}
      <div className="tw:flex tw:flex-wrap tw:gap-2"><Button type="submit" color="primary" isDisabled={!canAct || !online || busy || stale} isLoading={busy}>{draft.action === 'accept' ? 'Save acceptance' : 'Return project'}</Button><Button color="secondary" isDisabled={busy} onClick={() => { setDraft(null); setError('') }}>Discard draft</Button></div>
    </form>}
    {error && <div role="alert"><p>{error}</p><Button color="secondary" isDisabled={!online || busy} onClick={() => void onRefresh()}>Refresh project</Button></div>}
    {!online && <p className="tw:text-sm">Connect to review projects or load review history. Assessment changes are not queued.</p>}
    <Button color="secondary" size="sm" isDisabled={!online || historyBusy || busy} onClick={() => void readHistory()}>Review history</Button>
    {historyBusy && <p role="status">Loading review history...</p>}
    {historyError && <p role="alert">{historyError}</p>}
    {history && (history.length ? <ol className="tw:space-y-3 tw:pl-5">{history.map(row => <li key={row.id}><strong>{row.outcome === 'accepted' ? 'Accepted' : 'Returned for revision'}</strong><span className="tw:block tw:text-sm">Submission revision {row.reviewed_revision} - {formatAcademicDateTime(row.created_at)}</span>{row.feedback && <p className="tw:whitespace-pre-wrap tw:break-words">{row.feedback}</p>}</li>)}</ol> : <p>No reviews yet.</p>)}
    {hasMore && <Button color="secondary" size="sm" isDisabled={!online || historyBusy} onClick={() => void readHistory(true)}>Load older reviews</Button>}
  </section></Card>
}
