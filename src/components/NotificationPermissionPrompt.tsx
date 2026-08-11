import { useState } from 'react'
import { Bell, X } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'
import { Card } from '@/components/base/card/card'
import usePushNotifications from '@/hooks/usePushNotifications'
import useAuth from '@/hooks/useAuth'

const DISMISS_KEY = 'devsched-notif-prompt-dismissed'

/**
 * Opt-in banner for Web Push. Mirrors `InstallPrompt`'s structure exactly, stacked above it
 * (`bottom-40`/`right-6 bottom-24` on desktop) so the two banners never overlap. Dismissal is
 * UI-chrome only (persisted separately from the actual subscription in `notification_settings`)
 * — a dismissed user can still re-enable push from Preferences.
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
    } finally {
      setEnabling(false)
    }
  }

  const supported = typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window

  if (!user || !supported || dismissed || permission === 'granted' || permission === 'denied') return null

  return (
    <Card
      role="status"
      className="fixed inset-x-4 bottom-40 z-40 mx-auto flex max-w-sm items-center gap-3 shadow-xl md:inset-x-auto md:right-6 md:bottom-24"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
        <Bell className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-deep-50">Enable Notifications</p>
        <p className="text-[11px] text-deep-400">Get notified about due dates, assignments, and announcements.</p>
      </div>
      <Button color="primary" size="sm" onClick={enable} isDisabled={enabling}>
        {enabling ? 'Enabling…' : 'Enable'}
      </Button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss notification prompt"
        className="shrink-0 rounded-md p-1 text-deep-400 hover:bg-surface-warm hover:text-deep-100 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
    </Card>
  )
}
