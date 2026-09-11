import type { PillColor } from '@/components/base/badges/pill'

export type ProjectStatus = {
  label: 'On Track' | 'At Risk' | 'Delayed'
  color: Extract<PillColor, 'success' | 'warning' | 'error'>
}

export function deriveProjectStatus(status: string | null, progress: number, taskCount: number): ProjectStatus {
  if (status === 'delayed' || (taskCount > 0 && progress < 30)) return { label: 'Delayed', color: 'error' }
  if (status === 'at_risk' || (taskCount > 0 && progress >= 30 && progress < 50)) return { label: 'At Risk', color: 'warning' }
  return { label: 'On Track', color: 'success' }
}
