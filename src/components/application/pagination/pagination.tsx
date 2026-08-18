import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cx } from '@/utils/cx'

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
        <div className={cx('mt-3 d-flex align-items-center justify-content-between gap-3 border-top pt-3', className)}>
            <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{label}</span>
            <nav className="d-flex align-items-center gap-2" aria-label="Pagination">
                <button
                    type="button"
                    onClick={() => hasPrevious && onPageChange(current - 1)}
                    disabled={!hasPrevious}
                    aria-label="Previous page"
                    className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center p-0"
                    style={{ width: '1.75rem', height: '1.75rem' }}
                >
                    <ChevronLeft size={14} aria-hidden="true" />
                </button>
                <span className="px-1" aria-current="page" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>
                    Page {current} of {total}
                </span>
                <button
                    type="button"
                    onClick={() => hasNext && onPageChange(current + 1)}
                    disabled={!hasNext}
                    aria-label="Next page"
                    className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center p-0"
                    style={{ width: '1.75rem', height: '1.75rem' }}
                >
                    <ChevronRight size={14} aria-hidden="true" />
                </button>
            </nav>
        </div>
    )
}
