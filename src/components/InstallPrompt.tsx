import { Button as UiButton } from '@/components/ui/button'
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
    // Storage can be blocked in private or restricted browser contexts. The
    // in-memory dismissed state still prevents this prompt during the session.
  }
}

function clearDismissal() {
  try {
    localStorage.removeItem(DISMISS_KEY)
  } catch {
    // The in-memory dismissed state is still cleared when storage is blocked.
  }
}

/**
 * Custom "Add to Home Screen" banner. Chrome/Edge/Android fire `beforeinstallprompt`,
 * which we intercept and replay from our own button so the OS-native mini-infobar never
 * appears unprompted. iOS Safari never fires that event, so it gets a one-time manual
 * instruction banner instead (Share -> Add to Home Screen).
 */
export default function InstallPrompt({ suppressed = false }: { suppressed?: boolean }) {
  const [deferredEvent, setDeferredEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const showIosHint = isIos()
  const [dismissed, setDismissed] = useState(readDismissed)
  const [manualRequested, setManualRequested] = useState(false)

  useEffect(() => {
    if (isStandalone()) return

    function onBeforeInstallPrompt(event: Event) {
      event.preventDefault()
      setDeferredEvent(event as BeforeInstallPromptEvent)
    }

    function onInstallRequest() {
      clearDismissal()
      setDismissed(false)
      setManualRequested(true)
    }

    function onInstalled() {
      setDeferredEvent(null)
      setDismissed(true)
      setManualRequested(false)
      persistDismissal()
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    window.addEventListener('devsched-request-install-prompt', onInstallRequest)
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      window.removeEventListener('devsched-request-install-prompt', onInstallRequest)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  function dismiss() {
    setDismissed(true)
    setManualRequested(false)
    persistDismissal()
  }

  async function install() {
    if (!deferredEvent) return
    await deferredEvent.prompt()
    const { outcome } = await deferredEvent.userChoice
    setDeferredEvent(null)
    if (outcome === 'accepted') dismiss()
  }

  if (suppressed || isStandalone() || dismissed || (!deferredEvent && !showIosHint && !manualRequested)) return null

  return (
    <Card
      role="status"
      className="pwa-install-prompt tw:flex tw:items-center tw:gap-4 tw:shadow-lg"
      style={{ maxWidth: 384 }}
    >
      <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg tw:bg-primary tw:text-primary-foreground tw:shrink-0" style={{ width: 40, height: 40 }}>
        <Download size={20} />
      </div>
      <div className="tw:grow" style={{ minWidth: 0 }}>
        <p className="tw:text-sm tw:font-semibold tw:mb-0">Install DevSched</p>
        {deferredEvent ? (
          <p className="tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>Add it to your home screen for quick, offline-ready access.</p>
        ) : showIosHint ? (
          <p className="tw:mb-0 tw:flex tw:flex-wrap tw:items-center tw:gap-1" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>
            Tap <Share className="tw:inline" size={12} /> then <SquarePlus className="tw:inline" size={12} /> "Add to Home Screen".
          </p>
        ) : (
          <p className="tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>
            Open your browser menu and choose "Install DevSched" or "Install app". If unavailable, try a supported browser.
          </p>
        )}
      </div>
      {deferredEvent && (
        <Button color="primary" size="sm" onClick={() => void install()} className="tw:shrink-0">
          Install
        </Button>
      )}
      <UiButton variant="ghost"
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
        className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:shrink-0 tw:text-muted-foreground tw:p-1"
      >
        <X size={16} />
      </UiButton>
    </Card>
  )
}
