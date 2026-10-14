import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { Role } from '../../components/navConfig'
import { safeGuidanceReturnTo, tourStepsForRole, type GuidanceLocation } from './guidance'
import GuidedTour from './GuidedTour'
import { GuidanceContext, type GuidanceContextValue } from './GuidanceContext'

function locationPath(location: GuidanceLocation) {
  return `${location.pathname}${location.search}`
}
function locationFromPath(path: string): GuidanceLocation {
  const queryIndex = path.indexOf('?')
  return queryIndex === -1
    ? { pathname: path, search: '' }
    : { pathname: path.slice(0, queryIndex), search: path.slice(queryIndex) }
}

export function GuidanceProvider({ children, role, accountId }: { children: ReactNode; role: Role; accountId: string | null }) {
  return <AccountGuidanceProvider key={accountId ?? 'signed-out'} role={role}>{children}</AccountGuidanceProvider>
}

function AccountGuidanceProvider({ children, role }: { children: ReactNode; role: Role }) {
  const navigate = useNavigate()
  const location = useLocation()
  const steps = useMemo(() => tourStepsForRole(role), [role])
  const [isGuidanceVisible, setIsGuidanceVisible] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [returnTo, setReturnTo] = useState<GuidanceLocation>({ pathname: '/', search: '' })

  const closeTour = useCallback(() => {
    setIsGuidanceVisible(false)
    setStepIndex(0)
    navigate(locationPath(returnTo), { replace: true })
  }, [navigate, returnTo])

  const startTour = useCallback((requestedReturnTo?: GuidanceLocation) => {
    const candidate = requestedReturnTo ? locationPath(requestedReturnTo) : `${location.pathname}${location.search}`
    const safeReturnTo = locationFromPath(safeGuidanceReturnTo(candidate, role))
    const firstStep = steps[0]
    if (!firstStep) return

    setReturnTo(safeReturnTo)
    setStepIndex(0)
    setIsGuidanceVisible(true)
    navigate(locationPath(firstStep.route))
  }, [location.pathname, location.search, navigate, role, steps])

  const goBack = useCallback(() => {
    if (stepIndex === 0) return
    const nextIndex = stepIndex - 1
    setStepIndex(nextIndex)
    navigate(locationPath(steps[nextIndex].route))
  }, [navigate, stepIndex, steps])

  const goNext = useCallback(() => {
    if (stepIndex >= steps.length - 1) {
      closeTour()
      return
    }
    const nextIndex = stepIndex + 1
    setStepIndex(nextIndex)
    navigate(locationPath(steps[nextIndex].route))
  }, [closeTour, navigate, stepIndex, steps])

  const value = useMemo<GuidanceContextValue>(() => ({ role, isGuidanceVisible, startTour, closeTour }), [closeTour, isGuidanceVisible, role, startTour])
  const step = isGuidanceVisible ? steps[stepIndex] : null

  return (
    <GuidanceContext.Provider value={value}>
      {children}
      {step && <GuidedTour step={step} index={stepIndex} total={steps.length} onBack={goBack} onNext={goNext} onClose={closeTour} />}
    </GuidanceContext.Provider>
  )
}
