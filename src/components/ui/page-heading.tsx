import type { ComponentProps, ReactNode, Ref } from 'react'
import { cn } from '@/lib/utils'

export function PageTitle({ children, className, ...props }: ComponentProps<'h1'> & { children: ReactNode }) {
  return <h1 className={cn('tw:m-0 tw:min-w-0 tw:text-2xl tw:leading-tight tw:font-semibold tw:tracking-tight tw:[overflow-wrap:anywhere] tw:text-foreground tw:md:text-3xl', className)} {...props}>{children}</h1>
}

export function PageHeading({ title, description, actions, titleRef, className }: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  titleRef?: Ref<HTMLHeadingElement>
  className?: string
}) {
  return (
    <header data-ds-ui="" className={cn('tw:flex tw:min-w-0 tw:flex-wrap tw:items-end tw:justify-between tw:gap-3', className)}>
      <div className="tw:min-w-0">
        <PageTitle ref={titleRef} tabIndex={titleRef ? -1 : undefined}>{title}</PageTitle>
        {description && <p className="tw:mt-1.5 tw:mb-0 tw:text-sm tw:leading-relaxed tw:[overflow-wrap:anywhere] tw:text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-center tw:gap-2">{actions}</div>}
    </header>
  )
}
