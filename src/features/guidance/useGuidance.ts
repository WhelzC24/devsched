import { useContext } from 'react'
import { GuidanceContext } from './GuidanceContext'

export function useGuidance() {
  const context = useContext(GuidanceContext)
  if (!context) throw new Error('useGuidance must be used within GuidanceProvider')
  return context
}
