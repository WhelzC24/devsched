import type { CSSProperties } from 'react'
import { Card } from '@/components/base/card/card'

export function Skeleton({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div className={`skeleton-pulse rounded-2 bg-secondary-subtle ${className}`} style={style} />
}

/** Skeleton wrappers stand in for a real `Card`, so they must borrow its exact surface +
 *  hairline border tokens — falling back to Bootstrap's default `--bs-border-color` made the
 *  outline visibly shift colour the moment real content swapped in, reading as a load flicker. */
const cardSurface: CSSProperties = { borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }

export function CardSkeleton() {
  return (
    <div className="rounded-3 border p-4 d-flex flex-column gap-2" style={cardSurface}>
      <Skeleton style={{ height: 16, width: '60%' }} />
      <Skeleton style={{ height: 12, width: '100%' }} />
      <Skeleton style={{ height: 12, width: '80%' }} />
      <div className="pt-2 d-flex gap-2">
        <Skeleton className="rounded-pill" style={{ height: 24, width: 64 }} />
        <Skeleton className="rounded-pill" style={{ height: 24, width: 48 }} />
      </div>
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="d-flex flex-column gap-4">
      <div className="row g-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="col-6 col-lg-3">
            <div className="rounded-3 border p-3 d-flex flex-column gap-2" style={cardSurface}>
              <Skeleton className="rounded-3" style={{ height: 32, width: 32 }} />
              <Skeleton style={{ height: 16, width: '65%' }} />
              <Skeleton style={{ height: 12, width: '50%' }} />
            </div>
          </div>
        ))}
      </div>
      <div className="row g-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="col-12 col-lg-6">
            <div className="rounded-3 border p-4 d-flex flex-column gap-3" style={cardSurface}>
              <Skeleton style={{ height: 20, width: '33%' }} />
              {Array.from({ length: 3 }).map((_, j) => (
                <Skeleton key={j} className="rounded-3" style={{ height: 48, width: '100%' }} />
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
    <div className="row g-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="col-12 col-sm-6 col-lg-3">
          <div className="rounded-3 border p-3 d-flex flex-column gap-3" style={{ ...cardSurface, minHeight: 200 }}>
            <Skeleton style={{ height: 16, width: '50%' }} />
            {Array.from({ length: 2 }).map((_, j) => (
              <div key={j} className="rounded-3 bg-secondary-subtle p-3 d-flex flex-column gap-2">
                <Skeleton style={{ height: 12, width: '100%' }} />
                <Skeleton style={{ height: 8, width: '80%' }} />
                <div className="d-flex justify-content-between pt-1">
                  <Skeleton className="rounded-pill" style={{ height: 16, width: 48 }} />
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
    <div className="d-flex flex-column gap-4">
      <div className="d-flex gap-2">
        <Skeleton className="rounded-3" style={{ height: 32, width: 96 }} />
        <Skeleton className="rounded-3" style={{ height: 32, width: 96 }} />
        <Skeleton className="rounded-3" style={{ height: 32, width: 96 }} />
      </div>
      <div className="rounded-4 border overflow-hidden" style={cardSurface}>
        <div className="row g-0">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="col">
              <Skeleton className="rounded-1 m-2" style={{ height: 24 }} />
            </div>
          ))}
        </div>
        <div className="row g-0">
          {Array.from({ length: 35 }).map((_, i) => (
            <div key={i} className="col">
              <Skeleton className="rounded-1 m-1" style={{ height: 64 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ListSkeleton({ items = 4 }: { items?: number }) {
  return (
    <div className="d-flex flex-column gap-3">
      {Array.from({ length: items }).map((_, i) => (
        <Card key={i} noPadding className="p-3 d-flex flex-column gap-2">
          <Skeleton style={{ height: 20, width: '75%' }} />
          <Skeleton style={{ height: 12, width: '100%' }} />
          <div className="d-flex gap-2 pt-1">
            <Skeleton className="rounded-pill" style={{ height: 24, width: 64 }} />
            <Skeleton className="rounded-pill" style={{ height: 24, width: 80 }} />
          </div>
        </Card>
      ))}
    </div>
  )
}
