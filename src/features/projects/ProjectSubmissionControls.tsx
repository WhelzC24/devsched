import './project-presentation.css'
import { Button as UiButton } from '@/components/ui/button'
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
    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-4">
      <div style={{ minWidth: 0 }}>
        <h3 ref={statusRef} tabIndex={-1} className="tw:text-sm tw:font-semibold tw:mb-1">Project submission</h3>
        <p className="tw:text-sm tw:mb-0" aria-live="polite">{submitted
          ? `Submitted${project.submitted_by_name ? ` by ${project.submitted_by_name}` : project.submitted_by === accountId ? ' by you' : ''}${project.submitted_at ? ` on ${formatAcademicDateTime(project.submitted_at)}` : ''}.`
          : 'In progress. Student submission is separate from task completion.'}</p>
      </div>
      {canSubmit && <UiButton variant="default" className="tw:text-sm" disabled={!online || cannotSubmit || Boolean(dialog?.busy)} onClick={() => open('submit')}>Submit Project</UiButton>}
      {canUnsubmit && <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm" disabled={!online || Boolean(dialog?.busy)} onClick={() => open('unsubmit')}>Unsubmit Project</UiButton>}
    </div>
    {submitted && <p className="tw:text-sm tw:text-muted-foreground tw:mt-2 tw:mb-0">Task editing is locked. The current student leader or owner can unsubmit to reopen work.</p>}
    {!online && (canSubmit || canUnsubmit) && <p className="tw:text-sm tw:text-muted-foreground tw:mt-2 tw:mb-0">Reconnect to submit or unsubmit this project.</p>}
    {canSubmit && localState?.blocked && !localState.error && <p className="tw:text-sm tw:text-muted-foreground tw:mt-2 tw:mb-0">Resolve saved task changes in Sync before submitting.</p>}
    {canSubmit && localState?.error && <div className="tw:text-sm tw:mt-2" role="alert">{localState.error} <UiButton variant="ghost" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm tw:p-0" onClick={() => void checkLocal()}>Retry check</UiButton></div>}
    {historyUnavailable && <p className="tw:text-sm tw:text-muted-foreground tw:mt-2 tw:mb-0">Submission history is unavailable right now. {onRefreshHistory && <UiButton variant="ghost" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm tw:p-0" disabled={!online} onClick={() => void onRefreshHistory()}>Retry history</UiButton>}</p>}
    {Boolean(history?.length) && <details className="tw:text-sm tw:mt-4"><summary>Submission history</summary><ol className="tw:mb-0 tw:mt-2 tw:pl-4">{history!.map(event => <li key={event.id} className="tw:mb-1">{event.action === 'submit' ? 'Submitted' : 'Unsubmitted'} by {event.actor_name || 'a former student'} on {formatAcademicDateTime(event.created_at)}.</li>)}</ol></details>}
    <Modal isOpen={Boolean(dialog)} onClose={close} ariaLabelledBy={titleId} focusFallbackRef={statusRef}>
      <div>
        <h2 id={titleId} className="tw:text-xl tw:font-semibold">{dialog?.action === 'unsubmit' ? 'Unsubmit this project?' : 'Submit this project?'}</h2>
        <p className="tw:text-sm">{dialog?.action === 'unsubmit' ? 'Reopens task editing. Saved changes needing attention still require an explicit retry or discard.' : 'Declares that your project work is finished. Task editing stays locked until you unsubmit.'}</p>
        {counts ? <ul className="tw:text-sm tw:pl-4"><li>{counts.completed} completed {counts.completed === 1 ? 'task' : 'tasks'}</li><li>{counts.cancelled} cancelled {counts.cancelled === 1 ? 'task' : 'tasks'}</li><li>{counts.open} open {counts.open === 1 ? 'task' : 'tasks'}</li></ul> : !dialog?.error && <p className="tw:text-sm">Checking current task counts...</p>}
        {dialog?.action === 'submit' && counts && (counts.open > 0 || counts.completed === 0) && <p className="tw:text-sm tw:text-muted-foreground">Complete at least one task and close all open tasks before submitting. Cancelled tasks do not count as completed.</p>}
        {dialog?.error && <p className="tw:text-sm tw:text-destructive" role="alert">{dialog.error}</p>}
        {dialog && !counts && dialog.error && <UiButton variant="ghost" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:text-sm" onClick={() => void loadCounts(dialog)}>Retry counts</UiButton>}
        <div className="tw:flex tw:flex-wrap tw:justify-end tw:gap-2 tw:mt-4">
          <UiButton variant="outline" className="tw:border tw:rounded-md tw:px-3 tw:py-2 tw:text-sm" disabled={dialog?.busy} onClick={close}>Cancel</UiButton>
          <UiButton variant="default" className="tw:text-sm" onClick={() => void confirm()} disabled={!online || !counts || dialog?.busy || (dialog?.action === 'submit' && (counts.open > 0 || counts.completed === 0))}>{dialog?.busy ? 'Saving...' : dialog?.action === 'unsubmit' ? 'Confirm Unsubmit' : 'Confirm Submit'}</UiButton>
        </div>
      </div>
    </Modal>
  </Card>
}
