import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { TourStep } from './guidance'

type GuidedTourProps = {
  step: TourStep
  index: number
  total: number
  onBack: () => void
  onNext: () => void
  onClose: () => void
}

function isMobileViewport() {
  return typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767.98px)').matches === true
}

export default function GuidedTour({ step, index, total, onBack, onNext, onClose }: GuidedTourProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const [mobile, setMobile] = useState(isMobileViewport)
  const [hasTarget, setHasTarget] = useState(false)
  const [position, setPosition] = useState({ top: 16, left: 16 })

  useEffect(() => {
    const query = '(max-width: 767.98px)'
    const media = window.matchMedia?.(query)
    if (!media) return
    const update = () => setMobile(media.matches)
    update()
    media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [])

  useLayoutEffect(() => {
    const id = step.targetId
    const requestFrame = window.requestAnimationFrame ?? ((callback: FrameRequestCallback) => window.setTimeout(callback, 0))
    const cancelFrame = window.cancelAnimationFrame ?? ((frame: number) => window.clearTimeout(frame))
    if (mobile || !id) {
      const frame = requestFrame(() => setHasTarget(false))
      return () => cancelFrame(frame)
    }

    let activeTarget: HTMLElement | null = null
    let scrolledTarget: HTMLElement | null = null
    let targetWasInert = false
    const clearActiveTarget = () => {
      if (!activeTarget) return
      activeTarget.classList.remove('guided-tour-target-active')
      if (!targetWasInert) activeTarget.removeAttribute('inert')
      activeTarget = null
    }
    const updateTarget = () => {
      const target = document.querySelector<HTMLElement>(`[data-tour-target="${id}"]`)
      if (!target) {
        clearActiveTarget()
        setHasTarget(false)
        return
      }
      let rect = target.getBoundingClientRect()
      const isOutsideViewport = rect.top < 0
        || rect.bottom > window.innerHeight
        || rect.left < 0
        || rect.right > window.innerWidth
      if (isOutsideViewport && target !== scrolledTarget) {
        scrolledTarget = target
        target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
        rect = target.getBoundingClientRect()
      }
      setPosition({
        top: Math.max(16, Math.min(rect.top, window.innerHeight - 260)),
        left: Math.max(16, Math.min(rect.right + 16, window.innerWidth - 340)),
      })
      if (target !== activeTarget) {
        clearActiveTarget()
        activeTarget = target
        targetWasInert = target.hasAttribute('inert')
        target.classList.add('guided-tour-target-active')
        target.setAttribute('inert', '')
      }
      setHasTarget(true)
    }
    const frame = requestFrame(updateTarget)
    const observer = new MutationObserver(updateTarget)
    observer.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', updateTarget)

    return () => {
      cancelFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', updateTarget)
      clearActiveTarget()
    }
  }, [mobile, step.targetId])

  useEffect(() => {
    const firstButton = dialogRef.current?.querySelector<HTMLButtonElement>('button:not([disabled])')
    ;(firstButton ?? dialogRef.current)?.focus()
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [onClose, step.id])

  const placement = mobile ? 'sheet' : hasTarget ? 'callout' : 'center'
  useEffect(() => {
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      const focusable = Array.from(dialog?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])
      if (!dialog || focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!dialog.contains(document.activeElement)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      } else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', trapFocus)
    return () => window.removeEventListener('keydown', trapFocus)
  }, [step.id])

  return (
    <>
      <div className="guided-tour-backdrop" aria-hidden="true" />
        <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="DevSched tour"
        tabIndex={-1}
        data-tour-placement={placement}
        className={`guided-tour guided-tour--${placement}`}
        style={placement === 'callout' ? position : undefined}
      >
        <p className="label-eyebrow mb-2">DevSched tour · {index + 1} of {total}</p>
        <h2 className="h5 mb-2">{step.title}</h2>
        <p className="mb-3 text-secondary">{step.description}</p>
        {!mobile && !hasTarget && <p className="small mb-3">This part of DevSched is not available on this page yet.</p>}
        <div className="d-flex align-items-center justify-content-between gap-2">
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>Skip tour</button>
          <div className="d-flex gap-2">
            {index > 0 && <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onBack}>Back</button>}
            <button type="button" className="btn btn-primary btn-sm" onClick={onNext}>{index === total - 1 ? 'Finish' : 'Next'}</button>
          </div>
        </div>
      </div>
    </>
  )
}
