import { useState, useEffect, useMemo } from 'react'
import { UserCheck, BookOpen, Settings, Download, Search, Users as UsersIcon, ChevronUp, ChevronDown, KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { supabase } from '../../lib/supabase'
import { getAdminProfiles, type DecryptedProfile } from '../../lib/profilePii'
import {
  useLegacyTable as useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  type LegacyColumnDef as ColumnDef,
} from '@tanstack/react-table/legacy'
import { flexRender } from '@tanstack/react-table'
import { Table } from '../../components/application/table/table'
import { Pagination } from '../../components/application/pagination/pagination'
import InstructorRequestsPanel from '../../features/instructor-requests/InstructorRequestsPanel'

type ProfileRow = DecryptedProfile
type SortState = { column: string; direction: 'asc' | 'desc' } | null

function departmentLabel(u: ProfileRow) {
  return [u.department, u.role === 'student' ? u.year_level : null].filter(Boolean).join(' · ')
}

function sortValue(row: ProfileRow, column: string): string {
  switch (column) {
    case 'full_name': return row.full_name || ''
    case 'email': return row.email || ''
    case 'role': return row.role || ''
    case 'department': return departmentLabel(row) || ''
    default: return ''
  }
}

export default function UsersTab() {
  const [users, setUsers] = useState<ProfileRow[]>([])
  const [counts, setCounts] = useState({ students: 0, instructors: 0, admins: 0 })
  const [searchQuery, setSearchQuery] = useState('')
  const [resettingUserId, setResettingUserId] = useState<string | null>(null)

  useEffect(() => {
    const refresh = () => {
      getAdminProfiles().then(data => setUsers(data as ProfileRow[])).catch(() => setUsers([]))
      // Counted with GETs (`.limit(1)`) rather than HEAD requests: PostgREST answers a HEAD with
      // count headers and no body, which Chrome then logs as `net::ERR_ABORTED` on every load.
      supabase.from('profiles').select('role', { count: 'exact' }).eq('role', 'student').limit(1).then(({ count }) => setCounts(c => ({ ...c, students: count ?? 0 })))
      supabase.from('profiles').select('role', { count: 'exact' }).eq('role', 'instructor').limit(1).then(({ count }) => setCounts(c => ({ ...c, instructors: count ?? 0 })))
      supabase.from('profiles').select('role', { count: 'exact' }).eq('role', 'admin').limit(1).then(({ count }) => setCounts(c => ({ ...c, admins: count ?? 0 })))
    }
    refresh()
    window.addEventListener('devsched-admin-users-updated', refresh)
    return () => window.removeEventListener('devsched-admin-users-updated', refresh)
  }, [])

  const filtered = users.filter(u =>
    !searchQuery ||
    u.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.role?.toLowerCase().includes(searchQuery.toLowerCase())
  )


  function csvRow(values: Array<string | null | undefined>) {
    return values.map(v => `"${(v || '').replace(/"/g, '""')}"`).join(',')
  }

  function exportList() {
    const csv = [csvRow(['Name', 'Email', 'Role', 'Department'])]
    users.forEach((u) => csv.push(csvRow([u.full_name, u.email, u.role, departmentLabel(u)])))
    const blob = new Blob([csv.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'users_export.csv'; a.click()
    URL.revokeObjectURL(url)
    toast.success('Exported', { description: `${users.length} user records.` })
  }

  async function sendPasswordReset(user: ProfileRow) {
    if (!user.email) return
    setResettingUserId(user.id)
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: `${window.location.origin}/auth` })
    setResettingUserId(null)
    if (error) { toast.error('Password reset email was not sent', { description: error.message }); return }
    toast.success('Password reset email sent', { description: `A reset link was sent to ${user.email}.` })
  }

  const columns = useMemo<ColumnDef<ProfileRow>[]>(() => [
    {
      accessorKey: 'full_name',
      header: 'Name',
      cell: ({ getValue }) => <span className="fw-medium" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-50)' }}>{getValue<string | null>() || '—'}</span>,
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ getValue }) => <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{getValue<string | null>() || '—'}</span>,
    },
    {
      accessorKey: 'role',
      header: 'Role',
      cell: ({ getValue }) => {
        const role = getValue<string | null>() || 'student'
        const color = role === 'admin' ? 'success' : role === 'instructor' ? 'gold' : 'coral'
        return <Pill color={color} size="sm" uppercase>{role}</Pill>
      },
    },
    {
      id: 'department',
      header: 'Department',
      accessorFn: (row) => departmentLabel(row) || '—',
      cell: ({ getValue }) => <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{getValue<string>()}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => {
        const user = row.original
        return <Button color="tertiary" size="sm" iconLeading={KeyRound} isLoading={resettingUserId === user.id} isDisabled={!user.email || resettingUserId !== null} onClick={() => void sendPasswordReset(user)} aria-label={`Send password reset email to ${[user.full_name, user.email].filter(Boolean).join(' - ') || 'user without an email address'}`}>Reset password</Button>
      },
    },
  ], [resettingUserId])

  const [sortState, setSortState] = useState<SortState>(null)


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

  const totalUsers = counts.students + counts.instructors + counts.admins

  return (
    <div className="d-flex flex-column gap-5">
      <InstructorRequestsPanel />
      {/* Stats */}
      <div className="row g-3">
        {[
          { icon: UsersIcon, value: String(totalUsers), label: 'Total Users', sub: 'Registered', color: 'text-primary', bg: 'bg-primary-subtle' },
          { icon: UserCheck, value: String(counts.students), label: 'Students', sub: 'Registered', color: 'text-success', bg: 'bg-success-subtle' },
          // `.bg-purple` and `.text-purple` resolve to the same token in dark mode, so the brand
          // purple tile needs a mixed-down surface instead of the solid fill.
          { icon: BookOpen, value: String(counts.instructors), label: 'Instructors', sub: 'Faculty', color: 'text-purple', bg: '', bgStyle: { backgroundColor: 'color-mix(in srgb, var(--color-purple) 22%, transparent)' } },
          { icon: Settings, value: String(counts.admins), label: 'Admins', sub: 'System', color: 'text-info-emphasis', bg: 'bg-info-subtle' },
        ].map((s, i) => (
          <div key={i} className="col-6 col-lg-3">
            <Card>
              <div className={`d-flex align-items-center justify-content-center rounded-3 ${s.bg}`} style={{ width: '2.25rem', height: '2.25rem', ...s.bgStyle }}>
                <s.icon size={18} className={s.color} />
              </div>
              <div className="fs-4 fw-bold mt-3 mb-1" style={{ color: 'var(--color-deep-50)' }}>{s.value}</div>
              <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>{s.label}</div>
              <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{s.sub}</div>
            </Card>
          </div>
        ))}
      </div>

      {/* User table */}
      <Card>
        <div className="d-flex align-items-center justify-content-between mb-4">
          <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>User Directory</h3>
          <Button color="tertiary" size="sm" iconLeading={Download} onClick={exportList}>
            Export CSV
          </Button>
        </div>

        <div className="mb-4" style={{ maxWidth: '20rem' }}>
          <Input icon={Search} placeholder="Search users..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>

        {filtered.length === 0 ? (
          <div
            className="border border-dashed rounded-3 p-4 text-center"
            style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}
          >
            <UsersIcon size={24} className="d-block mx-auto mb-2" style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} aria-hidden="true" />
            <p className="mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-400)' }}>
              {searchQuery ? `No users match “${searchQuery}”.` : 'No accounts have been registered on this campus yet.'}
            </p>
            {searchQuery && (
              <Button color="tertiary" size="sm" className="mt-3" onClick={() => setSearchQuery('')}>
                Clear search
              </Button>
            )}
          </div>
        ) : (
          <>
            <Table aria-label="User directory">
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
              label={`Showing ${pageRangeStart}–${pageRangeEnd} of ${filtered.length} users`}
            />
          </>
        )}
      </Card>
    </div>
  )
}
