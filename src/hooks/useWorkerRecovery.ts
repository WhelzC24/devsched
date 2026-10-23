import { useCallback, useEffect, useRef } from 'react'
import { recoverCdnAccess } from '../lib/pwa/cdnRecovery'

type Options = { onWaiting: (worker: ServiceWorker) => void; onBlocked: () => void; onHealthy?: () => void }

/** Retry update checks after normal CDN verification, without reloading the app. */
export default function useWorkerRecovery(options: Options) {
  const callbacks = useRef(options)
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const recovered = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const registeredByWorkbox = useRef(false)
  const mounted = useRef(false)
  const busy = useRef(false)
  const warned = useRef(false)
  const lastCheck = useRef(0)
  const verification = useRef<AbortController | undefined>(undefined)
  const stopObserving = useRef<(() => void) | undefined>(undefined)

  useEffect(() => { callbacks.current = options }, [options])

  const observeRecovered = useCallback((reg: ServiceWorkerRegistration) => {
    stopObserving.current?.()
    const cleanups: Array<() => void> = []
    const noticed = new WeakSet<ServiceWorker>()
    const announce = () => {
      const worker = reg.waiting
      if (mounted.current && worker && !noticed.has(worker)) {
        noticed.add(worker)
        callbacks.current.onWaiting(worker)
      }
    }
    const track = () => {
      const worker = reg.installing
      if (worker) {
        worker.addEventListener('statechange', announce)
        cleanups.push(() => worker.removeEventListener('statechange', announce))
      }
      announce()
    }
    reg.addEventListener('updatefound', track)
    cleanups.push(() => reg.removeEventListener('updatefound', track))
    track()
    stopObserving.current = () => cleanups.forEach(cleanup => cleanup())
  }, [])

  const check = useCallback(async (alreadyFailed = false, failure?: unknown) => {
    if (!mounted.current || busy.current || !navigator.onLine
      || document.visibilityState !== 'visible' || !navigator.serviceWorker) return
    busy.current = true
    lastCheck.current = Date.now()
    const controller = new AbortController()
    verification.current = controller
    let workerFailure = failure
    const notify = () => {
      if (mounted.current && !warned.current) {
        warned.current = true
        callbacks.current.onBlocked()
      }
    }
    const healthy = () => {
      if (mounted.current && !controller.signal.aborted) {
        warned.current = false
        callbacks.current.onHealthy?.()
      }
    }
    try {
      if (!alreadyFailed) {
        try {
          let reg = registration.current ?? await navigator.serviceWorker.getRegistration()
          if (!mounted.current || controller.signal.aborted) return
          if (!reg) reg = await navigator.serviceWorker.register('/sw.js')
          if (!mounted.current || controller.signal.aborted) return
          registration.current = reg
          await reg.update()
          if (mounted.current && !controller.signal.aborted && !registeredByWorkbox.current) {
            recovered.current = reg
            observeRecovered(reg)
          }
          healthy()
          return
        } catch (error) { workerFailure = error }
      }

      const result = await recoverCdnAccess({ signal: controller.signal })
      if (!mounted.current || controller.signal.aborted) return
      if (result === 'restored') {
        const existing = registration.current ?? await navigator.serviceWorker.getRegistration()
        if (!mounted.current || controller.signal.aborted) return
        const reg = existing ?? await navigator.serviceWorker.register('/sw.js')
        if (!mounted.current || controller.signal.aborted) return
        registration.current = reg
        recovered.current = reg
        if (existing) await reg.update()
        if (mounted.current && !controller.signal.aborted) observeRecovered(reg)
        healthy()
      } else if (result === 'failed' || result === 'cooldown' || result === 'unavailable') notify()
      else if (result === 'not-challenge' && workerFailure instanceof Error && /\b403\b/.test(workerFailure.message)) {
        // The CDN can allow ordinary document probes while rejecting worker
        // fetches. Do not auto-verify without evidence, but never strand a
        // confirmed worker 403 without the bounded manual recovery action.
        notify()
      }
    } catch { notify() }
    finally {
      if (verification.current === controller) verification.current = undefined
      busy.current = false
    }
  }, [observeRecovered])

  useEffect(() => {
    mounted.current = true
    const foreground = () => {
      if (Date.now() - lastCheck.current >= 5 * 60 * 1000) void check()
    }
    const online = () => { void check() }
    const interval = window.setInterval(() => { void check() }, 60 * 60 * 1000)
    window.addEventListener('focus', foreground)
    window.addEventListener('online', online)
    document.addEventListener('visibilitychange', foreground)
    return () => {
      mounted.current = false
      verification.current?.abort()
      stopObserving.current?.()
      window.clearInterval(interval)
      window.removeEventListener('focus', foreground)
      window.removeEventListener('online', online)
      document.removeEventListener('visibilitychange', foreground)
    }
  }, [check])

  const onRegistered = useCallback((reg: ServiceWorkerRegistration) => {
    if (mounted.current) {
      registration.current = reg
      registeredByWorkbox.current = true
      lastCheck.current = Date.now()
    }
  }, [])
  const onRegisterError = useCallback((error?: unknown) => { void check(true, error) }, [check])
  const skipWaiting = useCallback(() => {
    const worker = recovered.current?.waiting
    if (!worker?.postMessage) return false
    try {
      worker.postMessage({ type: 'SKIP_WAITING' })
      return true
    } catch { return false }
  }, [])
  const prepareManualVerification = useCallback(() => { lastCheck.current = 0 }, [])

  return { onRegistered, onRegisterError, skipWaiting, prepareManualVerification }
}
