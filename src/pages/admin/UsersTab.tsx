import '@/styles/role-pages.css'
import { Button as UiButton } from '@/components/ui/button'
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

  const filtered = useMemo(() => users.filter(u =>
    !searchQuery ||
    u.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.role?.toLowerCase().includes(searchQuery.toLowerCase())
  ), [users, searchQuery])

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
      cell: ({ getValue }) => <span className="tw:font-medium" style={{ fontSize: '.9375rem', color: 'var(--foreground)' }}>{getValue<string | null>() || '—'}</span>,
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ getValue }) => <span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{getValue<string | null>() || '—'}</span>,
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
      cell: ({ getValue }) => <span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{getValue<string>()}</span>,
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
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-8">
      <InstructorRequestsPanel />
      {/* Stats */}
      <div className="tw:grid tw:grid-cols-2 tw:gap-3 tw:md:grid-cols-4">
        {[
          { icon: UsersIcon, value: String(totalUsers), label: 'Total Users', sub: 'Registered', color: 'tw:text-primary', bg: 'tw:bg-secondary' },
          { icon: UserCheck, value: String(counts.students), label: 'Students', sub: 'Registered', color: 'tw:text-success-foreground', bg: 'tw:bg-success' },
          // `.bg-purple` and `.text-purple` resolve to the same token in dark mode, so the brand
          // purple tile needs a mixed-down surface instead of the solid fill.
          { icon: BookOpen, value: String(counts.instructors), label: 'Instructors', sub: 'Faculty', color: 'tw:text-info-foreground', bg: '', bgStyle: { backgroundColor: 'color-mix(in srgb, var(--info-foreground) 22%, transparent)' } },
          { icon: Settings, value: String(counts.admins), label: 'Admins', sub: 'System', color: 'tw:text-info-foreground', bg: 'tw:bg-info' },
        ].map((s, i) => (
          <div key={i} className="tw:min-w-0">
            <Card noPadding className="tw:h-full tw:p-4">
              <div className={`tw:flex tw:items-center tw:justify-center tw:rounded-lg ${s.bg}`} style={{ width: '2.25rem', height: '2.25rem', ...s.bgStyle }}>
                <s.icon size={18} className={s.color} />
              </div>
              <div className="tw:text-2xl tw:font-semibold tw:mt-2 tw:mb-1" style={{ color: 'var(--foreground)' }}>{s.value}</div>
              <div style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{s.label}</div>
              <div className="tw:mt-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{s.sub}</div>
            </Card>
          </div>
        ))}
      </div>

      {/* User table */}
      <Card>
        <div className="tw:flex tw:items-center tw:justify-between tw:mb-6">
          <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>User Directory</h3>
          <Button color="secondary" size="sm" iconLeading={Download} onClick={exportList}>
            Export CSV
          </Button>
        </div>

        <div className="tw:mb-6" style={{ maxWidth: '20rem' }}>
          <Input icon={Search} aria-label="Search users" placeholder="Search users..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>

        {filtered.length === 0 ? (
          <div
            className="tw:border tw:border-dashed tw:rounded-lg tw:p-6 tw:text-center"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
          >
            <UsersIcon size={24} className="tw:block tw:mx-auto tw:mb-2" style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
            <p className="tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>
              {searchQuery ? `No users match “${searchQuery}”.` : 'No accounts have been registered on this campus yet.'}
            </p>
            {searchQuery && (
              <Button color="tertiary" size="sm" className="tw:mt-4" onClick={() => setSearchQuery('')}>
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
                        <UiButton variant="outline"
                          type="button"
                          onClick={() => toggleSort(columnId)}
                          aria-label={`Sort by ${headerLabel}`}
                          className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:border-0 tw:p-0 tw:no-underline tw:inline-flex tw:items-center tw:gap-1"
                          style={{ font: 'inherit', letterSpacing: 'inherit', color: 'inherit' }}
                        >
                          {headerLabel}
                          {isSorted && (sortState!.direction === 'asc' ? <ChevronUp size={12} aria-hidden="true" /> : <ChevronDown size={12} aria-hidden="true" />)}
                        </UiButton>
                      ) : (
                        <span className="tw:inline-flex tw:items-center tw:gap-1">{headerLabel}</span>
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
