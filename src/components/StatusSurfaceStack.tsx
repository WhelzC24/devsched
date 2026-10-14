import InstallPrompt from './InstallPrompt'
import NotificationPermissionPrompt from './NotificationPermissionPrompt'
import OfflineIndicator from './OfflineIndicator'
import OfflineSyncPanel from './OfflineSyncPanel'

export default function StatusSurfaceStack({ suppressed }: { suppressed: boolean }) {
  return (
    <div className="status-surface-stack" data-testid="status-surface-stack" aria-live="polite">
      <InstallPrompt suppressed={suppressed} />
      <NotificationPermissionPrompt suppressed={suppressed} />
      <OfflineSyncPanel suppressed={suppressed} />
      <OfflineIndicator suppressed={suppressed} />
    </div>
  )
}
