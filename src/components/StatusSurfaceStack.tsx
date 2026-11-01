import InstallPrompt from './InstallPrompt'
import NotificationPermissionPrompt from './NotificationPermissionPrompt'
import OfflineIndicator from './OfflineIndicator'
import OfflineSyncPanel from './OfflineSyncPanel'
import { useLayoutEffect, useRef } from 'react'
import './status-surfaces.css'

export default function StatusSurfaceStack({ suppressed }: { suppressed: boolean }) {
  const stack = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = stack.current
    if (!element) return
    const measure = () => {
      const height = element.childElementCount ? element.getBoundingClientRect().height : 0
      const bottom = Number.parseFloat(getComputedStyle(element).bottom) || 0
      document.documentElement.style.setProperty('--ds-status-clearance', `${height ? Math.ceil(height + bottom + 16) : 0}px`)
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(element)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      document.documentElement.style.removeProperty('--ds-status-clearance')
    }
  }, [suppressed])
  return (
    <div ref={stack} data-ds-ui="" className="status-surface-stack" data-testid="status-surface-stack" aria-live="polite">
      <InstallPrompt suppressed={suppressed} />
      <NotificationPermissionPrompt suppressed={suppressed} />
      <OfflineSyncPanel suppressed={suppressed} />
      <OfflineIndicator suppressed={suppressed} />
    </div>
  )
}
