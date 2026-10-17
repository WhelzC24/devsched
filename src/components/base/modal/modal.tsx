import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  children: ReactNode
  maxWidth?: number
  ariaLabel?: string
  ariaLabelledBy?: string
  focusFallbackRef?: RefObject<HTMLElement | null>
}
const CLOSE_ANIMATION_MS = 200

/** Native top-layer modal: the page stays inert through the exit animation. */
export const Modal = ({ isOpen, onClose, children, maxWidth = 420, ariaLabel, ariaLabelledBy, focusFallbackRef }: ModalProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const hasOpenedRef = useRef(false)
  const pressStartedOnBackdrop = useRef(false)
  const [visible, setVisible] = useState(false)

  useLayoutEffect(() => {
    const dialog = dialogRef.current!
    if (isOpen) {
      if (!dialog.open) {
        const activeElement = document.activeElement
        triggerRef.current = activeElement instanceof HTMLElement && activeElement !== document.body ? activeElement : null
        dialog.showModal()
        hasOpenedRef.current = true
      }
      const frame = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(frame)
    }
    if (!hasOpenedRef.current) return
    const frame = requestAnimationFrame(() => setVisible(false))
    const timer = window.setTimeout(() => {
      if (dialog.open) dialog.close()
      if (triggerRef.current?.isConnected) triggerRef.current.focus()
      else focusFallbackRef?.current?.focus()
      triggerRef.current = null
      hasOpenedRef.current = false
    }, CLOSE_ANIMATION_MS)
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer) }
  }, [isOpen, focusFallbackRef])

  useEffect(() => {
    const dialog = dialogRef.current
    const focusFallback = focusFallbackRef?.current
    return () => {
      if (!hasOpenedRef.current) return
      if (dialog?.open) dialog.close()
      if (triggerRef.current?.isConnected) triggerRef.current.focus()
      else focusFallback?.focus()
      hasOpenedRef.current = false
    }
  }, [focusFallbackRef])

  return createPortal(
    <dialog ref={dialogRef} aria-label={ariaLabelledBy ? undefined : ariaLabel} aria-labelledby={ariaLabelledBy} aria-modal="true"
      onCancel={event => { event.preventDefault(); if (isOpen) onClose() }} className="border-0 p-0"
      style={{ width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%', margin: 0, background: 'transparent', color: 'inherit', overflow: 'auto' }}>
      {/* Only a gesture starting and ending on the backdrop dismisses the dialog. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */}
      <div className="modal-anim-backdrop d-flex align-items-center justify-content-center p-3"
        style={{ minHeight: '100%', backgroundColor: 'rgba(0, 0, 0, 0.6)', backdropFilter: 'blur(4px)', opacity: visible && isOpen ? 1 : 0 }}
        onMouseDown={event => { pressStartedOnBackdrop.current = event.target === event.currentTarget }}
        onClick={event => {
          if (isOpen && pressStartedOnBackdrop.current && event.target === event.currentTarget) onClose()
          pressStartedOnBackdrop.current = false
        }}>
        <div className="modal-anim-panel w-100 rounded-4 border p-4 shadow-lg"
          style={{ maxWidth, backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border-warm)', transformOrigin: 'center', opacity: visible && isOpen ? 1 : 0 }}>
          {children}
        </div>
      </div>
    </dialog>, document.body,
  )
}
Modal.displayName = 'Modal'
