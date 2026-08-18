import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { Shield, ShieldAlert, LogIn, LogOut, Search, ChevronUp, ChevronDown } from 'lucide-react'
import {
  useLegacyTable as useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  type LegacyColumnDef as ColumnDef,
} from '@tanstack/react-table/legacy'
import { flexRender } from '@tanstack/react-table'
import { Table } from '../../components/application/table/table'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Input } from '@/components/base/input/input'
import { Button } from '@/components/base/buttons/button'
import { SegmentedControl } from '@/components/application/tabs/segmented-control'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { Pagination } from '../../components/application/pagination/pagination'

type AuditLog = {
  id: string
  event_type: string
  email: string | null
  user_id: string | null
  user_agent: string | null
  ip_address: string | null
  created_at: string
}

type SortState = { column: string; direction: 'asc' | 'desc' } | null

export default function AuditLogsTab() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [totalEvents, setTotalEvents] = useState(0)
  const [logLoading, setLogLoading] = useState(true)
  const [logFilter, setLogFilter] = useState<string>('all')
  const [logSearch, setLogSearch] = useState('')

  useEffect(() => {
    let cancelled = false

    Promise.all([
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
      // A GET with `.limit(1)` rather than a HEAD request: PostgREST answers a HEAD with count
      // headers and no body, which Chrome then logs as `net::ERR_ABORTED` on every load.
      supabase.from('audit_logs').select('id', { count: 'exact' }).limit(1),
    ])
      .then(([list, total]) => {
        if (cancelled) return
        setLogs((list.data || []) as AuditLog[])
        setTotalEvents(total.count ?? (list.data?.length || 0))
      })
      .catch(() => {
        // Silently degrade — the UI shows the empty state
      })
      .finally(() => {
        if (!cancelled) setLogLoading(false)
      })

    return () => { cancelled = true }
  }, [])

  const filterTypes = ['all', 'login', 'logout', 'failed_login', 'suspicious_login']

  const filtered = logs.filter(l => {
    if (logFilter !== 'all' && l.event_type !== logFilter) return false
    if (logSearch && !l.email?.toLowerCase().includes(logSearch.toLowerCase())) return false
    return true
  })

  const getEventDetails = (type: string): { icon: typeof Shield; label: string; pillColor: PillColor } => {
    switch (type) {
      case 'login': return { icon: LogIn, label: 'Login', pillColor: 'success' }
      case 'logout': return { icon: LogOut, label: 'Logout', pillColor: 'neutral' }
      case 'failed_login': return { icon: ShieldAlert, label: 'Failed Login', pillColor: 'warning' }
      case 'suspicious_login': return { icon: ShieldAlert, label: 'Suspicious', pillColor: 'error' }
      default: return { icon: Shield, label: type, pillColor: 'neutral' }
    }
  }

  function formatAuditTime(ts: string) {
    const d = new Date(ts)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffHrs = diffMs / (1000 * 60 * 60)
    if (diffHrs < 1) return `${Math.round(diffMs / (1000 * 60))}m ago`
    if (diffHrs < 24) return `${Math.round(diffHrs)}h ago`
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  const columns = useMemo<ColumnDef<AuditLog>[]>(() => [
    {
      accessorKey: 'event_type',
      header: 'Event',
      cell: ({ getValue }) => {
        const ev = getEventDetails(getValue<string>())
        return (
          <Pill color={ev.pillColor} size="sm" uppercase>
            <ev.icon size={12} aria-hidden="true" />
            {ev.label}
          </Pill>
        )
      },
    },
    {
      accessorKey: 'email',
      header: 'User',
      cell: ({ row }) => (
        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-50)', lineHeight: 1.3 }}>
          {row.original.email || 'Unknown'}
          <span className="d-block" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{row.original.user_id ? `${row.original.user_id.slice(0, 8)}...` : null}</span>
        </div>
      ),
    },
    {
      id: 'details',
      header: 'Details',
      enableSorting: false,
      accessorFn: (row) =>
        row.user_agent
          ? `${row.user_agent.slice(0, 60)}${row.user_agent.length > 60 ? '…' : ''}`
          : row.ip_address || '—',
      cell: ({ getValue }) => (
        <span className="text-truncate d-inline-block" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)', maxWidth: '260px' }}>{getValue<string>()}</span>
      ),
    },
    {
      accessorKey: 'created_at',
      header: 'Time',
      cell: ({ getValue }) => (
        <span className="text-nowrap" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{formatAuditTime(getValue<string>())}</span>
      ),
    },
  ], [])

  const [sortState, setSortState] = useState<SortState>(null)

  function sortValue(row: AuditLog, column: string): string {
    switch (column) {
      case 'event_type': return row.event_type || ''
      case 'email': return row.email || ''
      case 'created_at': return row.created_at || ''
      default: return ''
    }
  }

  const sortedFiltered = useMemo(() => {
    if (!sortState) return filtered
    const { column, direction } = sortState
    const sorted = [...filtered].sort((a, b) => sortValue(a, column).localeCompare(sortValue(b, column), undefined, { numeric: true, sensitivity: 'base' }))
    return direction === 'desc' ? sorted.reverse() : sorted
  }, [filtered, sortState])

  function toggleSort(column: string) {
    setSortState(prev => (prev?.column === column ? (prev.direction === 'asc' ? { column, direction: 'desc' } : null) : { column, direction: 'asc' }))
  }

  const table = useReactTable({
    data: sortedFiltered,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 25, pageIndex: 0 } },
  })

  const { pageIndex, pageSize } = table.getState().pagination
  const pageRangeStart = filtered.length === 0 ? 0 : pageIndex * pageSize + 1
  const pageRangeEnd = Math.min((pageIndex + 1) * pageSize, filtered.length)

  return (
    <div className="d-flex flex-column gap-4">
      {/* Filters */}
      <div className="d-flex flex-wrap align-items-center gap-2">
        <SegmentedControl
          options={filterTypes.map(ft => ({ id: ft, label: ft === 'all' ? 'All Events' : ft.replace(/_/g, ' ') }))}
          value={logFilter}
          onChange={(id) => setLogFilter(String(id))}
        />
        <div className="ms-auto" style={{ width: '12rem' }}>
          <Input icon={Search} placeholder="Search by email..." value={logSearch} onChange={(e) => setLogSearch(e.target.value)} />
        </div>
      </div>

      {/* Stats summary */}
      <div className="row g-3">
        <div className="col-6 col-lg-3">
          <Card>
            <div className="d-flex align-items-center justify-content-center rounded-3 bg-primary-subtle" style={{ width: '2.25rem', height: '2.25rem' }}>
              <Shield size={18} className="text-primary" />
            </div>
            <div className="fs-4 fw-bold mt-3 mb-1" style={{ color: 'var(--color-deep-50)' }}>{totalEvents}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Total Events</div>
            <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>All time</div>
          </Card>
        </div>
        <div className="col-6 col-lg-3">
          <Card>
            <div className="d-flex align-items-center justify-content-center rounded-3 bg-success-subtle" style={{ width: '2.25rem', height: '2.25rem' }}>
              <LogIn size={18} className="text-success" />
            </div>
            <div className="fs-4 fw-bold mt-3 mb-1" style={{ color: 'var(--color-deep-50)' }}>{logs.filter(l => l.event_type === 'login').length}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Logins</div>
            <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>Recent 100</div>
          </Card>
        </div>
        <div className="col-6 col-lg-3">
          <Card>
            <div className="d-flex align-items-center justify-content-center rounded-3 bg-secondary-subtle" style={{ width: '2.25rem', height: '2.25rem' }}>
              <LogOut size={18} className="text-secondary-emphasis" />
            </div>
            <div className="fs-4 fw-bold mt-3 mb-1" style={{ color: 'var(--color-deep-50)' }}>{logs.filter(l => l.event_type === 'logout').length}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Logouts</div>
            <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>Recent 100</div>
          </Card>
        </div>
        <div className="col-6 col-lg-3">
          <Card>
            <div className="d-flex align-items-center justify-content-center rounded-3 bg-danger-subtle" style={{ width: '2.25rem', height: '2.25rem' }}>
              <ShieldAlert size={18} className="text-danger" />
            </div>
            <div className="fs-4 fw-bold mt-3 mb-1" style={{ color: 'var(--color-deep-50)' }}>{logs.filter(l => l.event_type === 'failed_login' || l.event_type === 'suspicious_login').length}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Alerts</div>
            <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>Recent 100</div>
          </Card>
        </div>
      </div>

      {/* Table */}
      <Card>
        <h3 className="small fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>Most Recent 100 Events</h3>
        <p className="mb-3" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>
          Showing the {Math.min(logs.length, 100)} newest of {totalEvents} recorded events.
        </p>

        {logLoading ? (
          <div className="d-flex flex-column gap-2">
            {[0, 1, 2, 3].map(i => (
              <div key={i} style={{ height: '2.5rem' }}>
                <Skeleton className="w-100 h-100" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="border border-dashed rounded-3 p-4 text-center"
            style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}
          >
            <Shield className="d-block mx-auto mb-2" style={{ opacity: 0.4, color: 'var(--color-deep-400)' }} size={24} aria-hidden="true" />
            <p className="mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-400)' }}>
              {logFilter !== 'all' || logSearch
                ? 'No audit events match the current filters.'
                : 'Sign-in activity will be recorded here as users authenticate.'}
            </p>
            {(logFilter !== 'all' || logSearch) && (
              <Button color="tertiary" size="sm" className="mt-3" onClick={() => { setLogFilter('all'); setLogSearch('') }}>
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <>
            <Table aria-label="Audit log events">
              <Table.Header>
                {table.getHeaderGroups()[0].headers.map((header) => {
                  const columnId = header.column.id
                  const canSort = header.column.getCanSort()
                  const isSorted = sortState?.column === columnId
                  const headerLabel = header.column.columnDef.header as string
                  return (
                    <Table.Head
                      key={header.id}
                      aria-sort={isSorted ? (sortState!.direction === 'asc' ? 'ascending' : 'descending') : canSort ? 'none' : undefined}
                    >
                      {canSort ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(columnId)}
                          aria-label={`Sort by ${headerLabel}`}
                          className="btn btn-link border-0 p-0 text-decoration-none d-inline-flex align-items-center gap-1"
                          style={{ font: 'inherit', letterSpacing: 'inherit', color: 'inherit' }}
                        >
                          {headerLabel}
                          {isSorted && (sortState!.direction === 'asc' ? <ChevronUp size={12} aria-hidden="true" /> : <ChevronDown size={12} aria-hidden="true" />)}
                        </button>
                      ) : (
                        <span className="d-inline-flex align-items-center gap-1">{headerLabel}</span>
                      )}
                    </Table.Head>
                  )
                })}
              </Table.Header>
              <Table.Body>
                {table.getRowModel().rows.map((row) => (
                  <Table.Row key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <Table.Cell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</Table.Cell>
                    ))}
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
            <Pagination
              page={pageIndex + 1}
              pageCount={table.getPageCount()}
              onPageChange={(next) => table.setPageIndex(next - 1)}
              label={`Showing ${pageRangeStart}–${pageRangeEnd} of ${filtered.length} events`}
            />
          </>
        )}
      </Card>
    </div>
  )
}
