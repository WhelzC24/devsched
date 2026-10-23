import { useCallback, useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { toast } from 'sonner'
import { RefreshCw } from 'lucide-react'
import { clearUpdateNotice, hasShownUpdateNotice, markUpdateNoticeShown, waitingWorkerIdentity } from './updateNotice'
import useWorkerRecovery from '../hooks/useWorkerRecovery'
import { CDN_RECOVERY_PATH } from '../lib/pwa/cdnRecovery'

/**
 * Registers the service worker via the React-idiomatic `virtual:pwa-register/react` import
 * (registerType: 'prompt' in vite.config.ts). Each waiting worker receives at most one
 * session-scoped notice, so OAuth returns and manual reloads cannot duplicate the same prompt.
 */
export default function UpdateToast({ suppressed = false }: { suppressed?: boolean }) {
  const offlineToastShown = useRef(false)
  const reloadInProgress = useRef(false)
  const updateRequested = useRef(false)
  const newControllerReady = useRef(false)
  const updateToastId = useRef<string | number | undefined>(undefined)
  const suppressedUpdateToastId = useRef<string | number | undefined>(undefined)
  const [waitingWorkerKey, setWaitingWorkerKey] = useState<string | null>(null)
  const identifyWaitingWorker = useCallback((workerUrl: string | null | undefined) => {
    if (!workerUrl) return
    void waitingWorkerIdentity(workerUrl).then(workerKey => {
      newControllerReady.current = false
      setWaitingWorkerKey(current => current === workerKey ? current : workerKey)
    })
  }, [])
  const reloadPage = useCallback(() => {
    if (reloadInProgress.current) return
    reloadInProgress.current = true
    window.location.reload()
  }, [])

  const { onRegistered, onRegisterError, skipWaiting, prepareManualVerification } = useWorkerRecovery({
    onWaiting(worker) {
      identifyWaitingWorker(worker.scriptURL)
      setNeedRefresh(true)
    },
    onBlocked() {
      toast('Secure updates need verification', {
        id: 'devsched-cdn-verification',
        description: 'Your work stays open. Verify your connection in a separate tab, then return here.',
        duration: Infinity,
        action: {
          label: 'Verify',
          onClick: event => {
            event.preventDefault()
            prepareManualVerification()
            window.open(CDN_RECOVERY_PATH, '_blank', 'noopener,noreferrer')
          },
        },
      })
    },
    onHealthy() { toast.dismiss('devsched-cdn-verification') },
  })

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onNeedReload: reloadPage,
    onNeedRefresh() {
      void navigator.serviceWorker?.getRegistration().then(registration => {
        identifyWaitingWorker(registration?.waiting?.scriptURL)
      })
    },
    onRegisteredSW(_url, registration) {
      // An active worker is not update evidence. Only a genuine waiting worker
      // gets an identity and therefore a once-per-session update prompt.
      identifyWaitingWorker(registration?.waiting?.scriptURL)
      if (registration) onRegistered(registration)
    },
    onRegisterError,
  })

  useEffect(() => {
    if (suppressed || !offlineReady || offlineToastShown.current) return
    offlineToastShown.current = true
    toast.success('DevSched is ready to work offline', { duration: 4000 })
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady, suppressed])

  useEffect(() => {
    if (!waitingWorkerKey || !navigator.serviceWorker) return
    const onControllerChange = () => {
      newControllerReady.current = true
      clearUpdateNotice(waitingWorkerKey)
      setNeedRefresh(false)
      setWaitingWorkerKey(null)
      // Workbox can classify a worker activated by another tab as external,
      // omitting its update-only reload callback. An accepted update must
      // still reload once the new worker actually controls this page.
      if (updateRequested.current) reloadPage()
    }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
  }, [reloadPage, setNeedRefresh, waitingWorkerKey])

  useEffect(() => {
    if (!suppressed || updateToastId.current == null) return
    const toastId = updateToastId.current
    updateToastId.current = undefined
    suppressedUpdateToastId.current = toastId
    if (waitingWorkerKey) clearUpdateNotice(waitingWorkerKey)
    toast.dismiss(toastId)
  }, [suppressed, waitingWorkerKey])

  useEffect(() => {
    if (!needRefresh || suppressed || updateRequested.current || !waitingWorkerKey || hasShownUpdateNotice(waitingWorkerKey)) return

    markUpdateNoticeShown(waitingWorkerKey)
    const toastId = toast('Update available', {
      className: 'pwa-update-toast',
      description: 'A new version of DevSched is ready.',
      duration: Infinity,
      icon: <RefreshCw size={16} />,
      action: {
        label: 'Reload',
        onClick: () => {
          updateRequested.current = true
          clearUpdateNotice(waitingWorkerKey)
          setNeedRefresh(false)
          if (newControllerReady.current) {
            reloadPage()
            return
          }
          if (skipWaiting()) return
          void updateServiceWorker().catch(() => {
            updateRequested.current = false
            clearUpdateNotice(waitingWorkerKey)
            setNeedRefresh(true)
          })
        },
      },
      onDismiss: () => {
        if (suppressedUpdateToastId.current === toastId) {
          suppressedUpdateToastId.current = undefined
          return
        }
        if (updateToastId.current === toastId) updateToastId.current = undefined
        updateRequested.current = false
        setNeedRefresh(false)
      },
    })
    updateToastId.current = toastId
  }, [needRefresh, reloadPage, setNeedRefresh, skipWaiting, suppressed, updateServiceWorker, waitingWorkerKey])

  return null
}
