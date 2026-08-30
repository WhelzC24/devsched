import { WifiOff, Wifi } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'
import { Card } from '@/components/base/card/card'
import useOnlineStatus from '@/hooks/useOnlineStatus'

/**
 * Precached by the service worker (`navigateFallback` in vite.config.ts) and served for any
 * navigation Workbox can't resolve while offline — the branded alternative to the browser's
 * generic "no internet" page. Cached views the user already visited stay reachable via
 * runtime-cached routes; this page only appears for genuinely un-cached destinations.
 *
 * The page watches connectivity rather than rendering a fixed message: without it, a user whose
 * connection returns keeps staring at "You're offline" and has to guess that the button now works.
 */
export default function Offline() {
  const isOnline = useOnlineStatus()

  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center px-4 text-center"
      style={{ minHeight: '100vh', gap: 24, backgroundColor: 'var(--color-canvas)' }}
    >
      {/* The 192px icon, not the 2048px source: this page is the one that has to
          render from cache on a bad connection, so it should not pull a 105 KB
          image to draw a 48px mark. */}
      <img src="/icons/devsched-192.png" alt="DevSched" width={48} height={48} style={{ width: 48, height: 48 }} />
      <Card style={{ maxWidth: 384 }}>
        <div
          className="mx-auto mb-4 d-flex align-items-center justify-content-center rounded-circle"
          style={{
            width: 48,
            height: 48,
            backgroundColor: isOnline
              ? 'color-mix(in srgb, var(--color-emerald) 10%, transparent)'
              : 'color-mix(in srgb, var(--color-amber) 10%, transparent)',
            color: isOnline ? 'var(--color-emerald-dark)' : 'var(--color-amber-dark)',
          }}
        >
          {isOnline ? <Wifi size={24} /> : <WifiOff size={24} />}
        </div>
        <h1 className="fs-5 fw-bold" style={{ color: 'var(--color-deep-50)' }}>
          {isOnline ? 'You\u2019re back online' : 'You\u2019re offline'}
        </h1>
        <p className="mt-2" style={{ fontSize: '0.875rem', color: 'var(--color-deep-300)' }}>
          {isOnline
            ? 'Your connection is back. Continue to load the page you were trying to open.'
            : 'This page hasn\u2019t been saved for offline use yet. Pages you\u2019ve already visited stay available — reconnect to load anything new.'}
        </p>
        {/* aria-live so a screen reader is told the connection returned; the visual change alone
            is silent, and this page is exactly where a user is waiting for that news. */}
        <p aria-live="polite" className="visually-hidden">
          {isOnline ? 'Connection restored.' : 'No network connection.'}
        </p>
        <Button color="primary" size="sm" className="mt-5 w-100" onClick={() => window.location.reload()}>
          {isOnline ? 'Continue' : 'Try Again'}
        </Button>
      </Card>
    </div>
  )
}
