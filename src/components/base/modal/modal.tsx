import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  children: ReactNode
  maxWidth?: number
  ariaLabel?: string
  ariaLabelledBy?: string
}
const CLOSE_ANIMATION_MS = 200

/** Native top-layer modal: the page stays inert through the exit animation. */
export const Modal = ({ isOpen, onClose, children, maxWidth = 420, ariaLabel, ariaLabelledBy }: ModalProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const pressStartedOnBackdrop = useRef(false)
  const [visible, setVisible] = useState(false)

  useLayoutEffect(() => {
    const dialog = dialogRef.current!
    if (isOpen) {
      if (!dialog.open) {
        triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        dialog.showModal()
      }
      const frame = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(frame)
    }
    const frame = requestAnimationFrame(() => setVisible(false))
    const timer = window.setTimeout(() => {
      if (dialog.open) dialog.close()
      if (triggerRef.current?.isConnected) triggerRef.current.focus()
      triggerRef.current = null
    }, CLOSE_ANIMATION_MS)
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer) }
  }, [isOpen])

  useEffect(() => {
    const dialog = dialogRef.current
    return () => {
      if (dialog?.open) dialog.close()
      if (triggerRef.current?.isConnected) triggerRef.current.focus()
    }
  }, [])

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
