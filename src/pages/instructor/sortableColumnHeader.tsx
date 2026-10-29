import '@/styles/role-pages.css'
import { Button as UiButton } from '@/components/ui/button'
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import { Table } from '../../components/application/table/table'
import type { SortState } from './sorting'

interface SortableHeadProps<TColumn extends string> {
  column: TColumn
  label: string
  sort: SortState<TColumn>
  onToggle: (column: TColumn) => void
  className?: string
}

/**
 * The one sortable `<th>` treatment shared by every instructor table — `aria-sort` lives on the
 * header cell (the only element screen readers consult for sort state) while the affordance is a
 * real `<UiButton variant="outline">`, so the two instructor tables can no longer drift apart in weight, size,
 * tracking, colour, or a11y semantics.
 */
export function SortableHead<TColumn extends string>({ column, label, sort, onToggle, className }: SortableHeadProps<TColumn>) {
  const isActive = sort.column === column
  const Icon = !isActive ? ChevronsUpDown : sort.direction === 'asc' ? ChevronUp : ChevronDown

  return (
    <Table.Head
      className={className}
      aria-sort={isActive ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <UiButton variant="outline"
        type="button"
        onClick={() => onToggle(column)}
        aria-label={`Sort by ${label}${isActive ? (sort.direction === 'asc' ? ', currently ascending' : ', currently descending') : ''}`}
        className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:p-0 tw:inline-flex tw:items-center tw:gap-1 tw:no-underline"
        // Typography is deliberately absent: `thead th .btn` in index.scss inherits it
        // from Table.Head, so sortable and plain headers cannot drift. Only the
        // active/inactive colour shift is this component's own concern.
        style={{ color: isActive ? 'var(--foreground)' : undefined }}
      >
        {label}
        <Icon size={12} className={isActive ? undefined : 'opacity-50'} aria-hidden="true" />
      </UiButton>
    </Table.Head>
  )
}
