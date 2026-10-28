import { useSyncExternalStore } from 'react'

function subscribe(notify: () => void) {
  const viewport = window.visualViewport
  viewport?.addEventListener('resize', notify)
  viewport?.addEventListener('scroll', notify)
  window.addEventListener('resize', notify)
  return () => {
    viewport?.removeEventListener('resize', notify)
    viewport?.removeEventListener('scroll', notify)
    window.removeEventListener('resize', notify)
  }
}

function snapshot() {
  const viewport = window.visualViewport
  return `${viewport?.offsetTop ?? 0}:${viewport?.height ?? window.innerHeight}`
}

/** Chrome's keyboard resizes the visual viewport without resizing CSS dvh. */
export function useOverlayViewport() {
  const value = useSyncExternalStore(subscribe, snapshot, () => null)
  if (!value) return undefined
  const [offset, height] = value.split(':').map(Number)
  return { top: offset + height / 2, maxHeight: Math.max(0, height - 32) }
}
