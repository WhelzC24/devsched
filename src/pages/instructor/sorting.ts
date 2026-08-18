export type SortDirection = 'asc' | 'desc'

export type SortState<TColumn extends string> = {
  column: TColumn
  direction: SortDirection
}

/** Flips direction when the same column is re-picked, otherwise starts a new column ascending. */
export function nextSortState<TColumn extends string>(
  previous: SortState<TColumn>,
  column: TColumn,
): SortState<TColumn> {
  return previous.column === column
    ? { column, direction: previous.direction === 'asc' ? 'desc' : 'asc' }
    : { column, direction: 'asc' }
}
