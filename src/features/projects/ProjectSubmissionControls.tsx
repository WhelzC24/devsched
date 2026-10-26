import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { Card } from '../../components/base/card/card'
import { Modal } from '../../components/base/modal/modal'
import { formatAcademicDateTime } from '../academic/sharedDateFormat'
import { getProjectSubmissionReadiness, hasPendingProjectTaskChanges, transitionProjectSubmission, type ProjectSubmissionReadiness } from './projectSubmissionService'
import type { Project, ProjectSubmissionEvent, ProjectSubmissionResult } from './projectWorkspaceTypes'

type Confirmation = { scope: string; revision: number; action: 'submit' | 'unsubmit'; operationId: string; counts: ProjectSubmissionReadiness | null; busy: boolean; error: string | null }
type LocalChanges = { scope: string; blocked: boolean; error: string | null }
function message(error: unknown) {
  return error && typeof error === 'object' && 'message' in error ? String(error.message) : 'The request could not be completed. Please retry.'
}
export function ProjectSubmissionControls({ accountId, project, canSubmit, canUnsubmit, onTransition, history, historyUnavailable = false, onRefreshHistory }: {
  accountId: string
  project: Pick<Project, 'id' | 'submission_state' | 'submission_revision' | 'submitted_at' | 'submitted_by' | 'submitted_by_name'>
  canSubmit: boolean
  canUnsubmit: boolean
  onTransition: (result: ProjectSubmissionResult) => void | Promise<void>
  history?: ProjectSubmissionEvent[]
  historyUnavailable?: boolean
  onRefreshHistory?: () => void | Promise<void>
}) {
  const online = useOnlineStatus()
  const scope = `${accountId}:${project.id}`
  const revision = project.submission_revision ?? 0
  const submitted = project.submission_state === 'submitted'
  const titleId = useId()
  const statusRef = useRef<HTMLHeadingElement>(null)
  const owner = useRef({ scope, revision, canSubmit, canUnsubmit, mounted: true })
  const operation = useRef<string | null>(null)
  const localCheck = useRef(0)
  const [local, setLocal] = useState<LocalChanges | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  useLayoutEffect(() => {
    Object.assign(owner.current, { scope, revision, canSubmit, canUnsubmit, mounted: true })
    const current = owner.current
    return () => { current.mounted = false }
  }, [scope, revision, canSubmit, canUnsubmit])
  const checkLocal = useCallback(async () => {
    const check = ++localCheck.current
    try {
      const blocked = await hasPendingProjectTaskChanges(accountId, project.id)
      if (check === localCheck.current && owner.current.mounted && owner.current.scope === scope) setLocal({ scope, blocked, error: null })
    } catch {
      if (check === localCheck.current && owner.current.mounted && owner.current.scope === scope) setLocal({ scope, blocked: true, error: 'Saved task changes could not be checked. Retry the check before submitting.' })
    }
  }, [accountId, project.id, scope])
  useEffect(() => {
    void Promise.resolve().then(checkLocal)
    const refresh = () => { void checkLocal() }
    const events = ['devsched-offline-mutation-enqueued', 'devsched-offline-sync-updated', 'devsched-offline-sync-discarded']
    events.forEach(event => window.addEventListener(event, refresh))
    return () => events.forEach(event => window.removeEventListener(event, refresh))
  }, [checkLocal])
  const localState = local?.scope === scope ? local : null
  const dialog = confirmation?.scope === scope && confirmation.revision === revision ? confirmation : null
  const active = (context: Confirmation, checkRevision = true) => owner.current.mounted && owner.current.scope === context.scope && operation.current === context.operationId && (!checkRevision || owner.current.revision === context.revision)
  const update = (context: Confirmation, fields: Partial<Confirmation>) => {
    if (active(context)) setConfirmation(current => current?.operationId === context.operationId ? { ...current, ...fields } : current)
  }
  async function loadCounts(context: Confirmation) {
    update(context, { error: null })
    try { update(context, { counts: await getProjectSubmissionReadiness(project.id) }) }
    catch (error) { update(context, { error: message(error) }) }
  }
  function open(action: Confirmation['action']) {
    if (!online || (action === 'submit' ? !canSubmit : !canUnsubmit)) return
    const context: Confirmation = { scope, revision, action, operationId: crypto.randomUUID(), counts: null, error: null, busy: false }
    operation.current = context.operationId
    setConfirmation(context)
    void loadCounts(context)
  }
  function close() {
    if (dialog?.busy) return
    operation.current = null
    setConfirmation(null)
  }
  async function confirm() {
    const context = dialog
    if (!context || context.busy || !online || !context.counts) return
    if (context.action === 'submit' && (context.counts.open > 0 || context.counts.completed === 0)) return
    update(context, { busy: true, error: null })
    let accepted = false
    try {
      if (context.action === 'submit' && await hasPendingProjectTaskChanges(accountId, project.id)) throw new Error('Resolve saved task changes before submitting this project.')
      if (!active(context) || (context.action === 'submit' ? !owner.current.canSubmit : !owner.current.canUnsubmit)) return
      const result = await transitionProjectSubmission(project.id, context.action, context.revision, context.operationId)
      accepted = true
      if (!active(context, false)) return
      if (result.submission_revision >= owner.current.revision) await onTransition(result)
      if (active(context, false)) { operation.current = null; setConfirmation(null) }
    } catch (error) {
      update(context, { error: accepted ? 'The change was saved, but the view could not refresh. Retry to confirm the saved result.' : message(error) })
    } finally { update(context, { busy: false }) }
  }
  const counts = dialog?.counts
  const cannotSubmit = !localState || localState.blocked || Boolean(localState.error)
  return <Card>
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
      <div style={{ minWidth: 0 }}>
        <h3 ref={statusRef} tabIndex={-1} className="small fw-bold mb-1">Project submission</h3>
        <p className="small mb-0" aria-live="polite">{submitted
          ? `Submitted${project.submitted_by_name ? ` by ${project.submitted_by_name}` : project.submitted_by === accountId ? ' by you' : ''}${project.submitted_at ? ` on ${formatAcademicDateTime(project.submitted_at)}` : ''}.`
          : 'In progress. Student submission is separate from task completion.'}</p>
      </div>
      {canSubmit && <button className="btn btn-primary btn-sm" disabled={!online || cannotSubmit || Boolean(dialog?.busy)} onClick={() => open('submit')}>Submit Project</button>}
      {canUnsubmit && <button className="btn btn-outline-secondary btn-sm" disabled={!online || Boolean(dialog?.busy)} onClick={() => open('unsubmit')}>Unsubmit Project</button>}
    </div>
    {submitted && <p className="small text-body-secondary mt-2 mb-0">Task editing is locked. The current student leader or owner can unsubmit to reopen work.</p>}
    {!online && (canSubmit || canUnsubmit) && <p className="small text-body-secondary mt-2 mb-0">Reconnect to submit or unsubmit this project.</p>}
    {canSubmit && localState?.blocked && !localState.error && <p className="small text-body-secondary mt-2 mb-0">Resolve saved task changes in Sync before submitting.</p>}
    {canSubmit && localState?.error && <div className="small mt-2" role="alert">{localState.error} <button className="btn btn-link btn-sm p-0" onClick={() => void checkLocal()}>Retry check</button></div>}
    {historyUnavailable && <p className="small text-body-secondary mt-2 mb-0">Submission history is unavailable right now. {onRefreshHistory && <button className="btn btn-link btn-sm p-0" disabled={!online} onClick={() => void onRefreshHistory()}>Retry history</button>}</p>}
    {Boolean(history?.length) && <details className="small mt-3"><summary>Submission history</summary><ol className="mb-0 mt-2 ps-3">{history!.map(event => <li key={event.id} className="mb-1">{event.action === 'submit' ? 'Submitted' : 'Unsubmitted'} by {event.actor_name || 'a former student'} on {formatAcademicDateTime(event.created_at)}.</li>)}</ol></details>}
    <Modal isOpen={Boolean(dialog)} onClose={close} ariaLabelledBy={titleId} focusFallbackRef={statusRef}>
      <div>
        <h2 id={titleId} className="fs-5 fw-bold">{dialog?.action === 'unsubmit' ? 'Unsubmit this project?' : 'Submit this project?'}</h2>
        <p className="small">{dialog?.action === 'unsubmit' ? 'Reopens task editing. Saved changes needing attention still require an explicit retry or discard.' : 'Declares that your project work is finished. Task editing stays locked until you unsubmit.'}</p>
        {counts ? <ul className="small ps-3"><li>{counts.completed} completed {counts.completed === 1 ? 'task' : 'tasks'}</li><li>{counts.cancelled} cancelled {counts.cancelled === 1 ? 'task' : 'tasks'}</li><li>{counts.open} open {counts.open === 1 ? 'task' : 'tasks'}</li></ul> : !dialog?.error && <p className="small">Checking current task counts...</p>}
        {dialog?.action === 'submit' && counts && (counts.open > 0 || counts.completed === 0) && <p className="small text-body-secondary">Complete at least one task and close all open tasks before submitting. Cancelled tasks do not count as completed.</p>}
        {dialog?.error && <p className="small text-danger" role="alert">{dialog.error}</p>}
        {dialog && !counts && dialog.error && <button className="btn btn-link btn-sm" onClick={() => void loadCounts(dialog)}>Retry counts</button>}
        <div className="d-flex flex-wrap justify-content-end gap-2 mt-3">
          <button className="btn btn-outline-secondary btn-sm" disabled={dialog?.busy} onClick={close}>Cancel</button>
          <button className="btn btn-primary btn-sm" onClick={() => void confirm()} disabled={!online || !counts || dialog?.busy || (dialog?.action === 'submit' && (counts.open > 0 || counts.completed === 0))}>{dialog?.busy ? 'Saving...' : dialog?.action === 'unsubmit' ? 'Confirm Unsubmit' : 'Confirm Submit'}</button>
        </div>
      </div>
    </Modal>
  </Card>
}
