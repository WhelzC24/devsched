import { useCallback, useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { toast } from 'sonner'
import { RefreshCw } from 'lucide-react'

/**
 * Registers the service worker via the React-idiomatic `virtual:pwa-register/react` import
 * (registerType: 'prompt' in vite.config.ts, so updates never apply silently). Surfaces both
 * "app is ready to work offline" and "a new version is available" as sonner toasts instead of
 * the old auto-reloading behavior — the user stays in control of when a reload interrupts them.
 */
export default function UpdateToast() {
  const offlineToastShown = useRef(false)
  const reloadInProgress = useRef(false)
  const updateRequested = useRef(false)
  const reloadPage = useCallback(() => {
    if (reloadInProgress.current) return
    reloadInProgress.current = true
    window.location.reload()
  }, [])

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // Let vite-plugin-pwa reload after the waiting worker takes control. Using
    // its controlling callback avoids racing a separate navigator listener with
    // OAuth redirects, which can leave the old worker waiting and re-show this
    // prompt on the next sign-in return.
    onNeedReload: reloadPage,
    onRegisteredSW(_url, registration) {
      // Poll for a new service worker roughly hourly so long-lived tabs still learn about updates.
      if (!registration) return
      window.setInterval(() => void registration.update(), 60 * 60 * 1000)
    },
  })

  useEffect(() => {
    if (offlineReady && !offlineToastShown.current) {
      offlineToastShown.current = true
      toast.success('DevSched is ready to work offline', { duration: 4000 })
      setOfflineReady(false)
    }
  }, [offlineReady, setOfflineReady])

  useEffect(() => {
    if (!needRefresh || updateRequested.current) return
    toast('Update available', {
      className: 'pwa-update-toast',
      description: 'A new version of DevSched is ready.',
      duration: Infinity,
      icon: <RefreshCw size={16} />,
      action: {
        label: 'Reload',
        onClick: () => {
          updateRequested.current = true
          setNeedRefresh(false)
          void updateServiceWorker().catch(() => {
            updateRequested.current = false
            setNeedRefresh(true)
          })
        },
      },
      onDismiss: () => {
        updateRequested.current = false
        setNeedRefresh(false)
      },
    })
  }, [needRefresh, reloadPage, setNeedRefresh, updateServiceWorker])

  return null
}
