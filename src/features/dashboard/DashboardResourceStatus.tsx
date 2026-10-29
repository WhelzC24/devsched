import { Button } from '@/components/ui/button'

type ResourceStatus = {
  data: unknown
  loading: boolean
  error: Error | null
  online: boolean
  refresh: () => Promise<unknown>
}

/** A saved snapshot is useful work, but is not proof of a healthy connection. */
export function DashboardResourceStatus({ label, resource }: { label: string; resource: ResourceStatus }) {
  const saved = resource.data !== undefined
  const unavailable = resource.error || (!resource.loading && !saved)
  if (unavailable) return <div data-ds-ui="" role="alert" className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:rounded-lg tw:border tw:border-border tw:bg-warning tw:p-4 tw:text-warning-foreground">
    <span className="tw:min-w-0 tw:flex-1">{label} unavailable. {saved ? 'Showing last saved values. ' : ''}</span>
    <Button variant="outline" size="sm" onClick={() => void resource.refresh()}>Retry</Button>
  </div>
  if (!resource.online && saved) return <p data-ds-ui="" role="status" className="tw:rounded-lg tw:bg-info tw:p-4 tw:text-info-foreground">Offline. Showing last saved dashboard values.</p>
  if (resource.loading && saved) return <p data-ds-ui="" role="status" className="tw:text-sm tw:text-muted-foreground">Refreshing {label.toLowerCase()}. Showing saved values.</p>
  return null
}
