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
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-canvas px-6 text-center">
      <img src="/DevSchedIcon.png" alt="DevSched" className="h-12 w-12" />
      <Card className="max-w-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber/10 text-amber-dark">
          <WifiOff className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold text-deep-50">You're offline</h1>
        <p className="mt-2 text-sm text-deep-300">
          This page hasn't been saved for offline use yet. Pages you've already visited stay available — reconnect to load anything new.
        </p>
        <Button color="primary" size="sm" className="mt-5 w-full justify-center" onClick={() => window.location.reload()}>
          Try Again
        </Button>
      </Card>
    </div>
  )
}
