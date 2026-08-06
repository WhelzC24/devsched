import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'

/**
 * Crossfade wrapper for in-page tab/view switches (query-param tabs,
 * local `useState` tabs) that don't go through React Router and so never
 * hit Layout's route-level `<AnimatePresence>`. Same timing/easing as the
 * route transition (see Layout.tsx, PageTransition.tsx) for one consistent
 * motion language across route changes AND tab switches.
 */
export default function TabTransition({ tabKey, children }: { tabKey: string; children: React.ReactNode }) {
  const prefersReduced = useReducedMotion()

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div
        key={tabKey}
        initial={prefersReduced ? false : { opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={prefersReduced ? undefined : { opacity: 0, scale: 1.01 }}
        transition={{ duration: prefersReduced ? 0 : 0.28, ease: [0.2, 0, 0, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
