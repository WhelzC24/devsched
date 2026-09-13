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
    // An OAuth return can attach this page to an already-active service worker.
    // vite-plugin-pwa treats that controller change as external and otherwise
    // reloads the page. Keep the prompt-driven Reload action below as the sole
    // point where an update is allowed to interrupt the user.
    onNeedReload: () => undefined,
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
    if (!needRefresh) return
    toast('Update available', {
      className: 'pwa-update-toast',
      description: 'A new version of DevSched is ready.',
      duration: Infinity,
      icon: <RefreshCw size={16} />,
      action: {
        label: 'Reload',
        onClick: () => {
          setNeedRefresh(false)

          const onControllerChange = () => {
            reloadPage()
          }

          navigator.serviceWorker.addEventListener('controllerchange', onControllerChange, { once: true })
          void updateServiceWorker().catch(() => {
            navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
            setNeedRefresh(true)
          })
        },
      },
      onDismiss: () => setNeedRefresh(false),
    })
  }, [needRefresh, reloadPage, setNeedRefresh, updateServiceWorker])

  return null
}
