import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { WifiOff } from 'lucide-react'
import useOnlineStatus from '@/hooks/useOnlineStatus'

/**
 * Fixed, persistent "You're offline" pill shown for the whole time the browser is offline,
 * plus a one-shot toast on each online<->offline transition. Standalone (not wired into
 * Layout.tsx) so it renders identically across every role's shell without touching that
 * already-complex file.
 */
export default function OfflineIndicator() {
  const isOnline = useOnlineStatus()
  const wasOnline = useRef(isOnline)

  useEffect(() => {
    if (wasOnline.current === isOnline) return
    wasOnline.current = isOnline
    if (isOnline) {
      toast.success('Back online', { duration: 2500 })
    } else {
      toast.error('You are offline', { description: 'Some actions may be unavailable until your connection returns.', duration: 4000 })
    }
  }, [isOnline])

  if (isOnline) return null

  return (
    <div
      role="status"
      className="fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-amber/30 bg-amber/10 px-3 py-1.5 text-[11px] font-semibold text-amber-dark shadow-md md:top-4"
    >
      <WifiOff className="h-3.5 w-3.5" />
      Offline
    </div>
  )
}
