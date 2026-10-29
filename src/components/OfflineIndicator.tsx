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
export default function OfflineIndicator({ suppressed = false }: { suppressed?: boolean }) {
  const isOnline = useOnlineStatus()
  const wasOnline = useRef(isOnline)

  useEffect(() => {
    if (suppressed || wasOnline.current === isOnline) {
      wasOnline.current = isOnline
      return
    }
    wasOnline.current = isOnline
    if (isOnline) {
      toast.success('Back online', { duration: 2500 })
    } else {
      toast.error('You are offline', { description: 'Supported changes are saved on this device and sync when you reconnect. Other actions require a connection.', duration: 4000 })
    }
  }, [isOnline, suppressed])

  if (suppressed || isOnline) return null

  return (
    <div data-ds-ui=""
      role="status"
      className="offline-indicator tw:flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-warning-foreground/30 tw:bg-warning tw:text-warning-foreground tw:px-4 tw:py-2 tw:font-semibold tw:shadow-sm"
      style={{ fontSize: '.8125rem' }}
    >
      <WifiOff size={14} />
      Offline - supported changes save on this device
    </div>
  )
}
