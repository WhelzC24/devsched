import { useRef, type ReactNode, type RefObject } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  children: ReactNode
  maxWidth?: number
  ariaLabel?: string
  ariaLabelledBy?: string
  focusFallbackRef?: RefObject<HTMLElement | null>
  focusReturnRef?: RefObject<HTMLElement | null>
}

/** Compatibility boundary for existing controlled editors; Radix owns the focus stack. */
export const Modal = ({ isOpen, onClose, children, maxWidth = 420, ariaLabel, ariaLabelledBy, focusFallbackRef, focusReturnRef }: ModalProps) => {
  const triggerRef = useRef<HTMLElement | null>(null)
  return (
    <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent
        showCloseButton={false}
        {...(ariaLabelledBy ? { 'aria-labelledby': ariaLabelledBy }
          : ariaLabel ? { 'aria-label': ariaLabel, 'aria-labelledby': undefined } : {})}
        aria-describedby={undefined}
        aria-modal="true"
        style={{ width: 'calc(100% - 2rem)', maxWidth }}
        onOpenAutoFocus={() => {
          const active = document.activeElement
          triggerRef.current = active instanceof HTMLElement && active !== document.body ? active : null
        }}
        onCloseAutoFocus={event => {
          // There is no DialogTrigger in the old API. A deleted card needs its stable fallback.
          event.preventDefault()
          if (focusReturnRef?.current?.isConnected) focusReturnRef.current.focus()
          else if (triggerRef.current?.isConnected) triggerRef.current.focus()
          else focusFallbackRef?.current?.focus()
        }}
      >
        <DialogTitle aria-hidden={Boolean(ariaLabel || ariaLabelledBy) || undefined} className="tw:sr-only">{ariaLabel || 'Dialog'}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  )
}
Modal.displayName = 'Modal'
