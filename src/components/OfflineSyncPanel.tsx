import { Copy, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useOfflineSync } from '../hooks/useOfflineSync'
import { isStalePersonalTaskMutation } from '../features/tasks/offlineTaskCommands'
import { isStaleProjectMutation } from '../features/projects/offlineProjectCommands'

export default function OfflineSyncPanel({ suppressed = false }: { suppressed?: boolean }) {
  const {
    pending,
    needsAttention,
    needsAttentionMutations,
    syncing,
    syncStartedAt,
    sync,
    discardMutation,
    refreshMutation,
    retryMutation,
    keepMutationAsDraft,
    isOnline,
  } = useOfflineSync({ suppressFeedback: suppressed })
  const [waitedForStart, setWaitedForStart] = useState<number | null>(null)
  useEffect(() => {
    if (!syncing || syncStartedAt === null) return
    const timer = window.setTimeout(() => setWaitedForStart(syncStartedAt), Math.max(0, 10000 - (Date.now() - syncStartedAt)))
    return () => window.clearTimeout(timer)
  }, [syncing, syncStartedAt])
  const longWait = syncing && syncStartedAt !== null && waitedForStart === syncStartedAt
  if (suppressed || (!pending && !needsAttention)) return null

  return (
    <aside className="offline-sync-panel p-3 border rounded" aria-live="polite">
      <strong>{needsAttention ? 'Offline changes need attention' : `${pending} change${pending === 1 ? '' : 's'} saved locally`}</strong>
      <p className="mb-2 mt-1 small text-muted">
        {needsAttention
          ? isOnline
            ? 'Resolve a saved change by retrying it when safe, reloading the latest record, keeping a personal-task copy as a draft, or discarding it.'
            : 'Reconnect to retry or reload the latest task. You can still keep a local draft or discard the saved change.'
          : !isOnline ? 'Changes will sync when you reconnect.'
            : longWait ? 'Still waiting for the server. Your change is saved on this device.'
              : syncing ? 'Your saved changes are syncing.' : 'Your changes are saved on this device and waiting to sync.'}
      </p>
      {isOnline && pending > 0 && !needsAttention && <button type="button" className="btn btn-sm btn-outline-primary" disabled={syncing} onClick={() => void sync()}>
        <RefreshCw size={14} className="me-1" />{syncing ? 'Syncing...' : 'Sync now'}
      </button>}
      {needsAttentionMutations.length > 0 && (
        <div className="d-grid gap-2">
          {needsAttentionMutations.map(mutation => (
            <section key={mutation.id} className="border rounded p-2">
              <p className="mb-2 small text-muted">
                Saved {mutation.operation} change{mutation.lastError ? `: ${mutation.lastError}` : ''}
              </p>
              <div className="d-flex flex-wrap gap-2">
                {!(mutation.kind === 'project-task' || mutation.kind === 'project-comment'
                  ? isStaleProjectMutation(mutation)
                  : isStalePersonalTaskMutation(mutation)) && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    disabled={syncing || !isOnline}
                    aria-label={`Retry saved ${mutation.operation} change`}
                    onClick={() => void retryMutation(mutation.id)}
                  >
                    <RefreshCw size={14} className="me-1" />Retry
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  disabled={syncing || !isOnline}
                    aria-label={`Refresh the latest ${mutation.kind === 'project-comment' ? 'comment' : 'task'} after saved ${mutation.operation} change`}
                  onClick={() => void refreshMutation(mutation.id)}
                >
                  <RefreshCw size={14} className="me-1" />Refresh latest
                </button>
                {mutation.kind !== 'project-task' && mutation.kind !== 'project-comment' && mutation.operation !== 'delete' && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={syncing}
                    aria-label={`Keep saved ${mutation.operation} change as a new local draft`}
                    onClick={() => void keepMutationAsDraft(mutation.id)}
                  >
                    <Copy size={14} className="me-1" />Keep as draft
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  disabled={syncing}
                  aria-label={`Discard saved ${mutation.operation} change`}
                  onClick={() => void discardMutation(mutation.id)}
                >
                  <Trash2 size={14} className="me-1" />Discard
                </button>
              </div>
            </section>
          ))}
        </div>
      )}
    </aside>
  )
}
