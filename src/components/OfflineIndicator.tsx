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
      className="position-fixed top-0 start-50 translate-middle-x mt-2 d-flex align-items-center gap-2 rounded-pill border border-warning-subtle bg-warning-subtle text-warning-emphasis px-3 py-2 fw-semibold shadow"
      style={{ zIndex: 1050, fontSize: '0.7rem' }}
    >
      <WifiOff size={14} />
      Offline
    </div>
  )
}
