import { useEffect, useState } from 'react'

/** Re-evaluate time-based badges while a page stays open or returns from sleep. */
export function useProjectHealthClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const timer = window.setInterval(tick, 30_000)
    window.addEventListener('focus', tick)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', tick) }
  }, [])
  return now
}
