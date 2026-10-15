import { createContext } from 'react'
import type { Role } from '../../components/navConfig'
import type { GuidanceLocation } from './guidance'

export type GuidanceContextValue = {
  role: Role
  isGuidanceVisible: boolean
  startTour: (returnTo?: GuidanceLocation) => void
  closeTour: () => void
}

export const GuidanceContext = createContext<GuidanceContextValue | null>(null)
