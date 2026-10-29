import { Button } from '@/components/ui/button'

export function TaskLoadError({ error, onRetry }: { error: string | null; onRetry: () => Promise<void> }) {
  return error ? <div data-ds-ui="" role="alert" className="tw:mb-4 tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:rounded-lg tw:border tw:border-destructive tw:bg-card tw:p-4 tw:text-destructive"><span className="tw:min-w-0 tw:flex-1">Could not load tasks: {error}</span><Button variant="outline" size="sm" onClick={() => void onRetry()}>Retry</Button></div> : null
}
