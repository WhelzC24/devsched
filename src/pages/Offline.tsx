import { WifiOff } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'
import { Card } from '@/components/base/card/card'

/**
 * Precached by the service worker (`navigateFallback` in vite.config.ts) and served for any
 * navigation Workbox can't resolve while offline — the branded alternative to the browser's
 * generic "no internet" page. Cached views the user already visited stay reachable via
 * runtime-cached routes; this page only appears for genuinely un-cached destinations.
 */
export default function Offline() {
  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center px-4 text-center"
      style={{ minHeight: '100vh', gap: 24, backgroundColor: 'var(--color-canvas)' }}
    >
      <img src="/DevSchedIcon.png" alt="DevSched" style={{ width: 48, height: 48 }} />
      <Card style={{ maxWidth: 384 }}>
        <div
          className="mx-auto mb-4 d-flex align-items-center justify-content-center rounded-circle"
          style={{ width: 48, height: 48, backgroundColor: 'color-mix(in srgb, var(--color-amber) 10%, transparent)', color: 'var(--color-amber-dark)' }}
        >
          <WifiOff size={24} />
        </div>
        <h1 className="fs-5 fw-bold" style={{ color: 'var(--color-deep-50)' }}>You&rsquo;re offline</h1>
        <p className="mt-2" style={{ fontSize: '0.875rem', color: 'var(--color-deep-300)' }}>
          This page hasn&rsquo;t been saved for offline use yet. Pages you&rsquo;ve already visited stay available — reconnect to load anything new.
        </p>
        <Button color="primary" size="sm" className="mt-5 w-100" onClick={() => window.location.reload()}>
          Try Again
        </Button>
      </Card>
    </div>
  )
}
