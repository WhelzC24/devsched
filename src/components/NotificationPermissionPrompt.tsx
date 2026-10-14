import { useState } from 'react'
import { Bell, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/base/buttons/button'
import { Card } from '@/components/base/card/card'
import usePushNotifications from '@/hooks/usePushNotifications'
import useAuth from '@/hooks/useAuth'

const DISMISS_KEY = 'devsched-notif-prompt-dismissed'

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

function persistDismissal() {
  try {
    localStorage.setItem(DISMISS_KEY, '1')
  } catch {
    // The prompt is still dismissed in memory when browser storage is unavailable.
  }
}

/**
 * Opt-in banner for Web Push. Mirrors `InstallPrompt`'s structure exactly; both are rendered
 * in-flow inside the shared `StatusSurfaceStack`, which handles fixed positioning
 * and stacking so persistent PWA status surfaces never overlap.
 * Dismissal is UI-chrome only (persisted separately from the actual subscription in
 * `notification_settings`) — a dismissed user can still re-enable push from Preferences.
 */
export default function NotificationPermissionPrompt({ suppressed = false }: { suppressed?: boolean }) {
  const { user } = useAuth()
  const { permission, subscribe } = usePushNotifications()
  const [dismissed, setDismissed] = useState(readDismissed)
  const [enabling, setEnabling] = useState(false)

  function dismiss() {
    setDismissed(true)
    persistDismissal()
  }

  async function enable() {
    setEnabling(true)
    try {
      await subscribe()
    } catch (error) {
      toast.error('Notifications were not enabled', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setEnabling(false)
    }
  }

  const supported = typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window

  if (suppressed || !user || !supported || dismissed || permission === 'granted' || permission === 'denied') return null

  return (
    <Card
      role="status"
      className="pwa-notification-prompt d-flex align-items-center gap-3 shadow-lg"
      style={{ maxWidth: 384 }}
    >
      <div className="d-flex align-items-center justify-content-center rounded-3 bg-primary bg-opacity-10 text-primary flex-shrink-0" style={{ width: 40, height: 40 }}>
        <Bell size={20} />
      </div>
      <div className="flex-grow-1" style={{ minWidth: 0 }}>
        <p className="small fw-semibold mb-0">Enable Notifications</p>
        <p className="text-secondary mb-0" style={{ fontSize: 'var(--text-xs)' }}>Get notified about due dates, assignments, and announcements.</p>
      </div>
      <Button color="primary" size="sm" onClick={enable} isDisabled={enabling}>
        {enabling ? 'Enabling…' : 'Enable'}
      </Button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss notification prompt"
        className="btn btn-link flex-shrink-0 text-secondary p-1"
      >
        <X size={16} />
      </button>
    </Card>
  )
}
