import { useEffect, useState } from 'react'

export const SIDEBAR_CLOSE_ANIMATION_MS = 240

export function useSidebarTransition(isOpen: boolean) {
  const [isRendered, setIsRendered] = useState(false)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    if (isOpen) {
      let cancelled = false
      let firstFrame = 0
      let secondFrame = 0

      queueMicrotask(() => {
        if (cancelled) return
        setIsRendered(true)
        firstFrame = requestAnimationFrame(() => {
          secondFrame = requestAnimationFrame(() => setIsVisible(true))
        })
      })

      return () => {
        cancelled = true
        cancelAnimationFrame(firstFrame)
        cancelAnimationFrame(secondFrame)
      }
    }

    queueMicrotask(() => setIsVisible(false))
    const timer = setTimeout(() => setIsRendered(false), SIDEBAR_CLOSE_ANIMATION_MS)
    return () => clearTimeout(timer)
  }, [isOpen])

  return { isRendered, isVisible }
}
