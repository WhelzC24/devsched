import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

// DevSched's themed composition of the shadcn/ui Empty pattern.
export function EmptyState({ icon: Icon, title, description, action, level = 2, className, live = false }: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  level?: 2 | 3
  className?: string
  live?: boolean
}) {
  const Heading = level === 3 ? 'h3' : 'h2'
  return (
    <div data-ds-ui="" data-slot="empty" className={cn('tw:flex tw:min-w-0 tw:flex-col tw:items-center tw:gap-4 tw:rounded-xl tw:border tw:border-dashed tw:border-border tw:bg-card tw:px-5 tw:py-7 tw:text-center tw:sm:px-8', className)}>
      <div data-slot="empty-header" role={live ? 'status' : undefined} className="tw:flex tw:w-full tw:max-w-md tw:flex-col tw:items-center tw:gap-2">
        <span data-slot="empty-media" aria-hidden="true" className="tw:grid tw:size-10 tw:place-items-center tw:rounded-lg tw:bg-accent tw:text-accent-foreground"><Icon size={20} /></span>
        <Heading data-slot="empty-title" className="tw:m-0 tw:text-base tw:font-semibold tw:text-foreground">{title}</Heading>
        {description && <p data-slot="empty-description" className="tw:m-0 tw:text-sm tw:leading-relaxed tw:text-muted-foreground">{description}</p>}
      </div>
      {action && <div data-slot="empty-content" className="tw:flex tw:w-full tw:flex-wrap tw:justify-center tw:gap-2">{action}</div>}
    </div>
  )
}
