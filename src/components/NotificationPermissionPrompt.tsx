import { useState } from 'react'
import { Bell, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/base/buttons/button'
import { Card } from '@/components/base/card/card'
import usePushNotifications from '@/hooks/usePushNotifications'
import useAuth from '@/hooks/useAuth'

const DISMISS_KEY = 'devsched-notif-prompt-dismissed'

/**
 * Opt-in banner for Web Push. Mirrors `InstallPrompt`'s structure exactly; both are rendered
 * in-flow inside the shared `.pwa-banner-stack` container (see App.tsx's `ChromeOverlays`),
 * which handles fixed positioning and stacking so the two banners never overlap.
 * Dismissal is UI-chrome only (persisted separately from the actual subscription in
 * `notification_settings`) — a dismissed user can still re-enable push from Preferences.
 */
export default function NotificationPermissionPrompt() {
  const { user } = useAuth()
  const { permission, subscribe } = usePushNotifications()
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1')
  const [enabling, setEnabling] = useState(false)

  function dismiss() {
    setDismissed(true)
    localStorage.setItem(DISMISS_KEY, '1')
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

  if (!user || !supported || dismissed || permission === 'granted' || permission === 'denied') return null

  return (
    <Card
      role="status"
      className="d-flex align-items-center gap-3 shadow-lg"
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
