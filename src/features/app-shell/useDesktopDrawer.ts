import { useCallback, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'

export const DESKTOP_DRAWER_LEAVE_GRACE_MS = 120

export default function useDesktopDrawer() {
  const [isOpen, setIsOpen] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hasFocus = useRef(false)
  const hasPointer = useRef(false)

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current === null) return
    clearTimeout(closeTimer.current)
    closeTimer.current = null
  }, [])

  const closeDrawer = useCallback(() => {
    clearCloseTimer()
    setIsOpen(false)
  }, [clearCloseTimer])

  const scheduleClose = useCallback(() => {
    clearCloseTimer()
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      if (!hasFocus.current && !hasPointer.current) setIsOpen(false)
    }, DESKTOP_DRAWER_LEAVE_GRACE_MS)
  }, [clearCloseTimer])

  useEffect(() => clearCloseTimer, [clearCloseTimer])

  const onPointerEnter = useCallback(() => {
    hasPointer.current = true
    clearCloseTimer()
    setIsOpen(true)
  }, [clearCloseTimer])

  const onPointerLeave = useCallback(() => {
    hasPointer.current = false
    if (!hasFocus.current) scheduleClose()
  }, [scheduleClose])

  const onFocusCapture = useCallback(() => {
    hasFocus.current = true
    clearCloseTimer()
    setIsOpen(true)
  }, [clearCloseTimer])

  const onBlurCapture = useCallback((event: FocusEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    hasFocus.current = false
    if (!hasPointer.current) scheduleClose()
  }, [scheduleClose])

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    hasFocus.current = false
    closeDrawer()
  }, [closeDrawer])

  return { isOpen, onPointerEnter, onPointerLeave, onFocusCapture, onBlurCapture, onKeyDown }
}
