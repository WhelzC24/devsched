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
      className="position-fixed bottom-0 end-0 m-3 d-flex align-items-center gap-3 shadow-lg"
      style={{ zIndex: 1040, maxWidth: 384 }}
    >
      <div className="d-flex align-items-center justify-content-center rounded-3 bg-primary bg-opacity-10 text-primary flex-shrink-0" style={{ width: 40, height: 40 }}>
        <Download size={20} />
      </div>
      <div className="flex-grow-1" style={{ minWidth: 0 }}>
        <p className="small fw-semibold mb-0">Install DevSched</p>
        {deferredEvent ? (
          <p className="text-secondary mb-0" style={{ fontSize: '0.7rem' }}>Add it to your home screen for quick, offline-ready access.</p>
        ) : (
          <p className="text-secondary mb-0 d-flex flex-wrap align-items-center gap-1" style={{ fontSize: '0.7rem' }}>
            Tap <Share className="d-inline" size={12} /> then <SquarePlus className="d-inline" size={12} /> "Add to Home Screen".
          </p>
        )}
      </div>
      {deferredEvent && (
        <Button color="primary" size="sm" onClick={() => void install()} className="flex-shrink-0">
          Install
        </Button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
        className="btn btn-link flex-shrink-0 text-secondary p-1"
      >
        <X size={16} />
      </button>
    </Card>
  )
}
