import { Button as UiButton } from '@/components/ui/button'
import { Copy, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useOfflineSync } from '../hooks/useOfflineSync'
import { isStalePersonalTaskMutation } from '../features/tasks/offlineTaskCommands'
import { isStaleProjectMutation } from '../features/projects/offlineProjectCommands'
import OfflineStorageProtection from './OfflineStorageProtection'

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
    <aside data-ds-ui="" className="offline-sync-panel tw:p-4 tw:border tw:rounded-md" aria-live="polite">
      <strong>{needsAttention ? 'Offline changes need attention' : `${pending} change${pending === 1 ? '' : 's'} saved locally`}</strong>
      <p className="tw:mb-2 tw:mt-1 tw:text-sm tw:text-muted-foreground">
        {needsAttention
          ? isOnline
            ? 'Resolve a saved change by retrying it when safe, reloading the latest record, keeping a personal-task copy as a draft, or discarding it.'
            : 'Reconnect to retry or reload the latest task. You can still keep a local draft or discard the saved change.'
          : !isOnline ? 'Changes will sync when you reconnect.'
            : longWait ? 'Still waiting for the server. Your change is saved on this device.'
              : syncing ? 'Your saved changes are syncing.' : 'Your changes are saved on this device and waiting to sync.'}
      </p>
      {isOnline && pending > 0 && !needsAttention && <UiButton variant="outline" type="button" className="tw:text-sm" disabled={syncing} onClick={() => void sync()}>
        <RefreshCw size={14} className="tw:mr-1" />{syncing ? 'Syncing...' : 'Sync now'}
      </UiButton>}
      <OfflineStorageProtection />
      {needsAttentionMutations.length > 0 && (
        <div className="tw:grid tw:gap-2">
          {needsAttentionMutations.map(mutation => (
            <section key={mutation.id} className="tw:border tw:rounded-md tw:p-2">
              <p className="tw:mb-2 tw:text-sm tw:text-muted-foreground">
                Saved {mutation.operation} change{mutation.lastError ? `: ${mutation.lastError}` : ''}
              </p>
              <div className="tw:flex tw:flex-wrap tw:gap-2">
                {!(mutation.kind === 'project-task' || mutation.kind === 'project-comment'
                  ? isStaleProjectMutation(mutation)
                  : isStalePersonalTaskMutation(mutation)) && (
                  <UiButton variant="outline"
                    type="button"
                    className="tw:text-sm"
                    disabled={syncing || !isOnline}
                    aria-label={`Retry saved ${mutation.operation} change`}
                    onClick={() => void retryMutation(mutation.id)}
                  >
                    <RefreshCw size={14} className="tw:mr-1" />Retry
                  </UiButton>
                )}
                <UiButton variant="outline"
                  type="button"
                  className="tw:text-sm tw:border tw:rounded-md tw:px-3 tw:py-2"
                  disabled={syncing || !isOnline}
                    aria-label={`Refresh the latest ${mutation.kind === 'project-comment' ? 'comment' : 'task'} after saved ${mutation.operation} change`}
                  onClick={() => void refreshMutation(mutation.id)}
                >
                  <RefreshCw size={14} className="tw:mr-1" />Refresh latest
                </UiButton>
                {mutation.kind !== 'project-task' && mutation.kind !== 'project-comment' && mutation.operation !== 'delete' && (
                  <UiButton variant="outline"
                    type="button"
                    className="tw:text-sm tw:border tw:rounded-md tw:px-3 tw:py-2"
                    disabled={syncing}
                    aria-label={`Keep saved ${mutation.operation} change as a new local draft`}
                    onClick={() => void keepMutationAsDraft(mutation.id)}
                  >
                    <Copy size={14} className="tw:mr-1" />Keep as draft
                  </UiButton>
                )}
                <UiButton variant="outline"
                  type="button"
                  className="tw:text-sm tw:text-destructive"
                  disabled={syncing}
                  aria-label={`Discard saved ${mutation.operation} change`}
                  onClick={() => void discardMutation(mutation.id)}
                >
                  <Trash2 size={14} className="tw:mr-1" />Discard
                </UiButton>
              </div>
            </section>
          ))}
        </div>
      )}
    </aside>
  )
}
