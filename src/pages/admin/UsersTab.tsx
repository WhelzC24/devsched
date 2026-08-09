import { useState, useEffect, useMemo } from 'react'
import { UserCheck, BookOpen, Settings, Download, Search, Users as UsersIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { getAdminProfiles, type DecryptedProfile } from '../../lib/profilePii'
import {
  useLegacyTable as useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  type LegacyColumnDef as ColumnDef,
} from '@tanstack/react-table/legacy'
import { flexRender, type SortingState } from '@tanstack/react-table'
import { Table } from '../../components/application/table/table'
import type { SortDescriptor } from 'react-aria-components'

type ProfileRow = DecryptedProfile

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

  function departmentLabel(u: ProfileRow) {
    return [u.department, u.role === 'student' ? u.year_level : null].filter(Boolean).join(' · ')
  }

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
    return role === 'admin' ? 'bg-rose/15 text-rose'
      : role === 'instructor' ? 'bg-accent-light/15 text-accent-light'
      : 'bg-emerald/15 text-emerald'
  }

  const columns = useMemo<ColumnDef<ProfileRow>[]>(() => [
    {
      accessorKey: 'full_name',
      header: 'Name',
      cell: ({ getValue }) => <span className="font-medium text-deep-50 text-xs">{getValue<string | null>() || '—'}</span>,
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ getValue }) => <span className="text-deep-400 text-[11px]">{getValue<string | null>() || '—'}</span>,
    },
    {
      accessorKey: 'role',
      header: 'Role',
      cell: ({ getValue }) => {
        const role = getValue<string | null>() || 'student'
        return (
          <span className={`tag-pill text-[8px] ${roleBadge(role)}`}>
            {role.charAt(0).toUpperCase() + role.slice(1)}
          </span>
        )
      },
    },
    {
      id: 'department',
      header: 'Department',
      accessorFn: (row) => departmentLabel(row) || '—',
      cell: ({ getValue }) => <span className="text-deep-400 text-[11px]">{getValue<string>()}</span>,
    },
  ], [])

  const [sorting, setSorting] = useState<SortingState>([])

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 25, pageIndex: 0 } },
  })

  const sortDescriptor = sorting[0]
    ? { column: sorting[0].id, direction: sorting[0].desc ? 'descending' as const : 'ascending' as const }
    : undefined

  function handleSortChange(descriptor: SortDescriptor) {
    setSorting(descriptor.column ? [{ id: String(descriptor.column), desc: descriptor.direction === 'descending' }] : [])
  }

  const { pageIndex, pageSize } = table.getState().pagination
  const pageRangeStart = filtered.length === 0 ? 0 : pageIndex * pageSize + 1
  const pageRangeEnd = Math.min((pageIndex + 1) * pageSize, filtered.length)

  const totalUsers = counts.students + counts.instructors + counts.admins

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: UsersIcon, value: String(totalUsers), label: 'Total Users', sub: 'Registered', color: 'text-accent', bg: 'bg-accent/10' },
          { icon: UserCheck, value: String(counts.students), label: 'Students', sub: 'Enrolled', color: 'text-emerald', bg: 'bg-emerald/10' },
          { icon: BookOpen, value: String(counts.instructors), label: 'Instructors', sub: 'Faculty', color: 'text-accent-light', bg: 'bg-accent-light/10' },
          { icon: Settings, value: String(counts.admins), label: 'Admins', sub: 'System', color: 'text-rose', bg: 'bg-rose/10' },
        ].map((s, i) => (
          <div key={i} className="stat-card">
            <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${s.bg}`}>
              <s.icon className={`h-[18px] w-[18px] ${s.color}`} />
            </div>
            <div className="text-2xl font-bold text-deep-50 mt-3 mb-0.5">{s.value}</div>
            <div className="text-[11px] text-deep-300">{s.label}</div>
            <div className="text-[10px] text-deep-400 mt-1">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* User table */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-deep-50">User Directory</h3>
          <button onClick={exportList} className="text-xs text-accent-light hover:text-accent font-medium">
            <Download className="h-3.5 w-3.5 inline mr-0.5" />
            Export CSV
          </button>
        </div>

        <div className="relative mb-4 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-deep-400" />
          <input className="input-field pl-9 py-2 text-xs w-full" placeholder="Search users..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-warm bg-surface px-4 py-8 text-center text-xs text-deep-400">No users found.</div>
        ) : (
          <>
            <Table aria-label="User directory" sortDescriptor={sortDescriptor} onSortChange={handleSortChange}>
              <Table.Header columns={table.getHeaderGroups()[0].headers}>
                {(header) => (
                  <Table.Head id={header.id} allowsSorting={header.column.getCanSort()} label={header.column.columnDef.header as string} />
                )}
              </Table.Header>
              <Table.Body items={table.getRowModel().rows}>
                {(row) => (
                  <Table.Row id={row.id} columns={row.getVisibleCells()}>
                    {(cell) => <Table.Cell>{flexRender(cell.column.columnDef.cell, cell.getContext())}</Table.Cell>}
                  </Table.Row>
                )}
              </Table.Body>
            </Table>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-border-cream pt-3">
              <span className="text-[11px] text-deep-400">
                Showing {pageRangeStart}–{pageRangeEnd} of {filtered.length} users
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage()}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border-cream text-deep-300 transition-colors hover:text-deep-50 disabled:opacity-40 disabled:hover:text-deep-300"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1 text-[11px] text-deep-300">
                  Page {table.getState().pagination.pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
                </span>
                <button
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border-cream text-deep-300 transition-colors hover:text-deep-50 disabled:opacity-40 disabled:hover:text-deep-300"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
