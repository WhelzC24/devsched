import { useState, useEffect, useMemo } from 'react'
import { UserCheck, BookOpen, Settings, Download, Search, Users as UsersIcon, ChevronLeft, ChevronRight, ChevronUp, ChevronDown } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/base/card/card'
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

  useEffect(() => {
    getAdminProfiles().then(data => setUsers(data as ProfileRow[])).catch(() => setUsers([]))
    supabase.from('profiles').select('role', { count: 'exact', head: true }).eq('role', 'student').then(({ count }) => setCounts(c => ({ ...c, students: count ?? 0 })))
    supabase.from('profiles').select('role', { count: 'exact', head: true }).eq('role', 'instructor').then(({ count }) => setCounts(c => ({ ...c, instructors: count ?? 0 })))
    supabase.from('profiles').select('role', { count: 'exact', head: true }).eq('role', 'admin').then(({ count }) => setCounts(c => ({ ...c, admins: count ?? 0 })))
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

  function roleBadge(role: string) {
    return role === 'admin' ? 'bg-danger-subtle text-danger'
      : role === 'instructor' ? 'bg-purple text-dark'
      : 'bg-success-subtle text-success'
  }

  const columns = useMemo<ColumnDef<ProfileRow>[]>(() => [
    {
      accessorKey: 'full_name',
      header: 'Name',
      cell: ({ getValue }) => <span className="fw-medium" style={{ fontSize: '12px', color: 'var(--color-deep-50)' }}>{getValue<string | null>() || '—'}</span>,
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ getValue }) => <span style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>{getValue<string | null>() || '—'}</span>,
    },
    {
      accessorKey: 'role',
      header: 'Role',
      cell: ({ getValue }) => {
        const role = getValue<string | null>() || 'student'
        return (
          <span className={`badge rounded-pill fw-semibold ${roleBadge(role)}`} style={{ fontSize: '8px' }}>
            {role.charAt(0).toUpperCase() + role.slice(1)}
          </span>
        )
      },
    },
    {
      id: 'department',
      header: 'Department',
      accessorFn: (row) => departmentLabel(row) || '—',
      cell: ({ getValue }) => <span style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>{getValue<string>()}</span>,
    },
  ], [])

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
      {/* Stats */}
      <div className="row g-3">
        {[
          { icon: UsersIcon, value: String(totalUsers), label: 'Total Users', sub: 'Registered', color: 'text-primary', bg: 'bg-primary-subtle' },
          { icon: UserCheck, value: String(counts.students), label: 'Students', sub: 'Enrolled', color: 'text-success', bg: 'bg-success-subtle' },
          { icon: BookOpen, value: String(counts.instructors), label: 'Instructors', sub: 'Faculty', color: 'text-purple', bg: 'bg-purple' },
          { icon: Settings, value: String(counts.admins), label: 'Admins', sub: 'System', color: 'text-danger', bg: 'bg-danger-subtle' },
        ].map((s, i) => (
          <div key={i} className="col-6 col-lg-3">
            <Card>
              <div className={`d-flex align-items-center justify-content-center rounded-3 ${s.bg}`} style={{ width: '2.25rem', height: '2.25rem' }}>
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
            className="rounded-3 border text-center px-4 py-5"
            style={{ borderStyle: 'dashed', borderWidth: 2, borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', color: 'var(--color-deep-400)', fontSize: '12px' }}
          >
            No users found.
          </div>
        ) : (
          <>
            <Table aria-label="User directory">
              <Table.Header>
                {table.getHeaderGroups()[0].headers.map((header) => {
                  const columnId = header.column.id
                  const canSort = header.column.getCanSort()
                  const isSorted = sortState?.column === columnId
                  return (
                    <Table.Head
                      key={header.id}
                      onClick={canSort ? () => toggleSort(columnId) : undefined}
                      style={canSort ? { cursor: 'pointer' } : undefined}
                    >
                      <span className="d-inline-flex align-items-center gap-1">
                        {header.column.columnDef.header as string}
                        {isSorted && (sortState!.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}
                      </span>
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
            <div className="mt-3 d-flex align-items-center justify-content-between gap-3 border-top pt-3">
              <span style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>
                Showing {pageRangeStart}–{pageRangeEnd} of {filtered.length} users
              </span>
              <div className="d-flex align-items-center gap-2">
                <button
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage()}
                  className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center p-0"
                  style={{ width: '1.75rem', height: '1.75rem' }}
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-1" style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>
                  Page {table.getState().pagination.pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
                </span>
                <button
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                  className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center p-0"
                  style={{ width: '1.75rem', height: '1.75rem' }}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
