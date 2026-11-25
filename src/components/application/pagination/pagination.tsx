import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/base/buttons/button'

interface PaginationProps {
    /** Current page, 1-based. */
    page: number
    /** Total number of pages; values below 1 are clamped so the control always reads "Page 1 of 1". */
    pageCount: number
    /** Receives the requested 1-based page. Never called for out-of-range pages. */
    onPageChange: (page: number) => void
    /** Optional leading summary, e.g. "Showing 1–25 of 60 users". */
    label?: string
    className?: string
}

/**
 * Prev / current / next pager shared by the dense admin tables. Purely presentational —
 * paging state lives in the consuming page's table instance.
 */
export const Pagination = ({ page, pageCount, onPageChange, label, className }: PaginationProps) => {
    const total = Math.max(pageCount, 1)
    const current = Math.min(Math.max(page, 1), total)
    const hasPrevious = current > 1
    const hasNext = current < total

    return (
        <div data-ds-ui="" className={cn('tw:mt-4 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:border-t tw:pt-4', className)}>
            <span className="tw:text-xs tw:text-muted-foreground">{label}</span>
            <nav className="tw:flex tw:flex-wrap tw:items-center tw:gap-2" aria-label="Pagination">
                <Button
                    type="button"
                    onClick={() => hasPrevious && onPageChange(current - 1)}
                    isDisabled={!hasPrevious}
                    aria-label="Previous page"
                    color="secondary" size="sm"
                >
                    <ChevronLeft size={14} aria-hidden="true" /> Previous
                </Button>
                <span className="tw:px-1 tw:text-xs tw:text-muted-foreground" aria-current="page">
                    Page {current} of {total}
                </span>
                <Button
                    type="button"
                    onClick={() => hasNext && onPageChange(current + 1)}
                    isDisabled={!hasNext}
                    aria-label="Next page"
                    color="secondary" size="sm"
                >
                    Next <ChevronRight size={14} aria-hidden="true" />
                </Button>
            </nav>
        </div>
    )
}
