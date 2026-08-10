import { useEffect, useState } from 'react'
import { Download, Share, SquarePlus, X } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'
import { Card } from '@/components/base/card/card'

const DISMISS_KEY = 'devsched-install-dismissed'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

/**
 * Custom "Add to Home Screen" banner. Chrome/Edge/Android fire `beforeinstallprompt`,
 * which we intercept and replay from our own button so the OS-native mini-infobar never
 * appears unprompted. iOS Safari never fires that event, so it gets a one-time manual
 * instruction banner instead (Share -> Add to Home Screen).
 */
export default function InstallPrompt() {
  const [deferredEvent, setDeferredEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosHint] = useState(isIos)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1')

  useEffect(() => {
    if (isStandalone() || dismissed) return

    function onBeforeInstallPrompt(event: Event) {
      event.preventDefault()
      setDeferredEvent(event as BeforeInstallPromptEvent)
    }

    function onInstalled() {
      setDeferredEvent(null)
      setDismissed(true)
      localStorage.setItem(DISMISS_KEY, '1')
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [dismissed])

  function dismiss() {
    setDismissed(true)
    localStorage.setItem(DISMISS_KEY, '1')
  }

  async function install() {
    if (!deferredEvent) return
    await deferredEvent.prompt()
    const { outcome } = await deferredEvent.userChoice
    setDeferredEvent(null)
    if (outcome === 'accepted') dismiss()
  }

  if (dismissed || (!deferredEvent && !showIosHint)) return null

  return (
    <Card
      role="status"
      className="fixed inset-x-4 bottom-24 z-40 mx-auto flex max-w-sm items-center gap-3 shadow-xl md:inset-x-auto md:right-6 md:bottom-6"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
        <Download className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-deep-50">Install DevSched</p>
        {deferredEvent ? (
          <p className="text-[11px] text-deep-400">Add it to your home screen for quick, offline-ready access.</p>
        ) : (
          <p className="text-[11px] text-deep-400 inline-flex flex-wrap items-center gap-1">
            Tap <Share className="inline h-3 w-3" /> then <SquarePlus className="inline h-3 w-3" /> "Add to Home Screen".
          </p>
        )}
      </div>
      {deferredEvent && (
        <Button color="primary" size="sm" onClick={install}>
          Install
        </Button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
        className="shrink-0 rounded-md p-1 text-deep-400 hover:bg-surface-warm hover:text-deep-100 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
    </Card>
  )
}
