import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

interface AnimateHeightProps {
  children: ReactNode
  className?: string
}

/**
 * Smoothly animates its own height to match content changes (e.g. a route swap
 * inside `children`) instead of letting the browser snap instantly to the new
 * content's natural height. Clips overflow only while a resize is in flight so
 * legitimate overflow (dropdowns, tooltips) is never clipped at rest.
 */
export default function AnimateHeight({ children, className }: AnimateHeightProps) {
  const prefersReduced = useReducedMotion()
  const contentRef = useRef<HTMLDivElement>(null)
  const measured = useRef(false)
  const [height, setHeight] = useState<number | 'auto'>('auto')
  const [isAnimating, setIsAnimating] = useState(false)

  useLayoutEffect(() => {
    if (prefersReduced) return
    const node = contentRef.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.height)
      if (!measured.current) {
        measured.current = true
        setHeight(next)
        return
      }
      setHeight(prev => {
        if (prev === next) return prev
        setIsAnimating(true)
        return next
      })
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [prefersReduced])

  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      className={className}
      style={{ overflow: isAnimating ? 'hidden' : 'visible', position: 'relative' }}
      animate={{ height }}
      transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
      onAnimationComplete={() => setIsAnimating(false)}
    >
      <div ref={contentRef}>{children}</div>
    </motion.div>
  )
}
