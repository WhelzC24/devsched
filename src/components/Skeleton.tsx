import '@/styles/role-pages.css'
import './status-surfaces.css'
import type { CSSProperties } from 'react'
import { Card } from '@/components/base/card/card'

export function Skeleton({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div data-ds-ui="" className={`ds-skeleton tw:rounded-md tw:bg-muted ${className}`} style={style} />
}

/** Match the loaded card surface to avoid a color shift when content arrives. */
const cardSurface: CSSProperties = { borderColor: 'var(--border)', backgroundColor: 'var(--card)' }

export function CardSkeleton() {
  return (
    <div data-ds-ui="" className="tw:rounded-lg tw:border tw:p-6 tw:flex tw:flex-col tw:gap-2" style={cardSurface}>
      <Skeleton style={{ height: 16, width: '60%' }} />
      <Skeleton style={{ height: 12, width: '100%' }} />
      <Skeleton style={{ height: 12, width: '80%' }} />
      <div className="tw:pt-2 tw:flex tw:gap-2">
        <Skeleton className="tw:rounded-full" style={{ height: 24, width: 64 }} />
        <Skeleton className="tw:rounded-full" style={{ height: 24, width: 48 }} />
      </div>
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-6">
      <div className="ds-role-grid ds-role-gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="ds-role-half ds-role-lg-quarter">
            <div className="tw:rounded-lg tw:border tw:p-4 tw:flex tw:flex-col tw:gap-2" style={cardSurface}>
              <Skeleton className="tw:rounded-lg" style={{ height: 32, width: 32 }} />
              <Skeleton style={{ height: 16, width: '65%' }} />
              <Skeleton style={{ height: 12, width: '50%' }} />
            </div>
          </div>
        ))}
      </div>
      <div className="ds-role-grid ds-role-gap-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="ds-role-full col-lg-6">
            <div className="tw:rounded-lg tw:border tw:p-6 tw:flex tw:flex-col tw:gap-4" style={cardSurface}>
              <Skeleton style={{ height: 20, width: '33%' }} />
              {Array.from({ length: 3 }).map((_, j) => (
                <Skeleton key={j} className="tw:rounded-lg" style={{ height: 48, width: '100%' }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function KanbanSkeleton() {
  return (
    <div data-ds-ui="" className="ds-role-grid ds-role-gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="ds-role-full ds-role-sm-half ds-role-lg-quarter">
          <div className="tw:rounded-lg tw:border tw:p-4 tw:flex tw:flex-col tw:gap-4" style={{ ...cardSurface, minHeight: 200 }}>
            <Skeleton style={{ height: 16, width: '50%' }} />
            {Array.from({ length: 2 }).map((_, j) => (
              <div key={j} className="tw:rounded-lg tw:bg-muted tw:p-4 tw:flex tw:flex-col tw:gap-2">
                <Skeleton style={{ height: 12, width: '100%' }} />
                <Skeleton style={{ height: 8, width: '80%' }} />
                <div className="tw:flex tw:justify-between tw:pt-1">
                  <Skeleton className="tw:rounded-full" style={{ height: 16, width: 48 }} />
                  <Skeleton style={{ height: 12, width: 64 }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function CalendarSkeleton() {
  return (
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-6">
      <div className="tw:flex tw:gap-2">
        <Skeleton className="tw:rounded-lg" style={{ height: 32, width: 96 }} />
        <Skeleton className="tw:rounded-lg" style={{ height: 32, width: 96 }} />
        <Skeleton className="tw:rounded-lg" style={{ height: 32, width: 96 }} />
      </div>
      <div className="tw:rounded-xl tw:border overflow-hidden" style={cardSurface}>
        <div className="ds-skeleton-calendar-grid">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="ds-role-cell">
              <Skeleton className="tw:rounded-sm tw:m-2" style={{ height: 24 }} />
            </div>
          ))}
        </div>
        <div className="ds-skeleton-calendar-grid">
          {Array.from({ length: 35 }).map((_, i) => (
            <div key={i} className="ds-role-cell">
              <Skeleton className="tw:rounded-sm tw:m-1" style={{ height: 64 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ListSkeleton({ items = 4 }: { items?: number }) {
  return (
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-4">
      {Array.from({ length: items }).map((_, i) => (
        <Card key={i} noPadding className="tw:p-4 tw:flex tw:flex-col tw:gap-2">
          <Skeleton style={{ height: 20, width: '75%' }} />
          <Skeleton style={{ height: 12, width: '100%' }} />
          <div className="tw:flex tw:gap-2 tw:pt-1">
            <Skeleton className="tw:rounded-full" style={{ height: 24, width: 64 }} />
            <Skeleton className="tw:rounded-full" style={{ height: 24, width: 80 }} />
          </div>
        </Card>
      ))}
    </div>
  )
}
